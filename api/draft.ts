import { draftMessage } from '../src/domain/messages.js'
import { buildQueue } from '../src/domain/queue.js'
import { BadRequest, parseLedger } from '../src/domain/validate.js'
import type { Tone } from '../src/domain/types.js'
import { failure, json, readJson } from './_shared.js'

const TONES: Tone[] = ['heads-up', 'friendly', 'firm', 'final']

/** POST { ledger, invoiceId, tone? } -> a reminder draft. The tone defaults to the one the queue recommends. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as { ledger?: unknown; invoiceId?: unknown; tone?: unknown }
    const ledger = parseLedger(body?.ledger)
    const item = buildQueue(ledger).find((q) => q.invoice.id === body.invoiceId)
    if (!item) throw new BadRequest('invoice not found or already paid')
    const tone = body.tone === undefined ? item.tone : TONES.find((t) => t === body.tone)
    if (!tone) throw new BadRequest('no reminder is due for this invoice yet, pick a tone')
    return json({ tone, ...draftMessage(item.invoice, item.client, tone, ledger.settings, item.overdue) })
  } catch (err) {
    return failure(err)
  }
}
