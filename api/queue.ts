import { buildQueue } from '../src/domain/queue.js'
import { summarize } from '../src/domain/report.js'
import { parseLedger } from '../src/domain/validate.js'
import { failure, json, readJson } from './_shared.js'

/** POST a ledger -> the ranked chase queue and a summary. */
export async function POST(req: Request): Promise<Response> {
  try {
    const ledger = parseLedger(await readJson(req))
    return json({ queue: buildQueue(ledger), summary: summarize(ledger) })
  } catch (err) {
    return failure(err)
  }
}
