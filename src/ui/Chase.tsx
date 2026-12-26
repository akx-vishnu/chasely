import { useEffect, useMemo, useState } from 'react'
import { fetchDraft, fetchQueue, type Source } from '../api.js'
import { TONE_LABEL, type Draft } from '../domain/messages.js'
import { buildQueue, type QueueItem } from '../domain/queue.js'
import { queueCsv } from '../domain/report.js'
import { addDays } from '../domain/time.js'
import type { Tone } from '../domain/types.js'
import { ScoreBar } from './charts.js'
import { money, shortDate, useDemo } from './demo.js'

type Filter = 'todo' | 'call' | 'wait' | 'all'
const TONES: Tone[] = ['heads-up', 'friendly', 'firm', 'final']

function actionLabel(q: QueueItem): string {
  if (q.action.kind === 'call') return 'Call'
  if (q.action.kind === 'send') return TONE_LABEL[q.action.tone]
  if (q.action.kind === 'wait') return 'Waiting'
  return 'Not yet'
}

export function Chase() {
  const { state, dispatch } = useDemo()
  const local = useMemo(() => buildQueue(state), [state])
  const [remote, setRemote] = useState<{ forState: unknown; queue: QueueItem[]; source: Source; ms: number } | null>(null)
  useEffect(() => {
    let live = true
    const t0 = performance.now()
    void fetchQueue(state).then((r) => {
      if (live) setRemote({ forState: state, queue: r.queue, source: r.source, ms: Math.round(performance.now() - t0) })
    })
    return () => {
      live = false
    }
  }, [state])
  const queue = remote && remote.forState === state ? remote.queue : local
  const [filter, setFilter] = useState<Filter>('todo')
  const [pick, setPick] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const shown = queue.filter((q) => (filter === 'all' ? true : filter === 'todo' ? q.action.kind === 'send' : filter === 'call' ? q.action.kind === 'call' : q.action.kind === 'wait'))
  const sel = queue.find((q) => q.invoice.id === pick) ?? shown[0]
  const count = (k: Filter): number => queue.filter((q) => (k === 'all' ? true : k === 'todo' ? q.action.kind === 'send' : k === 'call' ? q.action.kind === 'call' : q.action.kind === 'wait')).length
  const download = (): void => {
    const url = URL.createObjectURL(new Blob([queueCsv(queue)], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'chase-queue.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="stack">
      <header className="pagehead">
        <div>
          <h2>Chase queue</h2>
          <p className="muted">Ranked by money at stake and how this client usually pays. <span className="source" title="Where the ranking was computed">{remote?.source === 'server' ? `Ranked by the API in ${remote.ms} ms` : 'Ranked in your browser'}</span></p>
        </div>
        <div className="row">
          <button className="btn primary" onClick={() => dispatch({ type: 'autopilot' })} disabled={count('todo') === 0}>Send all {count('todo')} due reminders</button>
          <button className="btn" onClick={download}>Export CSV</button>
        </div>
      </header>
      {note && <p className="notice" role="status">{note}</p>}
      <div className="chips" role="tablist" aria-label="Filter queue">
        {(['todo', 'call', 'wait', 'all'] as Filter[]).map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'chip on' : 'chip'} onClick={() => { setFilter(f); setPick(null) }}>
            {{ todo: 'Reminders due', call: 'Needs a call', wait: 'Waiting', all: 'All open' }[f]} <span>{count(f)}</span>
          </button>
        ))}
      </div>
      <div className="split">
        <section className="card list" aria-label="Invoices">
          {shown.length === 0 ? <p className="empty">Nothing in this list. Try another filter, or skip ahead a week from the Overview.</p> : (
            <ul>
              {shown.map((q) => (
                <li key={q.invoice.id}>
                  <button className={sel?.invoice.id === q.invoice.id ? 'qrow on' : 'qrow'} onClick={() => setPick(q.invoice.id)} aria-pressed={sel?.invoice.id === q.invoice.id}>
                    <span className="qmain"><b>{q.client.name}</b><small>{q.invoice.number} · {q.overdue > 0 ? `${q.overdue} days overdue` : q.overdue === 0 ? 'due today' : `due in ${-q.overdue} days`}</small></span>
                    <span className="amt">{money(q.invoice.amount)}<small className={`tag ${q.action.kind}`}>{actionLabel(q)}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {sel ? <Detail key={sel.invoice.id} item={sel} notify={setNote} /> : <section className="card"><p className="empty">Pick an invoice to see the drafted message.</p></section>}
      </div>
    </div>
  )
}

function Detail({ item, notify }: { item: QueueItem; notify: (m: string) => void }) {
  const { state, dispatch } = useDemo()
  const [tone, setTone] = useState<Tone>(item.tone ?? (item.overdue > 0 ? 'friendly' : 'heads-up'))
  const [draft, setDraft] = useState<Draft | null>(null)
  const [source, setSource] = useState<Source>('browser')
  const [body, setBody] = useState('')
  const [date, setDate] = useState(addDays(state.today, 5))
  useEffect(() => {
    let live = true
    void fetchDraft(state, item.invoice.id, tone).then((r) => {
      if (!live) return
      setDraft(r.draft)
      setBody(r.draft.body)
      setSource(r.source)
    })
    return () => {
      live = false
    }
    // The draft depends on the invoice and tone only; the ledger is read when they change.
  }, [item.invoice.id, tone])
  const sent = state.reminders.filter((r) => r.invoiceId === item.invoice.id)
  const promise = state.promises.find((p) => p.invoiceId === item.invoice.id && p.promisedFor >= state.today)
  const dateOk = date >= state.today
  return (
    <section className="card detail" aria-label="Selected invoice">
      <div className="between">
        <div>
          <h3>{item.client.name}</h3>
          <p className="muted">{item.client.contact} · {item.client.industry} · net {item.client.terms}</p>
        </div>
        <div className="amtbig">{money(item.invoice.amount)}<small>{item.invoice.number}</small></div>
      </div>
      <div className="facts">
        <span>Pays <b>{item.rel.avgDaysLate > 0 ? `${Math.round(item.rel.avgDaysLate)} days late` : 'on time'}</b> on average</span>
        <span>Reliability <ScoreBar score={item.rel.score} /></span>
        {item.rel.brokenPromises > 0 && <span className="warn">{item.rel.brokenPromises} broken promise{item.rel.brokenPromises > 1 ? 's' : ''}</span>}
        {promise && <span className="okay">Promised {shortDate(promise.promisedFor)}</span>}
      </div>
      {item.action.kind === 'call' && <p className="notice">This one is large and badly overdue. Call first, then use the final notice as a written record.</p>}
      {item.action.kind === 'wait' && <p className="notice">{item.action.reason}. You can still send another reminder below.</p>}
      <div className="tones" role="radiogroup" aria-label="Tone">
        {TONES.map((t) => (
          <button key={t} role="radio" aria-checked={tone === t} className={tone === t ? 'chip on' : 'chip'} onClick={() => setTone(t)}>{TONE_LABEL[t]}</button>
        ))}
      </div>
      <label className="field">
        <span>Subject</span>
        <input readOnly value={draft?.subject ?? ''} aria-label="Subject" />
      </label>
      <label className="field">
        <span>Message to {item.client.email} <small className="source">{source === 'server' ? 'drafted by the API' : 'drafted in your browser'}</small></span>
        <textarea rows={11} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Message body" />
      </label>
      <div className="row wrap">
        <button className="btn primary" onClick={() => { dispatch({ type: 'send', invoiceId: item.invoice.id, tone }); notify('Reminder sent (simulated).') }}>Send reminder</button>
        <button className="btn" onClick={() => { void navigator.clipboard?.writeText(`${draft?.subject ?? ''}\n\n${body}`); notify('Copied to the clipboard.') }}>Copy</button>
        <button className="btn ok" onClick={() => { dispatch({ type: 'paid', invoiceId: item.invoice.id }); notify('Marked as paid.') }}>Mark paid</button>
      </div>
      <div className="row wrap promise">
        <label>
          Client promised to pay on
          <input type="date" value={date} min={state.today} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="btn" disabled={!dateOk} onClick={() => { dispatch({ type: 'promise', invoiceId: item.invoice.id, date }); notify(`Promise logged for ${shortDate(date)}.`) }}>Log promise</button>
      </div>
      {!dateOk && <p className="error" role="alert">A promised date cannot be in the past.</p>}
      {sent.length > 0 && <p className="muted">History: {sent.map((r) => `${TONE_LABEL[r.tone]} on ${shortDate(r.sentOn)}`).join(', ')}</p>}
    </section>
  )
}
