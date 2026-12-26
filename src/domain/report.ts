import type { Client, Invoice, Ledger } from './types.js'
import { aging, dso, overdueDays, openInvoices } from './aging.js'
import { buildQueue, type QueueItem } from './queue.js'
import { forecast } from './forecast.js'
import { reliability } from './reliability.js'
import { money } from './time.js'

const esc = (v: string | number): string => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export function queueCsv(items: QueueItem[]): string {
  const head = ['invoice', 'client', 'amount', 'days_overdue', 'reliability', 'next_action', 'tone']
  const rows = items.map((q) => [q.invoice.number, q.client.name, q.invoice.amount, q.overdue, q.rel.score, q.action.kind === 'wait' ? `wait: ${q.action.reason}` : q.action.kind, q.tone ?? ''])
  return [head, ...rows].map((r) => r.map(esc).join(',')).join('\n')
}

export interface Summary {
  outstanding: number
  overdue: number
  overduePct: number
  dso: number
  toChase: number
  toCall: number
  expected30: number
  uplift: number
}
export function summarize(l: Ledger): Summary {
  const a = aging(l.invoices, l.today)
  const q = buildQueue(l)
  const f = forecast(l)
  const first4 = f.weeks.slice(0, 4)
  return {
    outstanding: a.outstanding,
    overdue: a.overdue,
    overduePct: a.overduePct,
    dso: dso(l.invoices, l.today),
    toChase: q.filter((x) => x.action.kind === 'send').length,
    toCall: q.filter((x) => x.action.kind === 'call').length,
    expected30: first4.reduce((s, w) => s + w.chased, 0),
    uplift: f.uplift,
  }
}

export interface Statement {
  client: Client
  lines: { invoice: Invoice; overdue: number }[]
  total: number
  overdueTotal: number
  score: number
}
/** Open items for one client, ready to print as a statement. */
export function statementFor(l: Ledger, clientId: string): Statement | undefined {
  const client = l.clients.find((c) => c.id === clientId)
  if (!client) return undefined
  const lines = openInvoices(l.invoices).filter((i) => i.clientId === clientId).map((invoice) => ({ invoice, overdue: overdueDays(invoice, l.today) })).sort((a, b) => b.overdue - a.overdue)
  return {
    client,
    lines,
    total: lines.reduce((s, x) => s + x.invoice.amount, 0),
    overdueTotal: lines.filter((x) => x.overdue > 0).reduce((s, x) => s + x.invoice.amount, 0),
    score: reliability(clientId, l.invoices, l.promises, l.today).score,
  }
}
export const digest = (l: Ledger): string => {
  const s = summarize(l)
  return `${money(s.overdue)} overdue of ${money(s.outstanding)} outstanding (${s.overduePct}%). DSO ${s.dso} days. ${s.toChase} reminders due, ${s.toCall} calls to make.`
}
