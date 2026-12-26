import { useEffect, useMemo, useState } from 'react'
import { fetchForecast, type Source } from '../api.js'
import { forecast } from '../domain/forecast.js'
import { ForecastChart } from './charts.js'
import { money, useDemo } from './demo.js'

export function Forecast() {
  const { state, dispatch } = useDemo()
  const local = useMemo(() => forecast(state), [state])
  const [remote, setRemote] = useState<{ forState: unknown; f: typeof local; source: Source } | null>(null)
  useEffect(() => {
    let live = true
    void fetchForecast(state).then((r) => {
      if (live) setRemote({ forState: state, f: r.forecast, source: r.source })
    })
    return () => {
      live = false
    }
  }, [state])
  const f = remote && remote.forState === state ? remote.f : local
  const pct = Math.round(state.settings.chaseEffect * 100)
  return (
    <div className="stack">
      <header className="pagehead">
        <div>
          <h2>Cash-flow forecast</h2>
          <p className="muted">Eight weeks of expected collections from open invoices. <span className="source">{remote?.source === 'server' ? 'Computed by the API' : 'Computed in your browser'}</span></p>
        </div>
      </header>
      <section className="kpis" aria-label="Forecast numbers">
        <div className="kpi"><span>Expected without chasing</span><b>{money(f.withoutTotal)}</b></div>
        <div className="kpi good"><span>Expected with chasing</span><b>{money(f.chasedTotal)}</b></div>
        <div className="kpi good"><span>Extra cash</span><b>{money(f.uplift)}</b><small>paid about {f.daysPulledForward} days sooner</small></div>
        <div className="kpi bad"><span>Unlikely to land</span><b>{money(f.atRisk)}</b><small>after 8 weeks or never</small></div>
      </section>
      <section className="card">
        <div className="legend"><span className="sw without" /> Without chasing <span className="sw chased" /> With chasing</div>
        <ForecastChart data={f} />
        <label className="slider">
          <span>How much a reminder shortens a client's usual delay: <b>{pct}%</b></span>
          <input type="range" min={0} max={80} step={5} value={pct} onChange={(e) => dispatch({ type: 'settings', patch: { chaseEffect: Number(e.target.value) / 100 } })} aria-label="Reminder effect" />
        </label>
        <p className="muted">This is a model, not a promise. Each invoice is expected on the client's usual lateness (from their history), spread over a few days, and weighted by the chance they pay. The reminder effect is an assumption you control. Change it to match what you see in your own books.</p>
      </section>
    </div>
  )
}
