import type { Invoice, Ledger, PromiseToPay } from './types.js'
import { reliability, type Reliability } from './reliability.js'
import { overdueDays, openInvoices } from './aging.js'
import { addDays, daysBetween, weekIndex } from './time.js'

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))
export const HORIZON_WEEKS = 8
/** A payment date is a guess, so each invoice lands as 25% three days early, 50% on the day and 25% three days late. */
const SPREAD: [number, number][] = [[-3, 0.25], [0, 0.5], [3, 0.25]]

export function activePromise(promises: PromiseToPay[], invoiceId: string, today: string): PromiseToPay | undefined {
  return promises.filter((p) => p.invoiceId === invoiceId && p.promisedFor >= today).sort((a, b) => b.madeOn.localeCompare(a.madeOn))[0]
}

export interface Prediction {
  date: string
  probability: number
}
/** Expected payment date and the chance the invoice is paid at all inside the horizon. */
export function predict(inv: Invoice, rel: Reliability, today: string, opts: { chased: boolean; chaseEffect: number; promise?: PromiseToPay }): Prediction {
  const over = overdueDays(inv, today)
  let late = Math.max(0, rel.avgDaysLate)
  if (late < over) late = over + Math.min(14, 3 + 0.35 * late)
  // Days still to wait on the client's usual pattern; a reminder shortens that wait.
  const wait = Math.max(1, daysBetween(today, addDays(inv.due, Math.round(late))))
  let date = addDays(today, opts.chased ? Math.max(1, Math.round(wait * (1 - opts.chaseEffect))) : wait)
  let probability = 0.985 - Math.max(0, over) * 0.0045 - ((100 - rel.score) / 100) * 0.22 + (opts.chased ? 0.04 : 0)
  if (opts.promise) {
    const slip = rel.score >= 55 ? 1 : Math.round(Math.min(rel.avgDaysLate, 10) / 2)
    date = addDays(opts.promise.promisedFor, slip)
    probability += 0.06
  }
  if (daysBetween(today, date) < 1) date = addDays(today, 1)
  return { date, probability: Math.round(clamp(probability, 0.05, 0.99) * 1000) / 1000 }
}

export interface Week {
  start: string
  without: number
  chased: number
}
export interface Forecast {
  weeks: Week[]
  withoutTotal: number
  chasedTotal: number
  uplift: number
  /** Money expected to land after the horizon or not at all without chasing. */
  atRisk: number
  /** Average days an invoice's payment moves earlier when chased, weighted by amount. */
  daysPulledForward: number
}

export function forecast(ledger: Pick<Ledger, 'invoices' | 'promises' | 'settings' | 'today'>, chaseEffect = ledger.settings.chaseEffect): Forecast {
  const { invoices, promises, today } = ledger
  const weeks: Week[] = Array.from({ length: HORIZON_WEEKS }, (_, i) => ({ start: addDays(today, i * 7), without: 0, chased: 0 }))
  let atRisk = 0
  let dayWeight = 0
  let amountWeight = 0
  for (const inv of openInvoices(invoices)) {
    const rel = reliability(inv.clientId, invoices, promises, today)
    const promise = activePromise(promises, inv.id, today)
    const base = predict(inv, rel, today, { chased: false, chaseEffect, promise })
    const chased = predict(inv, rel, today, { chased: true, chaseEffect, promise })
    let landed = 0
    for (const [off, w] of SPREAD) {
      const bw = weekIndex(today, addDays(base.date, off < 0 && daysBetween(today, base.date) + off < 1 ? 0 : off))
      const cw = weekIndex(today, addDays(chased.date, off < 0 && daysBetween(today, chased.date) + off < 1 ? 0 : off))
      if (bw >= 0 && bw < HORIZON_WEEKS) {
        weeks[bw].without += inv.amount * base.probability * w
        landed += w
      }
      if (cw >= 0 && cw < HORIZON_WEEKS) weeks[cw].chased += inv.amount * chased.probability * w
    }
    atRisk += inv.amount * base.probability * (1 - landed)
    atRisk += inv.amount * (1 - base.probability)
    dayWeight += daysBetween(chased.date, base.date) * inv.amount
    amountWeight += inv.amount
  }
  const round = (n: number): number => Math.round(n)
  for (const w of weeks) {
    w.without = round(w.without)
    w.chased = round(w.chased)
  }
  const withoutTotal = weeks.reduce((a, w) => a + w.without, 0)
  const chasedTotal = weeks.reduce((a, w) => a + w.chased, 0)
  return { weeks, withoutTotal, chasedTotal, uplift: chasedTotal - withoutTotal, atRisk: round(atRisk), daysPulledForward: amountWeight ? Math.round((dayWeight / amountWeight) * 10) / 10 : 0 }
}
