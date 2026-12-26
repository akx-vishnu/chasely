import { useMemo, useState } from 'react'
import { openInvoices } from '../domain/aging.js'
import { reliability } from '../domain/reliability.js'
import { statementFor } from '../domain/report.js'
import { ScoreBar } from './charts.js'
import { money, shortDate, useDemo } from './demo.js'

export function Clients() {
  const { state } = useDemo()
  const [open, setOpen] = useState<string | null>(null)
  const rows = useMemo(
    () =>
      state.clients
        .map((c) => {
          const rel = reliability(c.id, state.invoices, state.promises, state.today)
          const owed = openInvoices(state.invoices).filter((i) => i.clientId === c.id).reduce((a, i) => a + i.amount, 0)
          return { c, rel, owed }
        })
        .sort((a, b) => a.rel.score - b.rel.score),
    [state],
  )
  const st = open ? statementFor(state, open) : undefined
  if (st) {
    return (
      <div className="stack">
        <div className="row noprint">
          <button className="btn" onClick={() => setOpen(null)}>Back to clients</button>
          <button className="btn primary" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
        <article className="card statement" aria-label={`Statement for ${st.client.name}`}>
          <header className="between">
            <div><h2>Statement of account</h2><p className="muted">{state.settings.company} · {shortDate(state.today)}</p></div>
            <div className="right"><b>{st.client.name}</b><p className="muted">{st.client.contact}<br />{st.client.email}</p></div>
          </header>
          {st.lines.length === 0 ? <p className="empty">This client has nothing outstanding.</p> : (
            <table>
              <thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th>Days overdue</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {st.lines.map(({ invoice, overdue }) => (
                  <tr key={invoice.id}><td>{invoice.number}</td><td>{shortDate(invoice.issued)}</td><td>{shortDate(invoice.due)}</td><td>{overdue > 0 ? overdue : '-'}</td><td className="num">{money(invoice.amount)}</td></tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={4}>Overdue</td><td className="num">{money(st.overdueTotal)}</td></tr>
                <tr><td colSpan={4}><b>Total outstanding</b></td><td className="num"><b>{money(st.total)}</b></td></tr>
              </tfoot>
            </table>
          )}
          <p className="muted">Pay online at https://pay.example.com. Late fee {state.settings.lateFeePct}% per month on overdue balances. Questions? Reply to {state.settings.sender}.</p>
        </article>
      </div>
    )
  }
  return (
    <div className="stack">
      <header className="pagehead">
        <div><h2>Clients</h2><p className="muted">Reliability comes from each client's real payment history: lateness, how often they pay late and promises they kept.</p></div>
      </header>
      <section className="card">
        <div className="tablewrap">
          <table>
            <thead><tr><th>Client</th><th>Reliability</th><th>Avg days late</th><th>Late rate</th><th>Broken promises</th><th className="num">Owes now</th><th /></tr></thead>
            <tbody>
              {rows.map(({ c, rel, owed }) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b><small className="sub">{c.industry}</small></td>
                  <td><ScoreBar score={rel.score} /></td>
                  <td>{rel.avgDaysLate > 0 ? rel.avgDaysLate : 'on time'}</td>
                  <td>{Math.round(rel.lateRate * 100)}%</td>
                  <td>{rel.brokenPromises}</td>
                  <td className="num">{owed ? money(owed) : '-'}</td>
                  <td><button className="link" onClick={() => setOpen(c.id)} aria-label={`Open statement for ${c.name}`}>Statement</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
