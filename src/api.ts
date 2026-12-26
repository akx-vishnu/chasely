import type { Ledger, Tone } from './domain/types.js'
import { buildQueue, type QueueItem } from './domain/queue.js'
import { forecast, type Forecast } from './domain/forecast.js'
import { draftMessage, type Draft } from './domain/messages.js'
import { summarize, type Summary } from './domain/report.js'

export type Source = 'server' | 'browser'

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 4000)
  try {
    const res = await fetch(path, { ...init, signal: ctl.signal })
    if (!res.ok) throw new Error(`${path} returned ${res.status}`)
    if (!(res.headers.get('content-type') ?? '').includes('json')) throw new Error(`${path} did not return JSON`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
export const ledgerOf = (s: Ledger): Ledger => ({ clients: s.clients, invoices: s.invoices, reminders: s.reminders, promises: s.promises, settings: s.settings, today: s.today })

/** Each call tries the serverless API first and runs the same domain code in the browser if it cannot be reached. */
export async function fetchQueue(l: Ledger): Promise<{ queue: QueueItem[]; summary: Summary; source: Source }> {
  try {
    return { ...(await call<{ queue: QueueItem[]; summary: Summary }>('/api/queue', post(ledgerOf(l)))), source: 'server' }
  } catch {
    return { queue: buildQueue(l), summary: summarize(l), source: 'browser' }
  }
}
export async function fetchForecast(l: Ledger): Promise<{ forecast: Forecast; source: Source }> {
  try {
    return { forecast: await call<Forecast>('/api/forecast', post(ledgerOf(l))), source: 'server' }
  } catch {
    return { forecast: forecast(l), source: 'browser' }
  }
}
export async function fetchDraft(l: Ledger, invoiceId: string, tone: Tone): Promise<{ draft: Draft; source: Source }> {
  try {
    return { draft: await call<Draft>('/api/draft', post({ ledger: ledgerOf(l), invoiceId, tone })), source: 'server' }
  } catch {
    const item = buildQueue(l).find((q) => q.invoice.id === invoiceId)
    if (!item) throw new Error('invoice not found')
    return { draft: draftMessage(item.invoice, item.client, tone, l.settings, item.overdue), source: 'browser' }
  }
}
