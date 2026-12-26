import type { Invoice } from './types.js'
import { daysBetween } from './time.js'

export type Bucket = 'current' | '1-30' | '31-60' | '61-90' | '90+'
export const BUCKETS: Bucket[] = ['current', '1-30', '31-60', '61-90', '90+']
export const overdueDays = (inv: Invoice, today: string): number => daysBetween(inv.due, today)
export function bucketOf(days: number): Bucket {
  if (days <= 0) return 'current'
  if (days <= 30) return '1-30'
  if (days <= 60) return '31-60'
  if (days <= 90) return '61-90'
  return '90+'
}
export interface Aging {
  buckets: { bucket: Bucket; amount: number; count: number }[]
  outstanding: number
  overdue: number
  overduePct: number
}
export const openInvoices = (invoices: Invoice[]): Invoice[] => invoices.filter((i) => !i.paidOn)

export function aging(invoices: Invoice[], today: string): Aging {
  const rows = BUCKETS.map((bucket) => ({ bucket, amount: 0, count: 0 }))
  for (const inv of openInvoices(invoices)) {
    const row = rows[BUCKETS.indexOf(bucketOf(overdueDays(inv, today)))]
    row.amount += inv.amount
    row.count += 1
  }
  const outstanding = rows.reduce((a, r) => a + r.amount, 0)
  const overdue = outstanding - rows[0].amount
  return { buckets: rows, outstanding, overdue, overduePct: outstanding ? Math.round((overdue / outstanding) * 100) : 0 }
}

/** Days sales outstanding over the last `window` days: open receivables / billed in the window * window. */
export function dso(invoices: Invoice[], today: string, window = 90): number {
  const billed = invoices.filter((i) => daysBetween(i.issued, today) >= 0 && daysBetween(i.issued, today) <= window).reduce((a, i) => a + i.amount, 0)
  if (!billed) return 0
  const open = openInvoices(invoices).reduce((a, i) => a + i.amount, 0)
  return Math.round((open / billed) * window)
}
