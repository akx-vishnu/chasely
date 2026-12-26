import type { Client, Invoice, Settings, Tone } from './types.js'
import { money } from './time.js'

export interface Draft {
  subject: string
  body: string
}
export const TONE_LABEL: Record<Tone, string> = { 'heads-up': 'Heads-up', friendly: 'Friendly nudge', firm: 'Firm follow-up', final: 'Final notice' }

export function payLink(inv: Invoice): string {
  return `https://pay.example.com/${inv.number.toLowerCase()}`
}

/** A ready-to-send reminder. The wording follows the tone; amounts and dates always come from the invoice. */
export function draftMessage(inv: Invoice, client: Client, tone: Tone, settings: Settings, overdue: number): Draft {
  const first = client.contact.split(' ')[0]
  const amt = money(inv.amount)
  const link = payLink(inv)
  const fee = settings.lateFeePct > 0 ? ` A late fee of ${settings.lateFeePct}% per month applies under our terms.` : ''
  const sign = `Thanks,\n${settings.sender}\n${settings.company}`
  const days = Math.abs(overdue)
  switch (tone) {
    case 'heads-up':
      return {
        subject: `Invoice ${inv.number} is due ${overdue === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`}`,
        body: `Hi ${first},\n\nA quick heads-up that invoice ${inv.number} for ${amt} is due on ${inv.due}. You can pay it here: ${link}\n\nIf anything is holding it up, just tell me and I will sort it out.\n\n${sign}`,
      }
    case 'friendly':
      return {
        subject: `Quick check on invoice ${inv.number}`,
        body: `Hi ${first},\n\nInvoice ${inv.number} for ${amt} was due ${days} day${days === 1 ? '' : 's'} ago and I do not see a payment yet. It is easy to miss, so here is the link again: ${link}\n\nIf it is already on its way, ignore this. If you need a different PO number or a new copy, reply and I will send it today.\n\n${sign}`,
      }
    case 'firm':
      return {
        subject: `Overdue: invoice ${inv.number} (${amt}, ${days} days)`,
        body: `Hi ${first},\n\nInvoice ${inv.number} for ${amt} is now ${days} days overdue.${fee}\n\nPlease pay today using ${link}, or reply with the date I can expect payment. If there is a dispute, tell me what it is so we can fix it quickly.\n\n${sign}`,
      }
    case 'final':
      return {
        subject: `Final notice: invoice ${inv.number}, ${amt}, ${days} days overdue`,
        body: `Hi ${first},\n\nThis is a final notice for invoice ${inv.number} (${amt}), which is ${days} days overdue.${fee}\n\nUnless payment or a confirmed payment date reaches me within 3 business days, we will pause ongoing work for ${client.name} and pass the account to collections. Pay now: ${link}\n\nI would much rather resolve this directly, so please call me.\n\n${sign}`,
      }
  }
}
