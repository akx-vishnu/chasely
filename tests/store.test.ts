import { describe, expect, it } from 'vitest'
import { initialState, reducer } from '../src/domain/store.js'
import { buildQueue } from '../src/domain/queue.js'
import { openInvoices } from '../src/domain/aging.js'
import { DEMO_TODAY } from '../src/domain/seed.js'

const firstSend = (s = initialState()) => buildQueue(s).find((i) => i.action.kind === 'send')!

describe('store reducer', () => {
  it('starts on the demo date with nothing recovered', () => {
    const s = initialState()
    expect(s.today).toBe(DEMO_TODAY)
    expect(s.recovered).toBe(0)
  })
  it('records a sent reminder and logs it', () => {
    const s = initialState()
    const it1 = firstSend(s)
    const n = reducer(s, { type: 'send', invoiceId: it1.invoice.id, tone: it1.tone! })
    expect(n.reminders.length).toBe(s.reminders.length + 1)
    expect(n.events[0]!.text.length).toBeGreaterThan(0)
  })
  it('logs a promise and moves the invoice to waiting', () => {
    const s = initialState()
    const it1 = firstSend(s)
    const n = reducer(s, { type: 'promise', invoiceId: it1.invoice.id, date: '2026-12-18' })
    expect(n.promises.length).toBe(s.promises.length + 1)
    expect(buildQueue(n).find((i) => i.invoice.id === it1.invoice.id)!.action.kind).toBe('wait')
  })
  it('marks paid and counts recovered only for chased overdue invoices', () => {
    const s0 = initialState()
    const it1 = firstSend(s0)
    const chased = reducer(s0, { type: 'send', invoiceId: it1.invoice.id, tone: it1.tone! })
    const paid = reducer(chased, { type: 'paid', invoiceId: it1.invoice.id })
    expect(paid.recovered).toBe(it1.invoice.amount)
    expect(paid.collected).toBe(it1.invoice.amount)
    const other = buildQueue(s0).filter((i) => i.action.kind === 'send')[1]!
    const unchased = reducer(s0, { type: 'paid', invoiceId: other.invoice.id })
    expect(unchased.recovered).toBe(0)
    expect(unchased.collected).toBe(other.invoice.amount)
  })
  it('ignores a second payment on the same invoice', () => {
    const s0 = initialState()
    const id = firstSend(s0).invoice.id
    const once = reducer(s0, { type: 'paid', invoiceId: id })
    expect(reducer(once, { type: 'paid', invoiceId: id })).toBe(once)
  })
  it('ignores unknown invoices', () => {
    const s = initialState()
    expect(reducer(s, { type: 'paid', invoiceId: 'nope' })).toBe(s)
  })
  it('autopilot sends every due reminder and reports a summary', () => {
    const s = initialState()
    const due = buildQueue(s).filter((i) => i.action.kind === 'send').length
    const n = reducer(s, { type: 'autopilot' })
    expect(n.lastRun?.sent).toBe(due)
    expect(buildQueue(n).filter((i) => i.action.kind === 'send').length).toBe(0)
  })
  it('autopilot is deterministic', () => {
    const a = reducer(initialState(), { type: 'autopilot' })
    const b = reducer(initialState(), { type: 'autopilot' })
    expect(JSON.stringify(a.lastRun)).toBe(JSON.stringify(b.lastRun))
  })
  it('advances the clock and caps a jump at 14 days', () => {
    const s = initialState()
    expect(reducer(s, { type: 'advance', days: 7 }).today).toBe('2026-12-21')
    expect(reducer(s, { type: 'advance', days: 90 }).today).toBe('2026-12-28')
  })
  it('advancing time can bring in simulated payments', () => {
    let s = reducer(initialState(), { type: 'autopilot' })
    for (let k = 0; k < 4; k++) s = reducer(s, { type: 'advance', days: 14 })
    expect(openInvoices(s.invoices).length).toBeLessThan(openInvoices(initialState().invoices).length)
    expect(s.collected).toBeGreaterThan(0)
  })
  it('patches settings and resets to the seed', () => {
    const s = reducer(initialState(), { type: 'settings', patch: { callAbove: 1 } })
    expect(s.settings.callAbove).toBe(1)
    const r = reducer(reducer(s, { type: 'autopilot' }), { type: 'reset' })
    expect(r.settings.callAbove).toBe(initialState().settings.callAbove)
    expect(r.events).toHaveLength(0)
  })
  it('lowering the call threshold creates more calls', () => {
    const base = buildQueue(initialState()).filter((i) => i.action.kind === 'call').length
    const low = buildQueue(reducer(initialState(), { type: 'settings', patch: { callAbove: 1 } })).filter((i) => i.action.kind === 'call').length
    expect(low).toBeGreaterThanOrEqual(base)
  })
})
