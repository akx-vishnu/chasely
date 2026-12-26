import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isIsoDate, money, shortDate, weekIndex } from '../src/domain/time.js'
import { hash, mulberry32, roll } from '../src/domain/rng.js'
import { bandOf, reliability } from '../src/domain/reliability.js'
import { aging, bucketOf, dso, openInvoices, overdueDays } from '../src/domain/aging.js'
import { activePromise, forecast, predict } from '../src/domain/forecast.js'
import { DEFAULT_SETTINGS, buildQueue, pickTone } from '../src/domain/queue.js'
import { TONE_LABEL, draftMessage, payLink } from '../src/domain/messages.js'
import { LATENESS_CUT, roi } from '../src/domain/roi.js'
import { BadRequest, parseLedger } from '../src/domain/validate.js'
import { DEMO_TODAY, buildLedger } from '../src/domain/seed.js'
import { digest, queueCsv, statementFor, summarize } from '../src/domain/report.js'
import type { Invoice } from '../src/domain/types.js'

const inv = (o: Partial<Invoice> & { id: string }): Invoice => ({ clientId: 'c1', number: 'INV-' + o.id, amount: 1000, issued: '2026-10-01', due: '2026-11-01', ...o })

describe('time', () => {
  it('adds and diffs days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-01', '2026-12-14')).toBe(13)
    expect(daysBetween('2026-12-14', '2026-12-01')).toBe(-13)
  })
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-02-28')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('14/12/2026')).toBe(false)
    expect(isIsoDate(5)).toBe(false)
  })
  it('formats money and dates', () => {
    expect(money(1234567.4)).toBe('$1,234,567')
    expect(shortDate('2026-12-14')).toMatch(/Dec/)
  })
  it('indexes weeks from today', () => {
    expect(weekIndex('2026-12-14', '2026-12-14')).toBe(0)
    expect(weekIndex('2026-12-14', '2026-12-21')).toBe(1)
    expect(weekIndex('2026-12-14', '2026-12-13')).toBe(-1)
  })
})

