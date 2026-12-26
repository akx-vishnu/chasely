import type { Invoice, PromiseToPay } from './types.js'
import { daysBetween } from './time.js'

export type Band = 'reliable' | 'drifter' | 'slow' | 'risky'
export interface Reliability {
  score: number
  avgDaysLate: number
  lateRate: number
  paidCount: number
  brokenPromises: number
  band: Band
}
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))
const PRIOR_N = 2
const PRIOR_LATE = 8

export const bandOf = (score: number): Band => (score >= 75 ? 'reliable' : score >= 55 ? 'drifter' : score >= 35 ? 'slow' : 'risky')

/** How a client has actually paid in the past: lateness, late rate and kept promises, blended with a mild prior for new clients. */
export function reliability(clientId: string, invoices: Invoice[], promises: PromiseToPay[], today: string): Reliability {
  const mine = invoices.filter((i) => i.clientId === clientId)
  const paid = mine.filter((i) => i.paidOn)
  const lates = paid.map((i) => clamp(daysBetween(i.due, i.paidOn as string), -5, 120))
  const sum = lates.reduce((a, b) => a + b, 0)
  const avgDaysLate = (sum + PRIOR_N * PRIOR_LATE) / (lates.length + PRIOR_N)
  const lateRate = lates.length ? lates.filter((l) => l > 3).length / lates.length : 0.3
  const ids = new Set(mine.map((i) => i.id))
  const byId = new Map(mine.map((i) => [i.id, i]))
  const brokenPromises = promises.filter((p) => {
    if (!ids.has(p.invoiceId) || p.promisedFor >= today) return false
    const inv = byId.get(p.invoiceId)
    return !inv?.paidOn || daysBetween(p.promisedFor, inv.paidOn) > 2
  }).length
  const score = Math.round(clamp(100 - Math.max(0, avgDaysLate) * 2.2 - lateRate * 20 - brokenPromises * 8, 0, 100))
  return { score, avgDaysLate: Math.round(avgDaysLate * 10) / 10, lateRate: Math.round(lateRate * 100) / 100, paidCount: lates.length, brokenPromises, band: bandOf(score) }
}
