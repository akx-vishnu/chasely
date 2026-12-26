import { summarize } from '../src/domain/report.js'
import { buildLedger } from '../src/domain/seed.js'
import { json } from './_shared.js'

/** GET -> headline numbers for the demo company, computed on the server. */
export function GET(): Response {
  return json(summarize(buildLedger()))
}
