import type { Aging } from '../domain/aging.js'
import type { Forecast } from '../domain/forecast.js'
import { money, shortDate } from '../domain/time.js'

const BUCKET_COLOR = ['var(--green)', 'var(--amber)', 'var(--orange)', 'var(--red)', 'var(--wine)']

export function AgingChart({ data }: { data: Aging }) {
  const max = Math.max(1, ...data.buckets.map((b) => b.amount))
  return (
    <div className="aging" role="img" aria-label={`Receivables by age: ${data.buckets.map((b) => `${b.bucket} days ${money(b.amount)}`).join(', ')}`}>
      {data.buckets.map((b, i) => (
        <div key={b.bucket} className="arow">
          <span className="alabel">{b.bucket === 'current' ? 'Not due' : `${b.bucket} days`}</span>
          <span className="atrack"><span className="abar" style={{ width: `${(b.amount / max) * 100}%`, background: BUCKET_COLOR[i] }} /></span>
          <span className="aval"><b>{money(b.amount)}</b> <small>{b.count} inv.</small></span>
        </div>
      ))}
    </div>
  )
}

export function ForecastChart({ data }: { data: Forecast }) {
  const W = 640
  const H = 260
  const pad = { l: 46, r: 8, t: 12, b: 34 }
  const max = Math.max(1, ...data.weeks.flatMap((w) => [w.without, w.chased]))
  const top = Math.ceil(max / 25000) * 25000
  const bw = (W - pad.l - pad.r) / data.weeks.length
  const y = (v: number): number => pad.t + (H - pad.t - pad.b) * (1 - v / top)
  const ticks = [0, 0.5, 1].map((f) => f * top)
  return (
    <svg className="fchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Expected cash per week for ${data.weeks.length} weeks, with and without chasing`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="tick">{t >= 1000 ? `$${t / 1000}k` : '$0'}</text>
        </g>
      ))}
      {data.weeks.map((w, i) => {
        const x = pad.l + i * bw
        const barW = bw * 0.34
        return (
          <g key={w.start}>
            <rect x={x + bw * 0.12} y={y(w.without)} width={barW} height={Math.max(0, H - pad.b - y(w.without))} className="b-without" rx="3"><title>{`Week of ${shortDate(w.start)} without chasing: ${money(w.without)}`}</title></rect>
            <rect x={x + bw * 0.12 + barW + 3} y={y(w.chased)} width={barW} height={Math.max(0, H - pad.b - y(w.chased))} className="b-chased" rx="3"><title>{`Week of ${shortDate(w.start)} with chasing: ${money(w.chased)}`}</title></rect>
            <text x={x + bw / 2} y={H - 14} textAnchor="middle" className="tick">{shortDate(w.start)}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function ScoreBar({ score }: { score: number }) {
  const cls = score >= 75 ? 'good' : score >= 55 ? 'mid' : score >= 35 ? 'slow' : 'bad'
  return (
    <span className="score" title={`Reliability ${score} of 100`}>
      <span className="strack"><span className={`sbar ${cls}`} style={{ width: `${score}%` }} /></span>
      <b>{score}</b>
    </span>
  )
}
