import type { Tone } from '../domain/types.js'
import { TONE_LABEL } from '../domain/messages.js'
import { useDemo } from './demo.js'

const TONES: Tone[] = ['heads-up', 'friendly', 'firm', 'final']

export function Settings() {
  const { state, dispatch } = useDemo()
  const s = state.settings
  const num = (v: string): number => (v === '' || Number.isNaN(Number(v)) ? 0 : Math.max(0, Number(v)))
  return (
    <div className="stack">
      <header className="pagehead"><div><h2>Settings</h2><p className="muted">These change the drafts, the queue and the forecast straight away.</p></div></header>
      <section className="card form">
        <label className="field"><span>Company</span><input value={s.company} onChange={(e) => dispatch({ type: 'settings', patch: { company: e.target.value } })} /></label>
        <label className="field"><span>Messages are signed by</span><input value={s.sender} onChange={(e) => dispatch({ type: 'settings', patch: { sender: e.target.value } })} /></label>
        <label className="field"><span>Late fee mentioned in firm and final notices (% per month, 0 to leave out)</span><input type="number" min={0} step={0.5} value={s.lateFeePct} onChange={(e) => dispatch({ type: 'settings', patch: { lateFeePct: num(e.target.value) } })} /></label>
        <label className="field"><span>Flag for a phone call above ($)</span><input type="number" min={0} step={500} value={s.callAbove} onChange={(e) => dispatch({ type: 'settings', patch: { callAbove: num(e.target.value) } })} /></label>
        <label className="field"><span>Heads-up days before the due date (only for clients who pay late)</span><input type="number" min={0} max={14} value={s.headsUpDays} onChange={(e) => dispatch({ type: 'settings', patch: { headsUpDays: Math.min(14, num(e.target.value)) } })} /></label>
        <fieldset>
          <legend>Days to wait between reminders</legend>
          <div className="cad">
            {TONES.map((t) => (
              <label key={t} className="field"><span>{TONE_LABEL[t]}</span><input type="number" min={1} max={60} value={s.cadence[t]} onChange={(e) => dispatch({ type: 'settings', patch: { cadence: { ...s.cadence, [t]: Math.max(1, Math.min(60, num(e.target.value))) } } })} /></label>
            ))}
          </div>
        </fieldset>
        <div className="row"><button className="btn danger" onClick={() => dispatch({ type: 'reset' })}>Reset the demo</button></div>
      </section>
    </div>
  )
}
