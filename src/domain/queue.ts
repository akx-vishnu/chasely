import type { Client, Invoice, Ledger, PromiseToPay, Reminder, Settings, Tone } from './types.js'
import { reliability, type Reliability } from './reliability.js'
import { overdueDays, openInvoices } from './aging.js'
import { activePromise } from './forecast.js'
import { daysBetween } from './time.js'

export const DEFAULT_SETTINGS: Settings = {
  company: 'Northlight Studio',
  sender: 'Maya Torres',
  headsUpDays: 3,
  cadence: { 'heads-up': 30, friendly: 7, firm: 5, final: 3 },
  lateFeePct: 1.5,
  callAbove: 8000,
  chaseEffect: 0.35,
}

/** Which tone fits an invoice, or null when it is too early to say anything. */
export function pickTone(overdue: number, rel: Reliability, settings: Settings): Tone | null {
  if (overdue < -settings.headsUpDays) return null
  if (overdue <= 0) return rel.score < 75 ? 'heads-up' : null
  if (overdue <= 14) return rel.score < 35 ? 'firm' : 'friendly'
  if (overdue <= 30) return 'firm'
  return 'final'
}

export type Action = { kind: 'send'; tone: Tone } | { kind: 'call'; tone: Tone } | { kind: 'wait'; reason: string } | { kind: 'none' }
export interface QueueItem {
  invoice: Invoice
  client: Client
  rel: Reliability
  overdue: number
  tone: Tone | null
  action: Action
  priority: number
  lastSent?: Reminder
}

export function buildQueue(l: Pick<Ledger, 'clients' | 'invoices' | 'reminders' | 'promises' | 'settings' | 'today'>): QueueItem[] {
  const clients = new Map(l.clients.map((c) => [c.id, c]))
  const items: QueueItem[] = []
  for (const invoice of openInvoices(l.invoices)) {
    const client = clients.get(invoice.clientId)
    if (!client) continue
    const rel = reliability(client.id, l.invoices, l.promises, l.today)
    const overdue = overdueDays(invoice, l.today)
    const tone = pickTone(overdue, rel, l.settings)
    const lastSent = l.reminders.filter((r) => r.invoiceId === invoice.id).sort((a, b) => b.sentOn.localeCompare(a.sentOn))[0]
    const promise = activePromise(l.promises, invoice.id, l.today)
    let action: Action
    if (!tone) action = { kind: 'none' }
    else if (promise) action = { kind: 'wait', reason: `Promised to pay ${promise.promisedFor}` }
    else if (lastSent && daysBetween(lastSent.sentOn, l.today) < l.settings.cadence[tone]) action = { kind: 'wait', reason: `Reminded ${daysBetween(lastSent.sentOn, l.today)} days ago` }
    else if (tone === 'final' && invoice.amount >= l.settings.callAbove) action = { kind: 'call', tone }
    else action = { kind: 'send', tone }
    const exposure = overdue > 0 ? Math.min(1, overdue / 30 + 0.3) : 0.15
    const priority = Math.round(invoice.amount * exposure * (1 - rel.score / 100 * 0.6))
    items.push({ invoice, client, rel, overdue, tone, action, priority, lastSent })
  }
  const rank = (a: Action): number => (a.kind === 'call' ? 0 : a.kind === 'send' ? 1 : a.kind === 'wait' ? 2 : 3)
  return items.sort((a, b) => rank(a.action) - rank(b.action) || b.priority - a.priority)
}
export type { PromiseToPay }
