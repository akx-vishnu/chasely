export interface Client {
  id: string
  name: string
  contact: string
  email: string
  industry: string
  /** Payment terms in days. */
  terms: number
}
export interface Invoice {
  id: string
  clientId: string
  number: string
  amount: number
  issued: string
  due: string
  paidOn?: string
}
export interface PromiseToPay {
  invoiceId: string
  madeOn: string
  promisedFor: string
}
export type Tone = 'heads-up' | 'friendly' | 'firm' | 'final'
export interface Reminder {
  id: string
  invoiceId: string
  sentOn: string
  tone: Tone
}
export interface Settings {
  company: string
  sender: string
  /** Remind unreliable clients this many days before the due date. */
  headsUpDays: number
  /** Minimum days between two reminders for one invoice, per tone. */
  cadence: Record<Tone, number>
  /** Late fee percent mentioned in firm and final reminders. 0 turns it off. */
  lateFeePct: number
  /** Final-stage invoices at or above this amount are flagged for a phone call. */
  callAbove: number
  /** Share of a client's habitual lateness that a reminder removes (0 to 0.8). */
  chaseEffect: number
}
export interface Ledger {
  clients: Client[]
  invoices: Invoice[]
  reminders: Reminder[]
  promises: PromiseToPay[]
  settings: Settings
  today: string
}
