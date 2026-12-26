const DAY = 86_400_000
const toMs = (s: string): number => Date.parse(`${s}T00:00:00Z`)
export const addDays = (s: string, n: number): string => new Date(toMs(s) + n * DAY).toISOString().slice(0, 10)
/** Whole days from a to b (positive when b is later). */
export const daysBetween = (a: string, b: string): number => Math.round((toMs(b) - toMs(a)) / DAY)
export const isIsoDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s)) && new Date(toMs(s)).toISOString().slice(0, 10) === s
export const weekIndex = (today: string, date: string): number => Math.floor(daysBetween(today, date) / 7)
export function shortDate(s: string): string {
  const d = new Date(toMs(s))
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
export const money = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`
