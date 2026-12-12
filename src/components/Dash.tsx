// The pieces a dashboard is made of. Numbers are always written beside their marks,
// so nothing depends on colour alone. Stages run light to dark in one hue, in the
// order of the flow.
import Link from 'next/link'
import type { Slice } from '@/lib/domain/dashboards'

export function Stat ({ label, value, note, href }: { label: string, value: number | string, note?: string, href?: string }) {
  const body = <><span className="stat-label">{label}</span><b className="stat-value">{value}</b>{note && <span className="small muted">{note}</span>}</>
  return href ? <Link className="stat card" href={href}>{body}</Link> : <div className="stat card">{body}</div>
}
export const Stats = ({ children }: { children: React.ReactNode }) => <div className="stats">{children}</div>

/** One bar, divided by the stages of the flow, with its legend and counts. */
export function StageBar ({ title, slices }: { title: string, slices: Slice[] }) {
  const total = slices.reduce((a, s) => a + s.value, 0)
  return <section className="card stack" style={{ gap: 10 }}>
    <h3 style={{ margin: 0 }}>{title}</h3>
    {total === 0 ? <p className="small muted" style={{ margin: 0 }}>Nothing yet.</p> : <div className="stagebar" role="img" aria-label={slices.map(s => `${s.label}: ${s.value}`).join(', ')}>
      {slices.map((s, i) => s.value > 0 && <span key={s.label} className={`seq-${i}`} style={{ flexGrow: s.value }} title={`${s.label}: ${s.value}`} />)}</div>}
    <ul className="legend">{slices.map((s, i) => <li key={s.label}><span className={`swatch seq-${i}`} aria-hidden="true" />{s.label} <b>{s.value}</b></li>)}</ul>
  </section>
}

/** A ranked list: each label, a thin bar in one hue, and its number. */
export function BarList ({ title, slices, empty = 'Nothing yet.' }: { title: string, slices: Slice[], empty?: string }) {
  const max = Math.max(1, ...slices.map(s => s.value))
  return <section className="card stack" style={{ gap: 10 }}>
    <h3 style={{ margin: 0 }}>{title}</h3>
    {!slices.length ? <p className="small muted" style={{ margin: 0 }}>{empty}</p> : <ul className="barlist">{slices.map(s => <li key={s.label} title={`${s.label}: ${s.value}`}>
      <span className="barlist-label">{s.label}</span><span className="barlist-track"><span style={{ width: `${s.value / max * 100}%` }} /></span><b>{s.value}</b></li>)}</ul>}
  </section>
}
