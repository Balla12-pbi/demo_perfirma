'use client'
// The interfaces library: a map of which systems pass data to which, the interfaces at a glance,
// filters, and each interface with how it runs, the controls that rely on it, the flowcharts that
// show it and what it still needs. Click a system on the map to see only its interfaces.
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ISSUE_LABEL, NATURE_LABEL, ifMatches, interfaceMap, type IfFilters, type IfIssue, type IfRow } from '@/lib/domain/interfaceLibrary'

const MAX = 16

function IfMap ({ rows, on, pick }: { rows: IfRow[], on?: string, pick: (s?: string) => void }) {
  const m = useMemo(() => interfaceMap(rows), [rows])
  const nodes = m.nodes.slice(0, MAX); const W = 760, H = 420, cx = W / 2, cy = H / 2, rx = 300, ry = 160
  const at = new Map(nodes.map((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, nodes.length); return [n.name, { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }] }))
  if (!nodes.length) return <p className="muted small">No interface says which systems it joins yet.</p>
  return <svg viewBox={`0 0 ${W} ${H}`} className="il-map" role="img" aria-label="Which systems pass data to which">
    <defs><marker id="il-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--steel-2)" /></marker></defs>
    {m.links.map(l => { const a = at.get(l.from); const b = at.get(l.to); if (!a || !b) return null
      const lit = !on || on === l.from || on === l.to
      const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.12, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.12
      // Stop short of the target's circle so the arrowhead shows.
      const dx = b.x - mx, dy = b.y - my, d = Math.hypot(dx, dy) || 1, ex = b.x - dx / d * 26, ey = b.y - dy / d * 26
      return <g key={l.from + l.to} opacity={lit ? 1 : 0.15}><path d={`M${a.x} ${a.y}Q${mx} ${my} ${ex} ${ey}`} fill="none" stroke="var(--steel-2)" strokeWidth={1.2 + Math.min(4, l.ids.length) * 0.6} markerEnd="url(#il-ar)" />
        {l.ids.length > 1 && <text x={mx} y={my} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--steel-ink)" stroke="#fff" strokeWidth="4" paintOrder="stroke">{l.ids.length}</text>}</g> })}
    {nodes.map(n => { const p = at.get(n.name)!; const sel = on === n.name
      return <g key={n.name} className="il-node" role="button" tabIndex={0} aria-pressed={sel} aria-label={`${n.name}: ${n.n} interface end${n.n === 1 ? '' : 's'}. Show only its interfaces`}
        onClick={() => pick(sel ? undefined : n.name)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(sel ? undefined : n.name) } }} opacity={on && !sel && !m.links.some(l => (l.from === on && l.to === n.name) || (l.to === on && l.from === n.name)) ? 0.35 : 1}>
        <circle cx={p.x} cy={p.y} r={22} fill={n.outside ? '#fff' : sel ? 'var(--steel)' : 'var(--steel-bg)'} stroke={n.outside ? 'var(--ink-3)' : 'var(--steel)'} strokeWidth={sel ? 3 : 1.6} strokeDasharray={n.outside ? '4 3' : undefined} />
        <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={sel ? '#fff' : 'var(--steel-ink)'}>{n.n}</text>
        <text x={p.x} y={p.y + (p.y < cy ? -30 : 40)} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">{n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name}</text></g> })}
  </svg>
}

export function InterfaceLibrary ({ orgId, rows }: { orgId: string, rows: IfRow[] }) {
  const [f, setF] = useState<IfFilters>({})
  const list = useMemo(() => rows.filter(r => ifMatches(r, f)), [rows, f])
  const set = (p: Partial<IfFilters>) => setF(x => { const n = { ...x, ...p }; for (const key of Object.keys(n) as (keyof IfFilters)[]) if (!n[key]) delete n[key]; return n })
  const systems = useMemo(() => [...new Set(rows.flatMap(r => [r.from?.name, r.to?.name]).filter(Boolean) as string[])].sort(), [rows])
  const auto = list.filter(r => (r.nature ?? '').startsWith('automated')).length
  const linked = list.filter(r => r.controls.length).length
  const attention = list.filter(r => r.issues.some(i => i !== 'not_approved')).length
  const issues = (Object.keys(ISSUE_LABEL) as IfIssue[]).map(i => [i, rows.filter(r => r.issues.includes(i)).length] as const).filter(([, n]) => n)
  const at = (p: string) => `/app/${orgId}${p}`

  return <div className="fi il">
    <section className="fi-hero">
      <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg></span>
        <div><div className="fi-eye"><Link href={at('/it-dependencies')}>IT dependencies</Link> · Interfaces</div><h1>Interfaces library</h1>
          <p className="small" style={{ margin: '4px 0 0', color: 'var(--ink-2)' }}>How data moves between your systems and outside parties, and the controls that rely on it.</p></div></div>
    </section>

    <section className="fi-card" aria-label="Interfaces at a glance">
      <span className="fi-lbl">At a glance · follows your filters</span>
      <div className="fi-stats">{([['Interfaces', list.length, ''], ['Automated', auto, ''], ['Relied on by a control', linked, ''], ['Need attention', attention, attention ? 'due' : '']] as const).map(([l, n, t]) =>
        <div key={l}><span className={'fi-orb ' + t}>{n}</span><span>{l}</span></div>)}</div>
    </section>

    <div className="il-grid">
      <section className="fi-card" aria-label="Map of interfaces">
        <div className="fi-row"><span className="fi-lbl">Which systems pass data to which</span>{f.system && <button type="button" className="btn sm" onClick={() => set({ system: undefined })}>Show every system</button>}</div>
        <IfMap rows={rows} on={f.system} pick={s => set({ system: s })} />
        <p className="small muted" style={{ margin: 0 }}>Each circle is a system, with how many interfaces it is part of; dashed circles are outside the inventory, such as a bank. Click one to see only its interfaces.{systems.length > MAX ? ` The ${MAX} busiest are drawn; filter for the rest.` : ''}</p>
      </section>
      <section className="fi-card" aria-label="What needs attention">
        <span className="fi-lbl">What needs attention</span>
        {issues.length ? <ul className="il-issues">{issues.map(([i, n]) => <li key={i}><button type="button" className={f.issue === i ? 'on' : ''} aria-pressed={f.issue === i} onClick={() => set({ issue: f.issue === i ? undefined : i })}><span>{ISSUE_LABEL[i]}</span><b>{n}</b></button></li>)}</ul>
          : <p className="small muted">Nothing: every interface is complete, owned and relied on by a control.</p>}
      </section>
    </div>

    <section className="fi-card" aria-label="Filters">
      <div className="fi-row"><span className="fi-lbl">Filter</span><button type="button" className="btn sm" onClick={() => setF({})}>Clear all filters</button></div>
      <div className="fi-filters">
        <label className="fi-fl">Search<input type="search" value={f.text ?? ''} onChange={e => set({ text: e.target.value })} placeholder="Name, ID, system, control" /></label>
        <label className="fi-fl">System<select className={f.system ? 'on' : ''} value={f.system ?? ''} onChange={e => set({ system: e.target.value })}><option value="">All</option>{systems.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="fi-fl">How it runs<select className={f.nature ? 'on' : ''} value={f.nature ?? ''} onChange={e => set({ nature: e.target.value })}><option value="">All</option>{Object.entries(NATURE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="fi-fl">Needs<select className={f.issue ? 'on' : ''} value={f.issue ?? ''} onChange={e => set({ issue: e.target.value as IfFilters['issue'] })}><option value="">All</option><option value="any">Anything</option>{(Object.keys(ISSUE_LABEL) as IfIssue[]).map(i => <option key={i} value={i}>{ISSUE_LABEL[i]}</option>)}</select></label>
      </div>
    </section>

    <section className="fi-card" aria-label="Interfaces">
      <div className="fi-row"><span className="fi-lbl">Interfaces</span><span className="small muted">{list.length} of {rows.length} shown</span></div>
      <div className="table-wrap"><table className="fi-table"><thead><tr><th>Interface</th><th>From → to</th><th>How it runs</th><th>Controls</th><th>Flowcharts</th><th>IT owner</th><th>Needs</th><th><span className="sr-only">Open</span></th></tr></thead>
        <tbody>{list.map(r => <tr key={r.id}>
          <td><span className="fi-ref">{r.ref}</span><br /><b>{r.name}</b></td>
          <td className="il-ends">{r.from ? <span className={r.from.outside ? 'out' : ''}>{r.from.name}</span> : <i>?</i>} → {r.to ? <span className={r.to.outside ? 'out' : ''}>{r.to.name}</span> : <i>?</i>}{r.middleware && <small>via {r.middleware}</small>}</td>
          <td>{r.nature ? NATURE_LABEL[r.nature] ?? r.nature : '—'}{r.frequency && <small className="il-sub">{r.frequency}</small>}</td>
          <td>{r.controls.length ? r.controls.map(c => <Link key={c.id} className="il-chip" href={at(`/control/${c.id}`)}>{c.ref}{c.key ? ' · key' : ''}</Link>) : '—'}</td>
          <td>{r.flowcharts.length ? r.flowcharts.map(x => <Link key={x.id} className="il-chip" href={at(`/chart/${x.id}`)} title={x.title}>{x.ref}</Link>) : '—'}</td>
          <td>{r.itOwner ?? '—'}</td>
          <td>{r.issues.length ? <span className="fi-st due" title={r.issues.map(i => ISSUE_LABEL[i]).join('\n')}>{r.issues.length === 1 ? ISSUE_LABEL[r.issues[0]] : `${r.issues.length} things`}</span> : <span className="fi-st ok">Complete</span>}</td>
          <td><Link className="fi-open" href={at(`/it-systems/interfaces/${r.id}`)}>Open ↗</Link></td></tr>)}
          {!list.length && <tr><td colSpan={8} className="muted">{rows.length ? 'No interface matches these filters.' : 'No interfaces yet. Add one below, or they arrive from the RCM and from control owners.'}</td></tr>}</tbody></table></div>
    </section>
  </div>
}
