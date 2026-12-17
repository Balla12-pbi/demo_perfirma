// The Documentation Centre's home, from the design: its eight areas around the source of truth, each line what
// two areas share. Choosing an area explains it, lists what it links to and opens it, where the demo has it.
import { useState, type ReactNode } from 'react'
import { DOC_TASKS, isLate, teamOf } from './DocTasks'

type A = 'fl' | 'so' | 'ct' | 'ra' | 'ai' | 'sy' | 'dp' | 'da'
export type MapArea = { name: string, group: string, color: string, tint: string, desc: string, items: string[], href: string | null, icon: string, pt?: [number, number], figure?: string }
// A link: the two areas, what they share, and optionally its hand-drawn curve and where its label sits.
export type MapLink = [string, string, string, string?, number?, number?]
const AREA: Record<A, MapArea> = {
  fl: { name: 'Flowcharts', group: 'Process', color: '#2F4A43', tint: '#E6DECE', href: '#flowcharts', desc: 'Flowcharts for each in-scope process, showing where risks arise and where controls, systems and service organisations come in.', items: ['Process flowcharts', 'Risk points', 'Control points', 'System touchpoints', 'Version history', 'Sign-off by owner'], icon: '<rect x="3" y="3" width="8" height="5" rx="1"/><rect x="13" y="16" width="8" height="5" rx="1"/><path d="M7 8v4.5h10V16"/>' },
  so: { name: 'Service Organisations', group: 'Process', color: '#8C6A1E', tint: '#F4ECD9', href: '#/it-dependencies/service-orgs', desc: 'The service organisations behind outsourced processes, the complementary user entity controls (CUECs) and any subservice organisations they rely on.', items: ['Service organisation inventory', 'CUECs', 'Subservice organisations'], icon: '<path d="M4 21V5l8-2v18"/><path d="M12 9l8 2v10"/><path d="M2 21h20"/>' },
  ct: { name: 'Controls', group: 'Controls', color: '#2F4A43', tint: '#DFE6D8', href: '#/controls', desc: 'The documented control set: what each control does, who performs it, how often, and the evidence it produces.', items: ['Risk & Control Matrix', 'Owners, preparers & reviewers', 'Control workflows', 'Version control'], icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>' },
  ra: { name: 'Risk Assessments', group: 'Controls', color: '#1F5F8B', tint: '#DCE7EF', href: '#risk-assessments', desc: 'Every risk assessment the controls rest on: scoping, fraud, IT, service organisations, AI and reports, and why each threshold in a control is set where it is.', items: ['Risk assessment inventory', 'Thresholds in controls', 'Review dates', 'Owners'], icon: '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1.3"/><path d="M4 20h16"/>' },
  ai: { name: 'AI in Controls', group: 'Controls', color: '#6E8A7E', tint: '#EEF1E8', href: '#ai', desc: 'Every AI agent or model used in control execution, and who owns it.', items: ['AI inventory', 'Owners'], icon: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>' },
  sy: { name: 'IT Systems', group: 'Technology', color: '#4D6A61', tint: '#EEF1E8', href: '#landscape', desc: 'The applications behind financial reporting, the interfaces between them and how they fit together.', items: ['IT systems inventory', 'Interfaces', 'IT systems flowchart'], icon: '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/>' },
  dp: { name: 'IT Dependencies', group: 'Technology', color: '#4D6A61', tint: '#E6DECE', href: '#erp', desc: 'What controls rely on in IT: reports (IPE), automated controls and BOTs.', items: ['Reports (IPE)', 'Automated controls', 'BOTs'], icon: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>' },
  da: { name: 'Data Architecture', group: 'Technology', color: '#A0563B', tint: '#F5E6DF', href: '#/data', desc: 'What financial data exists, where it comes from and what each data element means.', items: ['Data inventory', 'Data sources', 'Data dictionary'], icon: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>' }
}
const ORDER: A[] = ['fl', 'ct', 'ra', 'so', 'dp', 'sy', 'da', 'ai']
// Eight areas evenly round the ellipse, clockwise from Flowcharts at the top.
const PT = Object.fromEntries(ORDER.map((a, i) => { const t = (-90 + i * 45) * Math.PI / 180; return [a, [+(500 + 390 * Math.cos(t)).toFixed(1), +(215 + 150 * Math.sin(t)).toFixed(1)]] })) as Record<A, [number, number]>
// Each link: the two areas, what they share, the curve between them, and where its label sits.
const LINKS: MapLink[] = [
  ['fl', 'ct', 'controls placed on each process step'],
  ['fl', 'sy', 'systems behind each process step'],
  ['ct', 'dp', 'reports and automated controls each control relies on'],
  ['ct', 'ai', 'AI steps in control execution'],
  ['so', 'ct', 'CUECs mapped to controls'],
  ['sy', 'dp', 'reports each system produces'],
  ['da', 'sy', 'where each data set is stored'],
  ['dp', 'da', 'data behind each report'],
  ['ai', 'da', 'data the AI agents read'],
  ['sy', 'so', 'systems hosted by service organisations'],
  ['fl', 'so', 'process steps performed by service organisations'],
  ['sy', 'ai', 'systems the AI agents run on'],
  ['fl', 'dp', 'reports and automated controls used in each process'],
  ['fl', 'ai', 'AI used within each process'],
  ['ct', 'sy', 'systems each control relies on'],
  ['ct', 'da', 'data each control uses'],
  ['ra', 'ct', 'the risk assessments each control rests on, its threshold among them'], ['ra', 'fl', 'risk assessments on the decisions in each process'],
  ['ra', 'dp', 'how far each control relies on a report'], ['ra', 'so', 'gaps in each service organisation’s SOC report']]
const Ic = ({ d, s = 22 }: { d: string, s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
const DOC = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'
const open = (href: string | null, name: string) => { if (href) location.hash = href.slice(1); else dispatchEvent(new CustomEvent('demo-miss', { detail: `${name} isn’t part of the demo.` })) }

for (const a of ORDER) AREA[a].pt = PT[a]

export type MapConfig = {
  eyebrow: string, title: string, lead: string, headIcon: string, core: string, coreIcon: string, coreColor: string, coreRing: string,
  groups: string[], insideLabel: string, order: string[], areas: Record<string, MapArea>, links: MapLink[],
  /** Shown under the areas, beside the map. */ aside?: ReactNode
}

// Where each area sits: its own point if it has one, otherwise evenly round the ellipse, clockwise from the top.
const CX = 500, CY = 220
function layout (cfg: MapConfig) {
  const pt: Record<string, [number, number]> = {}
  cfg.order.forEach((id, i) => {
    const a = cfg.areas[id], t = (-90 + i * 360 / cfg.order.length) * Math.PI / 180
    pt[id] = a.pt ?? [+(CX + 390 * Math.cos(t)).toFixed(1), +(CY + 165 * Math.sin(t)).toFixed(1)]
  })
  // A link's curve bows away from the centre, so it goes round the core rather than through it.
  const links = cfg.links.map(l => {
    const [ax, ay] = pt[l[0]], [bx, by] = pt[l[1]]
    if (l[3]) return { from: l[0], to: l[1], how: l[2], d: l[3], px: l[4] ?? 50, py: l[5] ?? 50 }
    const mx = (ax + bx) / 2, my = (ay + by) / 2
    let dx = mx - CX, dy = my - CY, len = Math.hypot(dx, dy)
    if (len < 70) { dx = -(by - ay); dy = bx - ax; len = Math.hypot(dx, dy) }
    const push = Math.max(60, len * 0.35)
    const cx = mx + dx / len * push, cy = my + dy / len * push
    const qx = 0.25 * ax + 0.5 * cx + 0.25 * bx, qy = 0.25 * ay + 0.5 * cy + 0.25 * by
    return { from: l[0], to: l[1], how: l[2], d: `M${ax} ${ay} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx} ${by}`, px: qx / 10, py: qy / 4.4 }
  })
  return { pt, links }
}

// An icon for each highlight of an area, from what it names; a tick when nothing fits.
const HL: [RegExp, string][] = [
  [/matrix|inventory|dictionary|register/i, '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'],
  [/owner|people|user|who|preparer|reviewer|contact|team/i, '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8"/>'],
  [/time|date|due|period|deadline|schedule|review cycle|history|version/i, '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
  [/evidence|link|interface|connect/i, '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  [/chart|figure|dashboard|trend|kpi|number|effort|insight|stand/i, '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  [/ai\b|agent|model|assistant|bot/i, '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'],
  [/data|dictionary|source|master/i, '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>'],
  [/system|it\b|ipe|report|automated/i, '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'],
  [/flow|process|risk|point|workflow|step/i, '<rect x="3" y="3" width="8" height="5" rx="1"/><rect x="13" y="16" width="8" height="5" rx="1"/><path d="M7 8v4.5h10V16"/>'],
  [/sign|approv|confirm/i, '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 20h6"/>'],
  [/message|talk|consult|question|training|guide|communicat|email|notice/i, '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'],
  [/log|record|inventory|matrix|list|document|kept|setting/i, '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>']]
const hlIcon = (t: string) => HL.find(([r]) => r.test(t))?.[1] ?? '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.7 2.7L16 10"/>'

export function CentreMap ({ cfg }: { cfg: MapConfig }) {
  const { pt, links } = layout(cfg)
  const AR = cfg.areas
  const [sel, setSel] = useState<string | null>(null)
  const [hov, setHov] = useState<number | null>(null)
  const focus = hov !== null || !!sel
  const isOn = (i: number) => hov !== null ? hov === i : !!sel && (links[i].from === sel || links[i].to === sel)
  const linked = new Set<string>(); links.forEach((l, i) => { if (isOn(i)) { linked.add(l.from); linked.add(l.to) } })
  const cls = (i: number) => isOn(i) ? ' on' : focus ? ' dim' : ''
  const pick = (a: string) => { setHov(null); setSel(sel === a ? null : a) }
  const pills = hov === null ? [] : [links[hov]].map(l => ({ x: Math.min(91, Math.max(9, l.px)) + '%', y: l.py + '%', text: l.how, head: `${AR[l.from].name} ↔ ${AR[l.to].name}:` }))
  const ar = sel ? AR[sel] : null
  const conns = sel ? links.filter(l => l.from === sel || l.to === sel).map(l => ({ o: l.from === sel ? l.to : l.from, how: l.how, arrow: l.from === sel ? '→' : '←' })) : []
  return <div className="dc">
    <section className="dc-head">
      <div className="dc-title"><span style={{ background: cfg.coreColor, boxShadow: `0 0 0 8px ${cfg.coreRing}` }}><Ic s={30} d={cfg.headIcon} /></span>
        <div><small style={{ color: cfg.coreColor }}>{cfg.eyebrow}</small><h1>{cfg.title}</h1><p className="dc-lead">{cfg.lead}</p></div></div>
    </section>

    <section className={'dc-body' + (ar ? ' sel' : '')} aria-label={cfg.title + ' map'}>
      <div className="stage">
        <div className="mn-legend">{cfg.groups.map(g => <span key={g}>{g}</span>)}<span className="mn-hint">Hover a line · click an area</span></div>
        <div className="mn" onMouseLeave={() => setHov(null)}>
          <svg className="mn-svg" viewBox="0 0 1000 440" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {cfg.order.map(a => <line key={a} className={'mspk' + (focus ? (sel === a ? ' on' : ' dim') : '')} x1={CX} y1={CY} x2={pt[a][0]} y2={pt[a][1]} />)}
            {links.map((l, i) => <path key={'l' + i} className={'mlk' + cls(i)} d={l.d} />)}
            {links.map((l, i) => <path key={'p' + i} className={'mpl' + cls(i)} pathLength={100} d={l.d} style={{ animationDelay: `-${(i < 12 ? i * 0.3 : (i - 10) * 3).toFixed(1)}s` }} />)}
            {links.map((l, i) => <path key={'h' + i} className="mn-hit" d={l.d} onMouseEnter={() => setHov(i)} />)}
          </svg>
          <button type="button" className="mcore" style={{ background: cfg.coreColor, boxShadow: `0 0 0 9px ${cfg.coreRing}, 0 0 0 18px ${cfg.coreRing}66` }} onClick={() => { setSel(null); setHov(null) }}><Ic s={20} d={cfg.coreIcon} /><span>{cfg.core}</span></button>
          {cfg.order.map(a => { const x = AR[a]
            return <button key={a} type="button" className={'mnode' + (sel === a ? ' on' : focus ? (linked.has(a) ? ' lk' : ' dim') : '')} onClick={() => pick(a)}
              style={{ left: pt[a][0] / 10 + '%', top: pt[a][1] / 4.4 + '%', ['--ac' as any]: x.color, ['--tint' as any]: x.tint }}>
              <span className="mn-orb"><Ic d={x.icon} /></span><span className="mn-name">{x.name}</span><span className="mn-grp">{x.group}</span></button> })}
          {pills.map((p, i) => <span key={i} className="mn-pill" style={{ left: p.x, top: p.y }}><b>{p.head}</b> {p.text}</span>)}
        </div>
          {ar && <div className="two dc-sel" aria-live="polite">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 44, height: 5, borderRadius: 4, background: ar.color }} /><span className="lbl mono">{ar.group}</span></div>
              <h2 className="h2">{ar.name}</h2>
              <p className="ptxt">{ar.desc}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="cta" style={{ background: ar.color }} onClick={() => open(ar.href, ar.name)}>Open {ar.name} →</button>
                <button type="button" className="ghost" onClick={() => setSel(null)}>Close</button>
              </div>
            </div>
            <div>
              <h3 className="lbl mono">Highlights</h3>
              <div className="hl" style={{ ['--g' as any]: ar.color }}>{ar.items.map(m => <span key={m} className="hli"><span className="hlc"><Ic d={hlIcon(m)} /></span>{m}</span>)}</div>
              {conns.length > 0 && <h3 className="lbl mono">Connects to</h3>}
              <div className="fl2">{conns.map(c => <button key={c.o + c.how} type="button" className="flowrow" onClick={() => pick(c.o)}>
                <span className="arr" style={{ color: AR[c.o].color }}>{c.arrow}</span><span><strong style={{ fontWeight: 600 }}>{AR[c.o].name}</strong> <span className="w">{c.how}</span></span></button>)}</div>
            </div>
          </div>}
      </div>

      <aside className="panel">
        <>
          <span className="lbl">Areas</span>
          {cfg.order.map(a => <button key={a} type="button" className={'mbtn' + (sel === a ? ' on' : '')} aria-pressed={sel === a} onClick={() => pick(a)}>
            <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span className="dot" style={{ background: AR[a].color, width: 14, height: 14 }} />
              <span><strong style={{ fontWeight: 600 }}>{AR[a].name}</strong><span style={{ display: 'block', fontSize: 12, color: '#57544B', marginTop: 2 }}>{AR[a].group}{AR[a].figure ? ` · ${AR[a].figure}` : ''}</span></span></span>
            <span aria-hidden="true" style={{ color: '#847F72' }}>→</span></button>)}
        </>
        {cfg.aside}
      </aside>
    </section>
  </div>
}

export const DocumentationHome = () => <CentreMap cfg={{
  eyebrow: 'SOURCE OF TRUTH', title: 'Documentation Centre', headIcon: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
  lead: 'Connected areas describe how processes run, which controls cover them and the technology and data behind them.',
  core: 'Source of truth', coreIcon: DOC, coreColor: '#4D6A61', coreRing: '#DFE6D8',
  groups: ['Process', 'Controls', 'Technology'], insideLabel: 'What is documented here', order: ORDER, areas: AREA, links: LINKS, aside: <TasksCard /> }} />

// The Documentation Centre's tasks, beside its map: how many are open and overdue, for each team, and the way in.
function TasksCard () {
  const open = DOC_TASKS.filter(t => t.status !== 'Done'); const late = open.filter(isLate)
  const teams = (['IT', 'Control owner', 'Compliance'] as const).map(t => [t, open.filter(x => teamOf(x) === t).length] as const)
  return <a href="#doc-tasks" className="dc-tasks" aria-label={`Tasks: ${open.length} open, ${late.length} overdue. Open the board`}>
    <span className="lbl">Tasks</span>
    <span className="dc-tn"><b>{open.length}</b> open{late.length > 0 && <span className="dc-late"> · {late.length} overdue</span>}</span>
    <span className="dc-tt">{teams.map(([t, n]) => <span key={t}><b>{n}</b> {t}</span>)}</span>
    <span className="dc-go">Open the board →</span></a>
}