describe('rng', () => {
  it('is deterministic', () => {
    expect(mulberry32(7)()).toBe(mulberry32(7)())
    expect(hash('abc')).toBe(hash('abc'))
    expect(roll('x')).toBe(roll('x'))
  })
  it('stays in [0,1) and varies by seed', () => {
    for (const s of ['a', 'b', 'c', 'd']) {
      const v = roll(s)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    expect(roll('a')).not.toBe(roll('b'))
  })
})

describe('reliability', () => {
  const today = '2026-12-14'
  it('scores a punctual client as reliable', () => {
    const list = [1, 2, 3, 4].map((n) => inv({ id: 'p' + n, due: '2026-0' + n + '-10', paidOn: '2026-0' + n + '-09' }))
    const r = reliability('c1', list, [], today)
    expect(r.band).toBe('reliable')
    expect(r.score).toBeGreaterThanOrEqual(75)
    expect(r.paidCount).toBe(4)
  })
  it('scores a chronic late payer as risky', () => {
    const list = [1, 2, 3, 4].map((n) => inv({ id: 'l' + n, due: '2026-0' + n + '-10', paidOn: '2026-0' + (n + 2) + '-20' }))
    const r = reliability('c1', list, [], today)
    expect(r.band).toBe('risky')
    expect(r.lateRate).toBe(1)
  })
  it('penalises broken promises', () => {
    const open = inv({ id: 'o1', due: '2026-11-01' })
    const a = reliability('c1', [open], [], today)
    const b = reliability('c1', [open], [{ invoiceId: 'o1', madeOn: '2026-11-10', promisedFor: '2026-11-15' }], today)
    expect(b.brokenPromises).toBe(1)
    expect(b.score).toBeLessThan(a.score)
  })
  it('ignores promises still in the future', () => {
    const open = inv({ id: 'o1' })
    const r = reliability('c1', [open], [{ invoiceId: 'o1', madeOn: today, promisedFor: '2026-12-20' }], today)
    expect(r.brokenPromises).toBe(0)
  })
  it('gives new clients a mild prior instead of a perfect score', () => {
    const r = reliability('nobody', [], [], today)
    expect(r.score).toBeLessThan(100)
    expect(r.score).toBeGreaterThan(30)
  })
  it('maps score bands at the boundaries', () => {
    expect(bandOf(75)).toBe('reliable')
    expect(bandOf(74)).toBe('drifter')
    expect(bandOf(55)).toBe('drifter')
    expect(bandOf(35)).toBe('slow')
    expect(bandOf(34)).toBe('risky')
  })
})

describe('aging', () => {
  it('buckets overdue days', () => {
    expect(bucketOf(-3)).toBe('current')
    expect(bucketOf(0)).toBe('current')
    expect(bucketOf(1)).toBe('1-30')
    expect(bucketOf(30)).toBe('1-30')
    expect(bucketOf(31)).toBe('31-60')
    expect(bucketOf(61)).toBe('61-90')
    expect(bucketOf(91)).toBe('90+')
  })
  it('sums open invoices by bucket and ignores paid ones', () => {
    const list = [inv({ id: 'a', due: '2026-12-20', amount: 100 }), inv({ id: 'b', due: '2026-12-04', amount: 200 }), inv({ id: 'c', due: '2026-12-04', amount: 999, paidOn: '2026-12-05' })]
    expect(openInvoices(list)).toHaveLength(2)
    expect(overdueDays(list[1]!, '2026-12-14')).toBe(10)
    const a = aging(list, '2026-12-14')
    expect(a.outstanding).toBe(300)
    expect(a.overdue).toBe(200)
  })
  it('computes DSO as a positive number for the seed', () => {
    const l = buildLedger()
    expect(dso(l.invoices, l.today)).toBeGreaterThan(20)
  })
})

describe('predict and forecast', () => {
  const l = buildLedger()
  it('chasing never makes payment later or less likely', () => {
    const open = openInvoices(l.invoices)[0]!
    const rel = reliability(open.clientId, l.invoices, l.promises, l.today)
    const off = predict(open, rel, l.today, { chased: false, chaseEffect: 0.35 })
    const on = predict(open, rel, l.today, { chased: true, chaseEffect: 0.35 })
    expect(on.probability).toBeGreaterThanOrEqual(off.probability)
    expect(on.date <= off.date).toBe(true)
  })
  it('keeps probabilities within 0..1', () => {
    for (const i of openInvoices(l.invoices)) {
      const rel = reliability(i.clientId, l.invoices, l.promises, l.today)
      const p = predict(i, rel, l.today, { chased: true, chaseEffect: 0.8 })
      expect(p.probability).toBeGreaterThanOrEqual(0)
      expect(p.probability).toBeLessThanOrEqual(1)
    }
  })
  it('forecasts 8 weeks and chasing adds cash', () => {
    const f = forecast(l)
    expect(f.weeks).toHaveLength(8)
    expect(f.chasedTotal).toBeGreaterThan(f.withoutTotal)
    expect(f.uplift).toBe(Math.round(f.chasedTotal - f.withoutTotal))
    expect(f.daysPulledForward).toBeGreaterThan(0)
  })
  it('a zero chase effect yields less uplift than the default', () => {
    expect(forecast(l, 0).uplift).toBeLessThan(forecast(l, 0.35).uplift)
  })
  it('a stronger chase effect gives more uplift', () => {
    expect(forecast(l, 0.6).uplift).toBeGreaterThan(forecast(l, 0.2).uplift)
  })
  it('never forecasts more cash than is owed', () => {
    const owed = openInvoices(l.invoices).reduce((s, i) => s + i.amount, 0)
    const f = forecast(l)
    expect(f.chasedTotal).toBeLessThanOrEqual(owed + 1)
    expect(f.withoutTotal).toBeLessThanOrEqual(owed + 1)
  })
  it('finds only active promises', () => {
    const ps = [{ invoiceId: 'x', madeOn: '2026-12-10', promisedFor: '2026-12-16' }]
    expect(activePromise(ps, 'x', '2026-12-14')).toBeDefined()
    expect(activePromise(ps, 'x', '2026-12-20')).toBeUndefined()
    expect(activePromise(ps, 'y', '2026-12-14')).toBeUndefined()
  })
})

describe('queue', () => {
  const rel = (score: number) => ({ score, avgDaysLate: 0, lateRate: 0, paidCount: 0, brokenPromises: 0, band: bandOf(score) })
  it('picks the tone by age and reliability', () => {
    expect(pickTone(-2, rel(90), DEFAULT_SETTINGS)).toBeNull()
    expect(pickTone(-30, rel(10), DEFAULT_SETTINGS)).toBeNull()
    expect(pickTone(-2, rel(50), DEFAULT_SETTINGS)).toBe('heads-up')
    expect(pickTone(5, rel(80), DEFAULT_SETTINGS)).toBe('friendly')
    expect(pickTone(5, rel(20), DEFAULT_SETTINGS)).toBe('firm')
    expect(pickTone(20, rel(80), DEFAULT_SETTINGS)).toBe('firm')
    expect(pickTone(45, rel(80), DEFAULT_SETTINGS)).toBe('final')
  })
  it('flags big final-stage invoices for a call', () => {
    const q = buildQueue(buildLedger())
    const calls = q.filter((i) => i.action.kind === 'call')
    expect(calls.length).toBeGreaterThan(0)
    for (const c of calls) {
      expect(c.invoice.amount).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.callAbove)
      expect(c.tone).toBe('final')
    }
  })
  it('puts calls first and sorts sends by priority', () => {
    const q = buildQueue(buildLedger())
    const kinds = q.map((i) => i.action.kind)
    expect(kinds.indexOf('send')).toBeGreaterThan(kinds.lastIndexOf('call'))
    const sends = q.filter((i) => i.action.kind === 'send')
    for (let k = 1; k < sends.length; k++) expect(sends[k - 1]!.priority).toBeGreaterThanOrEqual(sends[k]!.priority)
  })
  it('waits after a recent reminder', () => {
    const l = buildLedger()
    const first = buildQueue(l).find((i) => i.action.kind === 'send')!
    const l2 = { ...l, reminders: [...l.reminders, { id: 'r-t', invoiceId: first.invoice.id, sentOn: l.today, tone: first.tone! }] }
    const again = buildQueue(l2).find((i) => i.invoice.id === first.invoice.id)!
    expect(again.action.kind).toBe('wait')
  })
  it('waits while a promise is active', () => {
    const l = buildLedger()
    const first = buildQueue(l).find((i) => i.action.kind === 'send')!
    const l2 = { ...l, promises: [...l.promises, { invoiceId: first.invoice.id, madeOn: l.today, promisedFor: addDays(l.today, 3) }] }
    expect(buildQueue(l2).find((i) => i.invoice.id === first.invoice.id)!.action.kind).toBe('wait')
  })
  it('never queues paid invoices', () => {
    const l = buildLedger()
    const q = buildQueue(l)
    expect(q.every((i) => !i.invoice.paidOn)).toBe(true)
  })
})

