// Small charts for the analytics hub, in plain SVG and HTML. Every number is written
// beside its mark or in the hover title, so nothing depends on colour alone.
import { Fragment } from 'react'

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB')

/** One row per group, one dot per item on a shared scale, with an optional marker (the standard). */
export function DotStrip ({ rows, max, unit, markerLabel }: { rows: { label: string, dots: { v: number, title: string }[], marker?: number }[], max: number, unit: string, markerLabel: string }) {
  const W = 100; const x = (v: number) => `${(v / max) * W}%`
  return <div className="ac-dots">
    {rows.map(r => <div key={r.label} className="ac-dotrow"><span className="ac-lab">{r.label}</span>
      <span className="ac-track">{r.marker != null && <i className="ac-marker" style={{ left: x(r.marker) }} title={`${markerLabel}: ${r.marker} ${unit}`} />}
        {r.dots.map((d, i) => <b key={i} className="ac-dot" style={{ left: x(d.v) }} title={d.title} />)}</span></div>)}
    <div className="ac-dotrow ac-axis"><span className="ac-lab" /><span className="ac-track">{[0, max / 2, max].map(v => <em key={v} style={{ left: x(v) }}>{fmt(v)}</em>)}</span></div>
    <ul className="ac-legend"><li><b className="ac-dot ac-static" />One control</li><li><i className="ac-marker ac-static" />{markerLabel}</li></ul>
  </div>
}

/** Grouped horizontal bars: for each row, one bar per series. */
export function GroupBars ({ rows, series, unit }: { rows: { label: string, values: number[] }[], series: { name: string, cls: string }[], unit: string }) {
  const max = Math.max(1, ...rows.flatMap(r => r.values))
  return <div className="ac-gbars">
    {rows.map(r => <div key={r.label} className="ac-grow"><span className="ac-lab">{r.label}</span>
      <span className="ac-gset">{r.values.map((v, i) => <span key={i} className="ac-gbar"><i className={series[i].cls} style={{ width: `${(v / max) * 100}%` }} title={`${r.label} · ${series[i].name}: ${fmt(v)} ${unit}`} /><em>{fmt(v)}</em></span>)}</span></div>)}
    <ul className="ac-legend">{series.map(s => <li key={s.name}><i className={'ac-sw ' + s.cls} />{s.name}</li>)}</ul>
  </div>
}

/** A ring split into parts, with the parts listed beside it. */
export function Donut ({ parts, centre, sub }: { parts: { label: string, n: number, cls: string }[], centre: string, sub: string }) {
  const total = parts.reduce((a, p) => a + p.n, 0) || 1; const R = 40; const L = 2 * Math.PI * R; let at = 0
  return <div className="ac-donut">
    <svg viewBox="0 0 100 100" role="img" aria-label={parts.map(p => `${p.label}: ${p.n}`).join(', ')}>
      <circle cx="50" cy="50" r={R} className="ac-ring" />
      {parts.map(p => { const len = (p.n / total) * L; const el = <circle key={p.label} cx="50" cy="50" r={R} className={'ac-seg ' + p.cls} strokeDasharray={`${Math.max(0, len - 1.5)} ${L}`} strokeDashoffset={-at} transform="rotate(-90 50 50)"><title>{`${p.label}: ${p.n}`}</title></circle>; at += len; return el })}
      <text x="50" y="49" className="ac-dc">{centre}</text><text x="50" y="61" className="ac-ds">{sub}</text>
    </svg>
    <ul className="ac-legend ac-col">{parts.map(p => <li key={p.label}><i className={'ac-sw ' + p.cls} />{p.label} <b>{p.n}</b></li>)}</ul>
  </div>
}

/** One bar per row against a limit drawn as a dashed line; bars over it in the alert colour. */
export function LimitBars ({ rows, limit, unit }: { rows: { label: string, v: number, note: string }[], limit: number, unit: string }) {
  const max = Math.max(limit + 2, ...rows.map(r => r.v))
  return <div className="ac-lbars">
    {rows.map(r => <div key={r.label} className="ac-grow"><span className="ac-lab">{r.label}</span>
      <span className="ac-lset"><i className={r.v > limit ? 'ac-over' : 'ac-in'} style={{ width: `${(r.v / max) * 100}%` }} title={`${r.label}: ${r.v} ${unit} (${r.note})`} /><em>{r.v} <small>{r.note}</small></em>
        <b className="ac-limit" style={{ left: `${(limit / max) * 100}%` }} /></span></div>)}
    <ul className="ac-legend"><li><i className="ac-sw ac-in" />Within the limit</li><li><i className="ac-sw ac-over" />Over the limit</li><li><i className="ac-limitkey" />Limit of {limit}</li></ul>
  </div>
}

