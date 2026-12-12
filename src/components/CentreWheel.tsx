'use client'
// A centre's home as a wheel: its areas around the centre's core (filter by group; hover to see how an
// area connects; click to see what is in it), beside the list of areas or the one selected, with the way
// in. Used by the Documentation Centre and the Governance Centre.
import Link from 'next/link'
import { useState } from 'react'

export type WheelArea = { id: string, name: string, group: string, about: string, inside: string[], icon: string, path?: string, figure?: string, soon?: string }
export type WheelLink = { from: string, to: string, how: string }
export type WheelConfig = {
  eyebrow: string, title: string, lead: string, icon: string, core: string, coreIcon: string,
  groups: [string, string][], areas: WheelArea[], connections: WheelLink[],
  /** "What is documented here", "What you do here". */
  insideLabel: string, extra?: React.ReactNode,
  /** The centre's own colour: the Documentation Centre is slate, the Governance Centre the brand teal. */
  tone?: 'gov' | 'exe' | 'an'
}

const W = 780, H = 470, CX = 390, CY = 218, RX = 276, RY = 166, NR = 28
const Svg = ({ d, s, cls, stroke = 'currentColor' }: { d: string, s: number, cls?: string, stroke?: string }) =>
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cls} dangerouslySetInnerHTML={{ __html: d }} />