describe('messages', () => {
  const l = buildLedger()
  const item = buildQueue(l).find((i) => i.action.kind === 'send')!
  it('names the sender, the invoice and the pay link in every tone', () => {
    for (const tone of ['heads-up', 'friendly', 'firm', 'final'] as const) {
      const d = draftMessage(item.invoice, item.client, tone, l.settings, item.overdue)
      expect(d.body).toContain(item.invoice.number)
      expect(d.body).toContain(payLink(item.invoice))
      expect(d.body).toContain(l.settings.sender)
      expect(d.subject.length).toBeGreaterThan(5)
      expect(TONE_LABEL[tone].length).toBeGreaterThan(3)
    }
  })
  it('mentions the late fee only in firm and final notes, and only when set', () => {
    const firm = draftMessage(item.invoice, item.client, 'firm', l.settings, 20)
    const friendly = draftMessage(item.invoice, item.client, 'friendly', l.settings, 5)
    expect(firm.body).toContain(String(l.settings.lateFeePct))
    expect(friendly.body).not.toContain('late fee')
    const off = draftMessage(item.invoice, item.client, 'final', { ...l.settings, lateFeePct: 0 }, 50)
    expect(off.body.toLowerCase()).not.toContain('late fee')
  })
  it('uses no em dashes', () => {
    for (const tone of ['heads-up', 'friendly', 'firm', 'final'] as const) {
      const d = draftMessage(item.invoice, item.client, tone, l.settings, 20)
      expect(d.body + d.subject).not.toContain('\u2014')
    }
  })
})

