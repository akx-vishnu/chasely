import type { Ledger, PromiseToPay, Reminder, Settings, Tone } from './types.js'
import { buildQueue } from './queue.js'
import { predict, activePromise } from './forecast.js'
import { reliability } from './reliability.js'
import { overdueDays } from './aging.js'
import { addDays, isIsoDate, daysBetween } from './time.js'
import { roll } from './rng.js'
import { buildLedger } from './seed.js'

export interface RunSummary {
  sent: number
  calls: number
  promises: number
  paid: number
  paidAmount: number
}
export interface ActivityEvent {
  day: string
  text: string
}
export interface State extends Ledger {
  /** Cash collected from overdue invoices that had at least one reminder. */
  recovered: number
  collected: number
  events: ActivityEvent[]
  lastRun?: RunSummary
  seq: number
}

export type Action =
  | { type: 'send'; invoiceId: string; tone: Tone }
  | { type: 'promise'; invoiceId: string; date: string }
  | { type: 'paid'; invoiceId: string }
  | { type: 'autopilot' }
  | { type: 'advance'; days: number }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'reset' }

export const initialState = (): State => ({ ...buildLedger(), recovered: 0, collected: 0, events: [], seq: 1 })

function log(s: State, text: string): State {
  return { ...s, events: [{ day: s.today, text }, ...s.events].slice(0, 40) }
}

function markPaid(s: State, invoiceId: string, on: string, how: string): State {
  const inv = s.invoices.find((i) => i.id === invoiceId)
  if (!inv || inv.paidOn) return s
  const chased = s.reminders.some((r) => r.invoiceId === invoiceId)
  const wasOverdue = overdueDays(inv, on) > 0
  const client = s.clients.find((c) => c.id === inv.clientId)
  const next: State = {
    ...s,
    invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, paidOn: on } : i)),
    collected: s.collected + inv.amount,
    recovered: s.recovered + (chased && wasOverdue ? inv.amount : 0),
  }
  return log(next, `${client?.name ?? 'Client'} paid ${inv.number} ($${inv.amount.toLocaleString('en-US')}) ${how}`)
}

function addReminder(s: State, invoiceId: string, tone: Tone): State {
  const r: Reminder = { id: `r${s.seq}`, invoiceId, sentOn: s.today, tone }
  return { ...s, reminders: [...s.reminders, r], seq: s.seq + 1 }
}

function addPromise(s: State, invoiceId: string, date: string): State {
  if (!isIsoDate(date) || date < s.today) return s
  const p: PromiseToPay = { invoiceId, madeOn: s.today, promisedFor: date }
  return { ...s, promises: [...s.promises.filter((x) => x.invoiceId !== invoiceId), p] }
}

function autopilot(s: State): State {
  const queue = buildQueue(s)
  const sum: RunSummary = { sent: 0, calls: 0, promises: 0, paid: 0, paidAmount: 0 }
  let cur = s
  for (const q of queue) {
    if (q.action.kind === 'call') {
      sum.calls += 1
      continue
    }
    if (q.action.kind !== 'send') continue
    cur = addReminder(cur, q.invoice.id, q.action.tone)
    sum.sent += 1
    const r = roll(`${q.invoice.id}|${s.today}|reply`)
    const goodPayer = q.rel.score >= 35
    if (goodPayer && r < 0.3) {
      cur = addPromise(cur, q.invoice.id, addDays(s.today, 2 + Math.floor(roll(`${q.invoice.id}|when`) * 6)))
      sum.promises += 1
    } else if (goodPayer && r < 0.42 && q.overdue > 0) {
      cur = markPaid(cur, q.invoice.id, s.today, 'right after the reminder')
      sum.paid += 1
      sum.paidAmount += q.invoice.amount
    }
  }
  return log({ ...cur, lastRun: sum }, `Autopilot sent ${sum.sent} reminders, got ${sum.promises} promises and ${sum.paid} payments, flagged ${sum.calls} for a call`)
}

/** Moves the demo clock forward one day at a time. Payments follow each client's habits, promises are kept or broken. */
function advance(s: State, days: number): State {
  let cur = s
  for (let d = 0; d < Math.max(0, Math.min(14, Math.floor(days))); d++) {
    const day = addDays(cur.today, 1)
    cur = { ...cur, today: day }
    for (const inv of cur.invoices.filter((i) => !i.paidOn)) {
      const rel = reliability(inv.clientId, cur.invoices, cur.promises, day)
      const promise = cur.promises.find((p) => p.invoiceId === inv.id && p.promisedFor === day)
      if (promise) {
        if (roll(`${inv.id}|${day}|kept`) < (rel.score >= 55 ? 0.9 : 0.5)) cur = markPaid(cur, inv.id, day, 'as promised')
        else cur = log(cur, `${cur.clients.find((c) => c.id === inv.clientId)?.name ?? 'Client'} broke their promise on ${inv.number}`)
        continue
      }
      const chased = cur.reminders.some((r) => r.invoiceId === inv.id)
      const pred = predict(inv, rel, day, { chased, chaseEffect: cur.settings.chaseEffect, promise: activePromise(cur.promises, inv.id, day) })
      if (daysBetween(pred.date, day) >= 0 && roll(`${inv.id}|${day}|pay`) < 0.3 * pred.probability) cur = markPaid(cur, inv.id, day, 'on their usual schedule')
    }
  }
  return cur
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'send': {
      const inv = s.invoices.find((i) => i.id === a.invoiceId)
      if (!inv || inv.paidOn) return s
      return log(addReminder(s, a.invoiceId, a.tone), `Sent a ${a.tone} reminder for ${inv.number}`)
    }
    case 'promise': {
      const next = addPromise(s, a.invoiceId, a.date)
      return next === s ? s : log(next, `Logged a promise to pay on ${a.date}`)
    }
    case 'paid':
      return markPaid(s, a.invoiceId, s.today, 'by hand')
    case 'autopilot':
      return autopilot(s)
    case 'advance':
      return log(advance(s, a.days), `Moved ahead ${a.days} days`)
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'reset':
      return initialState()
  }
}
