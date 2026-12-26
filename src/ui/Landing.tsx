import { useMemo, useState } from 'react'
import { LATENESS_CUT, TIME_CUT, roi, type RoiInput } from '../domain/roi.js'
import { summarize } from '../domain/report.js'
import { buildLedger } from '../domain/seed.js'
import { Theme } from './Theme.js'
import { money } from './demo.js'
import { Logo } from './Logo.js'

const SITE = 'https://akshajvnair.vercel.app'
const STEPS = [
  ['1', 'Score every client', 'Chasely reads each client\'s real payment history: how late they pay, how often, and whether they keep promises.'],
  ['2', 'Send the right nudge', 'A friendly note at day 3, a firm one at day 21, a final notice at day 45. Tone follows age and who the client is.'],
  ['3', 'Forecast the cash', 'See the next eight weeks of expected collections, with and without chasing, and track every promise to pay.'],
]
const FEATURES = [
  ['Reliability scores', 'A 0 to 100 score per client from lateness, late rate and broken promises.'],
  ['Tone by age', 'Heads-up, friendly, firm and final templates, with your late fee and your name.'],
  ['Chase queue', 'Ranked by money at stake. Big, badly late invoices are flagged for a phone call.'],
  ['Promise tracking', 'Log "I will pay on Friday". Chasely holds the nagging, then flags broken promises.'],
  ['Cash forecast', 'Eight weeks of expected cash. Move the slider to match what reminders do in your books.'],
  ['Client statements', 'One-click printable statement per client, ready to save as a PDF.'],
]
const TIERS = [
  ['Solo', '$19', 'per month', ['Up to 50 open invoices', 'Reminder drafts and queue', 'Cash forecast']],
  ['Studio', '$49', 'per month', ['Up to 300 open invoices', 'Autopilot and promise tracking', 'Statements and CSV export', 'Team of 5'], true],
  ['Agency', '$99', 'per month', ['Unlimited invoices', 'Accounting sync (QuickBooks, Xero)', 'Custom templates', 'Priority support']],
]

export function Landing({ open }: { open: () => void }) {
  const sum = useMemo(() => summarize(buildLedger()), [])
  const [r, setR] = useState<RoiInput>({ invoicesPerMonth: 60, avgInvoice: 3200, latePct: 35, avgDaysLate: 24, hoursPerWeek: 6, hourlyCost: 55 })
  const out = roi(r)
  const set = (k: keyof RoiInput) => (e: { target: { value: string } }): void => setR({ ...r, [k]: e.target.value === '' ? 0 : Number(e.target.value) })
  return (
    <div className="landing">
      <header className="lnav">
        <Logo size={32} />
        <nav aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#roi">What it is worth</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <div className="row"><Theme /><button className="btn primary" onClick={open}>Open the demo</button></div>
      </header>
      <section className="hero">
        <div>
          <p className="eyebrow">For agencies, studios and consultancies</p>
          <h1>Get paid sooner without the awkward emails.</h1>
          <p className="lede">Chasely scores every client by how they really pay, drafts the right reminder for the day, tracks promises and forecasts your next eight weeks of cash. Open the demo books and try it, no sign-up.</p>
          <div className="row wrap">
            <button className="btn primary big" onClick={open}>Open the live demo</button>
            <a className="btn big" href="#how">See how it works</a>
          </div>
          <p className="fine">Demo company: 24 clients, 44 open invoices, all synthetic.</p>
        </div>
        <div className="mock" aria-hidden="true">
          <div className="mock-top"><span>Overdue</span><b>{money(sum.overdue)}</b><small>{sum.overduePct}% of {money(sum.outstanding)}</small></div>
          {[['Ironwood Builders', '$16,150', 'Final notice'], ['Kestrel Logistics', '$19,200', 'Call today'], ['Nimbus Cloud Labs', '$22,800', 'Friendly nudge']].map(([n, a, t]) => (
            <div className="mock-row" key={n}><span>{n}</span><b>{a}</b><em>{t}</em></div>
          ))}
          <div className="mock-bars"><i style={{ height: '48%' }} /><i style={{ height: '70%' }} /><i style={{ height: '58%' }} /><i style={{ height: '34%' }} /><i style={{ height: '40%' }} /></div>
        </div>
      </section>
      <section className="stats" aria-label="The problem">
        <div><b>{sum.dso} days</b><span>to get paid in the demo books</span></div>
        <div><b>{money(sum.overdue)}</b><span>overdue right now</span></div>
        <div><b>{sum.toChase + sum.toCall}</b><span>invoices that need a nudge today</span></div>
      </section>
      <section id="how" className="block">
        <h2>How it works</h2>
        <div className="steps">
          {STEPS.map(([n, t, d]) => <div key={n} className="step"><span>{n}</span><h3>{t}</h3><p>{d}</p></div>)}
        </div>
      </section>
      <section className="block">
        <h2>Everything a small finance desk does by hand</h2>
        <div className="grid3">
          {FEATURES.map(([t, d]) => <div key={t} className="feat"><h3>{t}</h3><p>{d}</p></div>)}
        </div>
      </section>
      <section id="roi" className="block roi">
        <h2>What it could be worth to you</h2>
        <p className="muted">Illustrative. Assumes reminders cut lateness by {LATENESS_CUT * 100}% and chasing time by {TIME_CUT * 100}%. Change the numbers to yours.</p>
        <div className="roi-grid">
          <div className="roi-in">
            {([['invoicesPerMonth', 'Invoices per month'], ['avgInvoice', 'Average invoice ($)'], ['latePct', 'Share paid late (%)'], ['avgDaysLate', 'Average days late'], ['hoursPerWeek', 'Hours a week spent chasing'], ['hourlyCost', 'Cost of an hour ($)']] as [keyof RoiInput, string][]).map(([k, label]) => (
              <label key={k} className="field"><span>{label}</span><input type="number" min={0} value={r[k]} onChange={set(k)} /></label>
            ))}
          </div>
          <div className="roi-out" aria-live="polite">
            <div><span>Cash stuck in late invoices, on average</span><b>{money(out.cashHeldLate)}</b></div>
            <div><span>Cash freed up</span><b className="good">{money(out.cashFreed)}</b></div>
            <div><span>Hours saved each month</span><b>{out.hoursSavedPerMonth}</b></div>
            <div><span>Time worth, each month</span><b className="good">{money(out.timeValuePerMonth)}</b></div>
          </div>
        </div>
      </section>
      <section id="pricing" className="block">
        <h2>Simple pricing</h2>
        <p className="muted">Illustrative pricing for the product concept. This demo is free and has no sign-up.</p>
        <div className="grid3">
          {TIERS.map(([name, price, per, items, hot]) => (
            <div key={String(name)} className={hot ? 'tier hot' : 'tier'}>
              <h3>{name}</h3>
              <p className="price">{price}<small> {per}</small></p>
              <ul>{(items as string[]).map((i) => <li key={i}>{i}</li>)}</ul>
              <button className={hot ? 'btn primary' : 'btn'} onClick={open}>Try the demo</button>
            </div>
          ))}
        </div>
      </section>
      <section className="block cta">
        <h2>Want something like this built?</h2>
        <p>Chasely is a portfolio product by Akshaj V Nair. If your team needs a custom finance, booking or operations tool, let's talk.</p>
        <div className="row wrap">
          <a className="btn primary big" href={SITE} target="_blank" rel="noopener noreferrer">Get in touch</a>
          <button className="btn big" onClick={open}>Back to the demo</button>
        </div>
      </section>
    </div>
  )
}
