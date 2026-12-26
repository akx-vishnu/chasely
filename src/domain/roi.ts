export interface RoiInput {
  invoicesPerMonth: number
  avgInvoice: number
  latePct: number
  avgDaysLate: number
  hoursPerWeek: number
  hourlyCost: number
}
export interface RoiResult {
  billedPerMonth: number
  cashHeldLate: number
  cashFreed: number
  hoursSavedPerMonth: number
  timeValuePerMonth: number
}
/** Illustrative payback: reminders cut lateness by 30% and chasing time by 70%. These two shares are assumptions, shown on the page. */
export const LATENESS_CUT = 0.3
export const TIME_CUT = 0.7
export function roi(i: RoiInput): RoiResult {
  const n = (v: number): number => (Number.isFinite(v) && v > 0 ? v : 0)
  const billedPerMonth = n(i.invoicesPerMonth) * n(i.avgInvoice)
  const cashHeldLate = billedPerMonth * Math.min(100, n(i.latePct)) / 100 * (n(i.avgDaysLate) / 30)
  const hoursSavedPerMonth = Math.round(n(i.hoursPerWeek) * 4.33 * TIME_CUT * 10) / 10
  return {
    billedPerMonth: Math.round(billedPerMonth),
    cashHeldLate: Math.round(cashHeldLate),
    cashFreed: Math.round(cashHeldLate * LATENESS_CUT),
    hoursSavedPerMonth,
    timeValuePerMonth: Math.round(hoursSavedPerMonth * n(i.hourlyCost)),
  }
}
