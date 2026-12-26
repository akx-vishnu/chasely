import type { Client, Invoice, Ledger } from './types.js'
import { mulberry32 } from './rng.js'
import { addDays } from './time.js'
import { DEFAULT_SETTINGS } from './queue.js'

export const DEMO_TODAY = '2026-12-14'

type Profile = 'reliable' | 'drifter' | 'slow' | 'risky'
// [mean days late, spread, openInvoiceMaxAgeDays]
const PROFILE: Record<Profile, [number, number, number]> = { reliable: [-1, 2, 40], drifter: [9, 5, 70], slow: [24, 9, 105], risky: [45, 16, 130] }

const ROWS: [string, string, string, Profile, number, number][] = [
  ['Brightleaf Dental Group', 'Dana Whitfield', 'Healthcare', 'reliable', 6200, 30],
  ['Kestrel Logistics', 'Marcus Oyelaran', 'Logistics', 'slow', 14800, 30],
  ['Maple & Finch Bakery', 'Priya Raman', 'Food and beverage', 'drifter', 2400, 15],
  ['Orbit Fitness Co', 'Jonas Becker', 'Fitness', 'risky', 5200, 30],
  ['Harborview Realty', 'Elena Costa', 'Real estate', 'drifter', 9100, 30],
  ['Lumen Pediatrics', 'Hannah Kim', 'Healthcare', 'reliable', 4800, 30],
  ['Northwind Outfitters', 'Tom Delaney', 'Retail', 'slow', 11200, 45],
  ['Pinecrest Legal', 'Aaliyah Brooks', 'Legal', 'reliable', 7600, 30],
  ['Saffron Table Restaurants', 'Rohan Mehta', 'Hospitality', 'risky', 8400, 30],
  ['Tidewater Marine Supply', 'Gus Halvorsen', 'Wholesale', 'drifter', 12600, 45],
  ['Vantage Auto Group', 'Colleen Murphy', 'Automotive', 'slow', 18500, 45],
  ['Willow & Oak Interiors', 'Sofia Alvarez', 'Design', 'reliable', 3600, 14],
  ['Zenith Solar', 'Kwame Asante', 'Energy', 'drifter', 15800, 45],
  ['Copperline Plumbing', 'Ray Delgado', 'Trades', 'risky', 3200, 14],
  ['Evergreen Pharmacy', 'Nadia Hussain', 'Healthcare', 'reliable', 5400, 30],
  ['Fable Books', 'Oliver Grant', 'Retail', 'drifter', 2200, 15],
  ['Granite Peak Climbing', 'Mia Johansson', 'Fitness', 'slow', 4200, 30],
  ['Halcyon Spa', 'Tessa Nguyen', 'Hospitality', 'drifter', 3900, 30],
  ['Ironwood Builders', 'Dmitri Volkov', 'Construction', 'risky', 21000, 60],
  ['Juniper Learning', 'Grace Lindqvist', 'Education', 'reliable', 6800, 30],
  ['Keystone Insurance Brokers', 'Arjun Nair', 'Insurance', 'slow', 9800, 30],
  ['Lakeshore Vet Clinic', 'Beth Calloway', 'Healthcare', 'reliable', 3100, 14],
  ['Meridian Accounting', 'Hugo Fernandez', 'Finance', 'drifter', 7200, 30],
  ['Nimbus Cloud Labs', 'Ingrid Sorensen', 'Software', 'slow', 16400, 45],
]

export function buildLedger(): Ledger {
  const rnd = mulberry32(20261214)
  const clients: Client[] = []
  const invoices: Invoice[] = []
  let n = 1000
  ROWS.forEach(([name, contact, industry, profile, base, terms], i) => {
    const id = `c${i + 1}`
    const slug = name.toLowerCase().replace(/[^a-z]+/g, '')
    clients.push({ id, name, contact, email: `${contact.split(' ')[0].toLowerCase()}@${slug}.example`, industry, terms })
    const [mean, spread, maxAge] = PROFILE[profile]
    const history = 4 + Math.floor(rnd() * 4)
    for (let h = history; h >= 1; h--) {
      const issued = addDays(DEMO_TODAY, -(130 + h * 32 + Math.floor(rnd() * 8)))
      const due = addDays(issued, terms)
      const amount = Math.round((base * (0.7 + rnd() * 0.6)) / 50) * 50
      const late = Math.round(mean + (rnd() * 2 - 1) * spread)
      const paidOn = addDays(due, late)
      if (paidOn >= DEMO_TODAY) continue
      invoices.push({ id: `inv${n}`, clientId: id, number: `INV-${n}`, amount, issued, due, paidOn })
      n += 1
    }
    const open = profile === 'reliable' ? 1 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 3)
    for (let o = 0; o < open; o++) {
      const age = 4 + Math.floor(rnd() * maxAge)
      const issued = addDays(DEMO_TODAY, -age)
      const amount = Math.round((base * (0.7 + rnd() * 0.7)) / 50) * 50
      invoices.push({ id: `inv${n}`, clientId: id, number: `INV-${n}`, amount, issued, due: addDays(issued, terms) })
      n += 1
    }
  })
  return { clients, invoices, reminders: [], promises: [], settings: { ...DEFAULT_SETTINGS }, today: DEMO_TODAY }
}
