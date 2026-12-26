import type { Ledger } from './types.js'
import { isIsoDate } from './time.js'

export class BadRequest extends Error {}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Checks the shape of a ledger sent to the API. Throws BadRequest with a readable message. */
export function parseLedger(body: unknown): Ledger {
  if (!isObj(body)) throw new BadRequest('body must be a JSON object')
  const { clients, invoices, reminders, promises, settings, today } = body
  if (!Array.isArray(clients) || !Array.isArray(invoices)) throw new BadRequest('clients and invoices must be arrays')
  if (!Array.isArray(reminders) || !Array.isArray(promises)) throw new BadRequest('reminders and promises must be arrays')
  if (invoices.length > 1000 || clients.length > 300) throw new BadRequest('send at most 1000 invoices and 300 clients')
  if (!isIsoDate(today)) throw new BadRequest('today must be a YYYY-MM-DD date')
  if (!isObj(settings) || typeof settings.chaseEffect !== 'number') throw new BadRequest('settings.chaseEffect is required')
  const ids = new Set<string>()
  for (const c of clients) if (isObj(c) && typeof c.id === 'string') ids.add(c.id)
  for (const inv of invoices) {
    if (!isObj(inv) || typeof inv.id !== 'string' || typeof inv.amount !== 'number' || !(inv.amount > 0)) throw new BadRequest('each invoice needs an id and a positive amount')
    if (!isIsoDate(inv.due) || !isIsoDate(inv.issued)) throw new BadRequest(`invoice ${inv.id} has an invalid date`)
    if (typeof inv.clientId !== 'string' || !ids.has(inv.clientId)) throw new BadRequest(`invoice ${inv.id} references an unknown client`)
  }
  return body as unknown as Ledger
}