describe('roi', () => {
  const base = { invoicesPerMonth: 60, avgInvoice: 3200, latePct: 35, avgDaysLate: 24, hoursPerWeek: 6, hourlyCost: 55 }
  it('computes the illustrative payback', () => {
    const r = roi(base)
    expect(r.billedPerMonth).toBe(192000)
    expect(r.cashHeldLate).toBe(53760)
    expect(r.cashFreed).toBe(Math.round(53760 * LATENESS_CUT))
    expect(r.hoursSavedPerMonth).toBeGreaterThan(0)
  })
  it('treats bad input as zero', () => {
    const r = roi({ ...base, invoicesPerMonth: Number.NaN, hoursPerWeek: -4 })
    expect(r.billedPerMonth).toBe(0)
    expect(r.hoursSavedPerMonth).toBe(0)
  })
  it('caps the late share at 100 percent', () => {
    expect(roi({ ...base, latePct: 500 }).cashHeldLate).toBe(roi({ ...base, latePct: 100 }).cashHeldLate)
  })
})

describe('validate', () => {
  const ok = () => JSON.parse(JSON.stringify(buildLedger()))
  it('accepts the seed ledger', () => {
    expect(parseLedger(ok()).today).toBe(DEMO_TODAY)
  })
  it('rejects non-objects, bad dates and unknown clients', () => {
    expect(() => parseLedger(null)).toThrow(BadRequest)
    expect(() => parseLedger({ ...ok(), today: 'soon' })).toThrow(/today/)
    const l = ok()
    l.invoices[0].clientId = 'ghost'
    expect(() => parseLedger(l)).toThrow(/unknown client/)
  })
  it('rejects non-positive amounts and oversized payloads', () => {
    const l = ok()
    l.invoices[0].amount = 0
    expect(() => parseLedger(l)).toThrow(/positive amount/)
    const big = ok()
    big.invoices = Array.from({ length: 1001 }, (_, i) => ({ ...big.invoices[0], id: 'x' + i }))
    expect(() => parseLedger(big)).toThrow(/at most/)
  })
})

describe('seed and reports', () => {
  const l = buildLedger()
  it('is deterministic and sized as documented', () => {
    expect(JSON.stringify(buildLedger())).toBe(JSON.stringify(l))
    expect(l.clients).toHaveLength(24)
    expect(l.invoices.length).toBeGreaterThan(150)
    expect(l.today).toBe(DEMO_TODAY)
  })
  it('summarises receivables', () => {
    const s = summarize(l)
    expect(s.overdue).toBeLessThan(s.outstanding)
    expect(s.overdue).toBeGreaterThan(0)
  })
  it('exports a CSV with a header and one row per item', () => {
    const q = buildQueue(l)
    const rows = queueCsv(q).trim().split('\n')
    expect(rows).toHaveLength(q.length + 1)
  })
  it('builds a statement for a client and none for a stranger', () => {
    const c = l.clients[0]!
    expect(statementFor(l, c.id)).toBeDefined()
    expect(statementFor(l, 'ghost')).toBeUndefined()
  })
  it('writes a plain-text digest', () => {
    expect(digest(l)).toContain('$')
  })
})