/** People × months, shaded by count, with an outline over the limit. */
export function Heat ({ rows, months, limit }: { rows: { label: string, months: number[] }[], months: string[], limit: number }) {
  const step = (n: number) => n === 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 10 ? 3 : 4
  return <div className="ov-hmwrap"><table className="ov-hm ac-heat">
    <thead><tr><th />{months.map(m => <th key={m} className="c">{m}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.label}><th>{r.label}</th>{r.months.map((v, i) => <td key={i} className={`ov-h${step(v)}${v > limit ? ' over' : ''}`} title={`${r.label} · ${months[i]}: ${v}${v > limit ? `, over the limit of ${limit}` : ''}`}>{v}</td>)}</tr>)}</tbody>
  </table></div>
}

/** Judgement against owner skills: one dot per control, the high-judgement, low-skill corner shaded. */
export function Scatter ({ points }: { points: { x: number, y: number, label: string, flag: boolean }[] }) {
  const X = (v: number) => 40 + (v / 5) * 340; const Y = (v: number) => 230 - ((v - 1) / 4) * 200
  const seen = new Map<string, number>()
  return <div className="ac-scatter"><svg viewBox="0 0 400 270" role="img" aria-label="Judgement against owner skills">
    <rect x={X(0)} y={Y(5)} width={X(2.5) - X(0)} height={Y(3.5) - Y(5)} className="ac-zone" />
    <text x={X(0) + 6} y={Y(5) + 14} className="ac-zt">High judgement, low skills</text>
    {[0, 1, 2, 3, 4, 5].map(v => <Fragment key={'x' + v}><line x1={X(v)} x2={X(v)} y1={Y(1)} y2={Y(5)} className="ac-grid" /><text x={X(v)} y={Y(1) + 16} className="ac-tick">{v}</text></Fragment>)}
    {[1, 2, 3, 4, 5].map(v => <Fragment key={'y' + v}><line x1={X(0)} x2={X(5)} y1={Y(v)} y2={Y(v)} className="ac-grid" /><text x={X(0) - 8} y={Y(v) + 4} className="ac-tick ac-r">{v}</text></Fragment>)}
    <text x={X(2.5)} y={266} className="ac-axl">Owner skills score (0–5)</text><text x={12} y={Y(3)} className="ac-axl" transform={`rotate(-90 12 ${Y(3)})`}>Judgement (1–5)</text>
    {points.map(p => { const k = `${p.x}|${p.y}`; const n = seen.get(k) ?? 0; seen.set(k, n + 1)
      return <circle key={p.label} cx={X(p.x) + n * 9} cy={Y(p.y)} r="6" className={p.flag ? 'ac-pflag' : 'ac-pok'}><title>{`${p.label}: judgement ${p.y}, skills ${p.x}${p.flag ? ' · flagged' : ''}`}</title></circle> })}
  </svg>
    <ul className="ac-legend"><li><i className="ac-sw ac-pok" />Skills match</li><li><i className="ac-sw ac-pflag" />Flagged: judgement 4+ and skills 2 or less</li></ul></div>
}

/** Which fields each report carries: a filled cell where it does. */
export function FieldMatrix ({ fields, reports }: { fields: string[], reports: { id: string, name: string, fields: number[], uses: number }[] }) {
  return <div className="ov-hmwrap"><table className="ac-matrix">
    <thead><tr><th>Report</th>{fields.map(f => <th key={f} className="ac-vert"><span>{f}</span></th>)}<th className="num">Uses</th></tr></thead>
    <tbody>{reports.map(r => <tr key={r.id}><th><b>{r.id}</b> {r.name}</th>{fields.map((f, i) => <td key={f} className={r.fields.includes(i) ? 'on' : ''} title={`${r.id} ${r.fields.includes(i) ? 'has' : 'does not have'} ${f}`}>{r.fields.includes(i) ? '■' : ''}</td>)}<td className="num">{r.uses}</td></tr>)}</tbody>
  </table></div>
}