export function CentreWheel ({ orgId, cfg }: { orgId: string, cfg: WheelConfig }) {
  const { areas, connections } = cfg
  const [group, setGroup] = useState<string | null>(null)
  const [hot, setHot] = useState<string | null>(null); const [sel, setSel] = useState<string | null>(null)
  const at = (p: string) => `/app/${orgId}${p}`
  const area = (id: string) => areas.find(a => a.id === id)!
  const groupName = (g: string) => cfg.groups.find(([k]) => k === g)?.[1] ?? g
  const linksOf = (id: string) => connections.filter(c => c.from === id || c.to === id).map(c => ({ other: c.from === id ? c.to : c.from, out: c.from === id, how: c.how }))
  const pos = new Map(areas.map((a, i) => { const t = -Math.PI / 2 + i * 2 * Math.PI / areas.length; return [a.id, [CX + RX * Math.cos(t), CY + RY * Math.sin(t)] as [number, number]] }))
  const shown = (id: string) => !group || area(id).group === group
  const pick = (id: string) => setSel(s => s === id ? null : id)
  const focus = hot ?? sel
  const near = (id: string) => !focus || id === focus || connections.some(c => (c.from === focus && c.to === id) || (c.to === focus && c.from === id))
  const hover = (id: string | null) => () => setHot(id)
  const keyPick = (id: string) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id) } }

  return <div className={'dc' + (cfg.tone ? ' dc-' + cfg.tone : '')}>
    <header className="dc-head">
      <span className="dc-ic"><Svg d={cfg.icon} s={30} /></span>
      <div><div className="dc-eye">{cfg.eyebrow}</div><h1>{cfg.title}</h1><p className="dc-lead">{cfg.lead}</p></div>
      {cfg.extra}
    </header>

    <div className="dc-grid">
      <section className="dc-card dc-wheel" aria-label={`The areas of the ${cfg.title}`}>
        <div className="dc-bar">
          <div className="dc-filters" role="group" aria-label="Show areas of one kind">{cfg.groups.map(([g, l]) =>
            <button key={g} type="button" className={group === g ? 'on' : ''} aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>{l}</button>)}</div>
          <span className="dc-hint">Hover an area to see how it connects · click to see what is in it</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`The ${areas.length} areas around ${cfg.core.toLowerCase()}`}>
          {connections.map((c, i) => { const [x1, y1] = pos.get(c.from)!; const [x2, y2] = pos.get(c.to)!
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const qx = mx + (mx - CX) * 0.28, qy = my + (my - CY) * 0.28
            const on = focus ? (c.from === focus || c.to === focus) : true; const vis = shown(c.from) && shown(c.to)
            return <path key={i} d={`M${x1} ${y1} Q ${qx} ${qy} ${x2} ${y2}`} className={'dc-ln' + (focus && on ? ' hot' : '') + (!on || !vis ? ' dim' : '')} /> })}
          {areas.map(a => { const [x, y] = pos.get(a.id)!; return <line key={a.id} x1={CX} y1={CY} x2={x} y2={y} className={'dc-spoke' + (shown(a.id) ? '' : ' dim')} /> })}
          <circle cx={CX} cy={CY} r={84} className="dc-core-halo" />
          <circle cx={CX} cy={CY} r={70} className="dc-core" />
          <svg x={CX - 12} y={CY - 34} width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: cfg.coreIcon }} />
          <text x={CX} y={CY + 12} className="dc-core-t">{cfg.core}</text>
          {areas.map(a => { const [x, y] = pos.get(a.id)!; const dim = !shown(a.id) || !near(a.id)
            return <g key={a.id} className={'dc-node a-' + a.id + (dim ? ' dim' : '') + (hot === a.id || sel === a.id ? ' on' : '') + (a.path ? '' : ' soon')} role="button" aria-pressed={sel === a.id} tabIndex={0}
              aria-label={`${a.name}, ${groupName(a.group)}${a.soon ? '. ' + a.soon : ''}`} onClick={() => pick(a.id)} onKeyDown={keyPick(a.id)}
              onMouseEnter={hover(a.id)} onMouseLeave={hover(null)} onFocus={hover(a.id)} onBlur={hover(null)}>
              <circle cx={x} cy={y} r={NR + 8} className="dc-halo" />
              <circle cx={x} cy={y} r={NR} className="dc-dot" />
              <svg x={x - 12} y={y - 12} width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="dc-nico" dangerouslySetInnerHTML={{ __html: a.icon }} />
              <text x={x} y={y + NR + 22} className="dc-nt">{a.name}</text>
              <text x={x} y={y + NR + 39} className="dc-ng">{groupName(a.group).toUpperCase()}</text>
            </g> })}
        </svg>
        <div className="dc-about" aria-live="polite">{hot && hot !== sel ? <>
          <b>{area(hot).name}</b> <span className="muted">{area(hot).about}</span>
          <ul>{linksOf(hot).map((c, i) => <li key={i}><span className={'dc-sw a-' + c.other} />{c.out ? '→' : '←'} <b>{area(c.other).name}</b>: {c.how}</li>)}</ul></>
          : <span className="muted">Every area connects to at least one other. Hover an area to see how, or click it to see what is in it.</span>}</div>
      </section>

      {sel ? (() => { const a = area(sel)
        return <aside className={'dc-card dc-areas dc-one a-' + a.id} aria-label={a.name} aria-live="polite">
          <div className="dc-one-top"><span className="dc-one-bar" /><span className="dc-lbl">{groupName(a.group)}</span><button type="button" className="btn sm" onClick={() => setSel(null)}>All areas</button></div>
          <h2>{a.name}</h2>
          <p>{a.about}</p>
          {a.figure && <p className="small muted" style={{ margin: 0 }}>{a.figure}</p>}
          <div className="dc-lbl">{cfg.insideLabel}</div>
          <div className="dc-items">{a.inside.map(x => <span key={x}>{x}</span>)}</div>
          <div className="dc-lbl">Linked areas</div>
          <div className="dc-links">{linksOf(a.id).map((c, i) => <button type="button" key={i} className="dc-area" onClick={() => setSel(c.other)}>
            <span className={'dc-sw a-' + c.other} /><span className="dc-at"><b>{c.out ? '→' : '←'} {area(c.other).name}</b><small>{c.how}</small></span><span aria-hidden="true" className="dc-arrow">→</span></button>)}</div>
          {a.path ? <Link className="dc-open" href={at(a.path)}>Open {a.name} →</Link> : a.soon && <p className="small muted dc-soon" style={{ margin: 0 }}>{a.soon}</p>}
        </aside> })()
        : <aside className="dc-card dc-areas" aria-label="Areas" aria-live="polite">
        <div className="dc-lbl">Areas</div>
        {areas.map(a => <button type="button" key={a.id} className={'dc-area' + (a.path ? '' : ' off') + (shown(a.id) ? '' : ' dim')} onClick={() => setSel(a.id)} onMouseEnter={hover(a.id)} onMouseLeave={hover(null)}>
          <span className={'dc-sw a-' + a.id} /><span className="dc-at"><b>{a.name}</b><small>{groupName(a.group)}{a.figure ? ` · ${a.figure}` : ''}</small>{a.soon && <small className="dc-soon">{a.soon}</small>}</span><span aria-hidden="true" className="dc-arrow">→</span></button>)}
      </aside>}
    </div>
  </div>
}
