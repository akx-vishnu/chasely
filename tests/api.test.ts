import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET as health } from '../api/health.js'
import { GET as summaryGet } from '../api/summary.js'
import { POST as queuePost } from '../api/queue.js'
import { POST as forecastPost } from '../api/forecast.js'
import { POST as draftPost } from '../api/draft.js'
import { buildLedger } from '../src/domain/seed.js'
import { buildQueue } from '../src/domain/queue.js'
import { fetchDraft, fetchForecast, fetchQueue, ledgerOf } from '../src/api.js'

const post = (body: unknown): Request => new Request('http://x/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json' } })
const ledger = buildLedger()

describe('api handlers', () => {
  it('health reports the service', async () => {
    const r = health()
    expect(r.status).toBe(200)
    expect((await r.json()).service).toBe('chasely-api')
  })
  it('summary returns receivables totals', async () => {
    const j = await summaryGet().json()
    expect(JSON.stringify(j)).toContain('overdue')
  })
  it('queue ranks a posted ledger', async () => {
    const r = await queuePost(post(ledger))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.queue).toHaveLength(buildQueue(ledger).length)
    expect(j.summary.overdue).toBeGreaterThan(0)
  })
  it('queue rejects bad json with 400', async () => {
    expect((await queuePost(post('{nope'))).status).toBe(400)
  })
  it('queue rejects an invalid ledger with a message', async () => {
    const r = await queuePost(post({ ...ledger, today: 'x' }))
    expect(r.status).toBe(400)
    expect((await r.json()).error).toMatch(/today/)
  })
  it('forecast returns 8 weeks', async () => {
    const j = await (await forecastPost(post(ledger))).json()
    expect(j.weeks).toHaveLength(8)
    expect(j.uplift).toBeGreaterThan(0)
  })
  it('forecast honours chaseEffect and rejects out-of-range values', async () => {
    const hi = await (await forecastPost(post({ ...ledger, settings: { ...ledger.settings, chaseEffect: 0.7 } }))).json()
    const lo = await (await forecastPost(post({ ...ledger, settings: { ...ledger.settings, chaseEffect: 0.1 } }))).json()
    expect(hi.uplift).toBeGreaterThan(lo.uplift)
    const bad = await forecastPost(post({ ...ledger, settings: { ...ledger.settings, chaseEffect: 3 } }))
    expect(bad.status).toBe(400)
  })
  it('draft writes a message for an invoice and tone', async () => {
    const item = buildQueue(ledger).find((i) => i.action.kind === 'send')!
    const r = await draftPost(post({ ledger, invoiceId: item.invoice.id, tone: 'firm' }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.body).toContain(item.invoice.number)
    expect(j.tone).toBe('firm')
  })
  it('draft rejects an unknown invoice or tone', async () => {
    expect((await draftPost(post({ ledger, invoiceId: 'nope', tone: 'firm' }))).status).toBeGreaterThanOrEqual(400)
    const item = buildQueue(ledger)[0]!
    expect((await draftPost(post({ ledger, invoiceId: item.invoice.id, tone: 'rude' }))).status).toBeGreaterThanOrEqual(400)
  })
})

describe('client with browser fallback', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('runs the same code locally when the API is unreachable', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    const q = await fetchQueue(ledger)
    expect(q.source).toBe('browser')
    expect(q.queue).toHaveLength(buildQueue(ledger).length)
    const f = await fetchForecast(ledger)
    expect(f.source).toBe('browser')
    expect(f.forecast.weeks).toHaveLength(8)
    const item = q.queue[0]!
    const d = await fetchDraft(ledger, item.invoice.id, 'friendly')
    expect(d.source).toBe('browser')
    expect(d.draft.body).toContain(item.invoice.number)
  })
  it('labels results as server when the API answers', async () => {
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => queuePost(new Request('http://x', { method: 'POST', body: init.body as string })))
    expect((await fetchQueue(ledger)).source).toBe('server')
  })
  it('strips UI-only fields before sending', () => {
    const out = ledgerOf({ ...ledger, recovered: 5, collected: 5, events: [], seq: 1 } as Parameters<typeof ledgerOf>[0])
    expect(Object.keys(out).sort()).toEqual(['clients', 'invoices', 'promises', 'reminders', 'settings', 'today'])
  })
})
