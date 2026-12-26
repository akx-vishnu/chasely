import { useMemo } from 'react'
import { aging } from '../domain/aging.js'
import { buildQueue } from '../domain/queue.js'
import { summarize } from '../domain/report.js'
import { AgingChart } from './charts.js'
import { money, shortDate, useDemo } from './demo.js'

export function Overview({ go }: { go: (tab: 'chase' | 'forecast') => void }) {
  const { state, dispatch } = useDemo()
  const sum = useMemo(() => summarize(state), [state])
  const age = useMemo(() => aging(state.invoices, state.today), [state])
  const top = useMemo(() => buildQueue(state).filter((q) => q.action.kind === 'send' || q.action.kind === 'call').slice(0, 5), [state])
  const run = state.lastRun
  return (
    <div className="stack">
      <header className="pagehead">
        <div>
          <h2>Good morning, {state.settings.sender.split(' ')[0]}</h2>
          <p className="muted">{state.settings.company} · books as of {shortDate(state.today)}</p>
        </div>
        <div className="row">
          <button className="btn primary" onClick={() => dispatch({ type: 'autopilot' })}>Run chase autopilot</button>
          <button className="btn" onClick={() => dispatch({ type: 'advance', days: 7 })}>Skip ahead 7 days</button>
        </div>
      </header>
      {run && (
        <p className="notice" role="status">
          Autopilot sent <b>{run.sent}</b> reminders, got <b>{run.promises}</b> promises to pay and <b>{run.paid}</b> payments ({money(run.paidAmount)}), and flagged <b>{run.calls}</b> for a personal call. Client replies are simulated.
        </p>
      )}
      <section className="kpis" aria-label="Key numbers">
        <div className="kpi"><span>Outstanding</span><b>{money(sum.outstanding)}</b></div>
        <div className="kpi bad"><span>Overdue</span><b>{money(sum.overdue)}</b><small>{sum.overduePct}% of receivables</small></div>
        <div className="kpi"><span>Days sales outstanding</span><b>{sum.dso}</b><small>days to get paid</small></div>
        <div className="kpi good"><span>Recovered by chasing</span><b>{money(state.recovered)}</b><small>since you started</small></div>
      </section>
      <div className="two">
        <section className="card">
          <h3>Who owes you, by age</h3>
          <AgingChart data={age} />
        </section>
        <section className="card">
          <div className="between"><h3>Chase first</h3><button className="link" onClick={() => go('chase')}>Open queue</button></div>
          {top.length === 0 ? <p className="empty">Nothing to chase right now. Skip ahead a week to see what comes due.</p> : (
            <ul className="mini">
              {top.map((q) => (
                <li key={q.invoice.id}>
                  <span><b>{q.client.name}</b><small>{q.invoice.number} · {q.overdue > 0 ? `${q.overdue} days overdue` : 'due soon'}</small></span>
                  <span className="amt">{money(q.invoice.amount)}<small className={`tag ${q.action.kind}`}>{q.action.kind === 'call' ? 'Call' : q.tone}</small></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div className="two">
        <section className="card promo">
          <h3>Next 4 weeks</h3>
          <p className="big">{money(sum.expected30)}</p>
          <p className="muted">expected cash with chasing, {money(sum.uplift)} more than doing nothing across 8 weeks.</p>
          <button className="btn" onClick={() => go('forecast')}>See the forecast</button>
        </section>
        <section className="card">
          <h3>Activity</h3>
          {state.events.length === 0 ? <p className="empty">Nothing yet. Run the autopilot or send a reminder.</p> : (
            <ul className="feed">
              {state.events.slice(0, 6).map((e, i) => <li key={`${e.day}-${i}`}><small>{shortDate(e.day)}</small> {e.text}</li>)}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
