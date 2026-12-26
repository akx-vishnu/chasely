import { forecast } from '../src/domain/forecast.js'
import { parseLedger } from '../src/domain/validate.js'
import { failure, json, readJson } from './_shared.js'

/** POST a ledger -> eight weeks of expected cash, with and without chasing. */
export async function POST(req: Request): Promise<Response> {
  try {
    const ledger = parseLedger(await readJson(req))
    const e = ledger.settings.chaseEffect
    if (e < 0 || e > 0.8) return json({ error: 'chaseEffect must be between 0 and 0.8' }, 400)
    return json(forecast(ledger))
  } catch (err) {
    return failure(err)
  }
}
