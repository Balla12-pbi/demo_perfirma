'use client'
// One flowchart: drawn in swimlanes, each team's sign-off, what it adds to
// the inventories, and sending it for approval.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/lib/ui/api'
import { collapse, filterByLanes, fromModel, layout, toModel, type EditModel } from '@/lib/domain/flowchart'
import { LABEL, type Action } from '@/lib/domain/workflow'
import type { FlowGraph, FlowNode } from '@/lib/domain/types'
import { FlowStepPopup, recordOf, type FlowCtx } from './FlowStepPopup'
import { FlowchartEditor } from './FlowchartEditor'
import { FlowReview } from './FlowReview'
import type { ExLane } from '@/lib/domain/exampleFlow'

/** A flowchart shown as an example: nothing is read or saved, and the teams' sign-off is tried here. */
export type FlowDemo = { chart: any, ctx: FlowCtx, lanes: ExLane[], signer: Record<string, string>, talk: { by: string, team: string, at: string, text: string, done?: string }[] }

const W = 184, H = 60, LANE_H = 206, HEAD = 150, PAD = 30, GAP = 80, TOP = 64, R = 26
// Systems, interfaces, AI and service organisations sit above a step; controls, risks and reports below it.
const UP = ['system', 'interface', 'vendor']
// The kinds a node can link to, with the icon drawn on it and where its record lives.
const LINKED: Record<string, { icon: string, label: string, list: string, path: (id: string) => string }> = {
  control: { icon: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>', label: 'Control', list: 'controls', path: id => `/control/${id}` },
  risk: { icon: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/>', label: 'Risk', list: 'risk-assessments', path: () => '/scope_risk/risk-assessments' },
  ai: { icon: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9.5 13v1M14.5 13v1M9.5 17h5M2 13v3M22 13v3"/><circle cx="12" cy="3" r="1"/>', label: 'AI agent', list: 'ai-uses', path: id => `/ai-in-controls/${id}` },
  report: { icon: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 17v-3M12 17v-6M16 17v-4"/>', label: 'Report', list: 'reports', path: id => `/it-dependencies/reports/${id}` },
  system: { icon: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>', label: 'IT system', list: 'systems', path: id => `/it-dependencies/systems/${id}` },
  interface: { icon: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', label: 'Interface', list: 'interfaces', path: id => `/it-systems/interfaces/${id}` },
  vendor: { icon: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>', label: 'Service org', list: 'service-orgs', path: id => `/it-dependencies/service-orgs/${id}` },
  assessment: { icon: '<path d="M5 16a7 7 0 0 1 14 0"/><path d="M12 16l3.5-4.5"/><path d="M5 19h14"/>', label: 'Risk assessment', list: 'risk-assessments', path: () => '/scope_risk/risk-assessments' }
}
const TONE: Record<string, string> = { risk: 'var(--bad)', control: 'var(--brand)', system: 'var(--steel-2)', report: 'var(--steel-2)', interface: 'var(--steel-2)', ai: 'var(--ochre)', vendor: 'var(--slate)', decision: 'var(--brand-2)', assessment: '#1f5f8b' }
const KIND: Record<string, string> = { risk: 'Risk', control: 'Control', system: 'IT system', report: 'Report (IPE)', interface: 'Interface', ai: 'AI', vendor: 'Service org', assessment: 'Risk assessment' }
const KIND_LABEL: Record<string, string> = { start: 'Start', end: 'End', step: 'Step', decision: 'Decision', ...KIND }
const cut = (t: string, n: number) => t.length > n ? t.slice(0, Math.max(1, n - 1)).trimEnd() + '…' : t
const chipText = (a: FlowNode) => a.label || a.ref || ''

export function FlowchartView ({ orgId, id, canEdit, demo }: { orgId: string, id: string, canEdit: boolean, demo?: FlowDemo }) {
  const base = `/api/orgs/${orgId}`
  const [chart, setChart] = useState<any>(null); const [actions, setActions] = useState<{ action: Action }[]>([])
  const [lanes, setLanes] = useState<any[]>([]); const [plan, setPlan] = useState<any>(null)
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const [ctx, setCtx] = useState<FlowCtx | null>(null)
  const [sel, setSel] = useState<string | null>(null); const [open, setOpen] = useState(false)
  const [trace, setTrace] = useState(false); const [gaps, setGaps] = useState(false)
  // The place on the chart the review's current question is about.
  const [look, setLook] = useState<string | null>(null)
  // The teams whose steps are shown; none chosen shows every team.
  const [only, setOnly] = useState<Set<string>>(new Set())
  const toggleTeam = (laneId: string) => { setOpen(false); setOnly(prev => { const n = new Set(prev); if (n.has(laneId)) n.delete(laneId); else n.add(laneId); return n }) }
  // Editing: the flowchart as steps; the chart draws the edited version until it is saved or dropped.
  const [model, setModel] = useState<EditModel | null>(null); const [editErr, setEditErr] = useState('')
  // Zoom: fitted to the window unless someone chooses a size. The window's width is watched, so it refits.
  const [zoom, setZoom] = useState<number | 'fit'>('fit'); const [boxW, setBoxW] = useState(0)
  const box = useRef<ResizeObserver | null>(null)
  const watch = useCallback((el: HTMLDivElement | null) => {
    box.current?.disconnect(); box.current = null
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width)); ro.observe(el); box.current = ro
  }, [])
  useEffect(() => { if (demo) { setCtx(demo.ctx); return } api(`${base}/flowcharts/${id}/context`).then(setCtx).catch(() => setCtx({ controls: {}, reports: {}, ai: {}, systems: {}, risks: {} })) }, [base, id, demo])

  const load = useCallback(async () => {
    if (demo) { setChart(demo.chart); setLanes(demo.lanes); return }
    try {
      const [c, s, p] = await Promise.all([api(`${base}/r/flowcharts/${id}`), api(`${base}/flowcharts/${id}/signoffs`), api(`${base}/flowcharts/${id}/populate`, { method: 'POST', json: { apply: false } })])
      setChart(c.row); setActions(c.actions); setLanes(s.lanes); setPlan(p)
    } catch (e: any) { setErr(e.message) }
  }, [base, id, demo])
  useEffect(() => { load() }, [load])
  const run = async (fn: () => Promise<unknown>, done?: string) => { setBusy(true); setErr(''); setMsg(''); try { await fn(); if (done) setMsg(done); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }

  const g: FlowGraph = useMemo(() => model ? fromModel(model) : chart?.graph ?? { lanes: [], nodes: [], edges: [] }, [model, chart])
  // Filtered to the teams chosen (not while editing, which works on the whole flowchart).
  const shown: FlowGraph = useMemo(() => !model && only.size ? filterByLanes(g, only) : g, [g, only, model])
  // Drawn step by step: controls, risks, systems, reports and the like sit as icons on their step.
  const C = useMemo(() => collapse(shown), [shown]); const v = C.graph
  const L = useMemo(() => layout(v), [v])
  // Reading order for Previous / Next: left to right, then top to bottom; what is on a step comes after it.
  const order = useMemo(() => [...v.nodes].sort((a, b) => { if (a.at && b.at) return a.at[0] - b.at[0] || a.at[1] - b.at[1]; const p = L.at(a); const q = L.at(b); return p.col - q.col || p.row - q.row }).flatMap(n => [n, ...(C.on.get(n.id) ?? [])]), [v, L, C])
  const go = useCallback((d: number) => setSel(s => { const i = order.findIndex(n => n.id === s); return order[(i + d + order.length) % order.length]?.id ?? s }), [order])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [open, go])
  // Find: a step, control, risk or system by its name or reference; each match is outlined and brought into view.
  const [q, setQ] = useState(''); const [hit, setHit] = useState(-1)
  const hits = useMemo(() => { const t = q.trim().toLowerCase(); return t ? order.filter(n => `${n.label} ${n.ref ?? ''}`.toLowerCase().includes(t)) : [] }, [q, order])
  const hitIds = useMemo(() => new Set(hits.flatMap(n => [n.id, ...(C.host.has(n.id) ? [C.host.get(n.id)!] : [])])), [hits, C])
  const show = (nid: string) => { setSel(nid); setOpen(false); requestAnimationFrame(() => document.getElementById('fcn-' + nid)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })) }
  const find = (d: 1 | -1) => { if (!hits.length) return; const i = hit < 0 ? (d > 0 ? 0 : hits.length - 1) : (hit + d + hits.length) % hits.length; setHit(i); show(hits[i].id) }
  const dim = (nid: string) => !!q.trim() && hits.length > 0 && !hitIds.has(nid)
  // Trace: what feeds a control or step (upstream); what a system, report, AI or risk reaches (downstream).
  const lit = useMemo(() => {
    const n = g.nodes.find(x => x.id === sel); if (!trace || !n) return null
    // From an icon, trace from its step: downstream for what it feeds, upstream for a control.
    const down = ['system', 'report', 'ai', 'risk', 'interface', 'vendor'].includes(n.kind ?? '')
    const start = C.host.get(n.id) ?? n.id
    const seen = new Set([start]); const todo = [start]
    while (todo.length) { const at = todo.pop()!; for (const e of v.edges) { const [a, b] = down ? [e.from, e.to] : [e.to, e.from]; if (a === at && !seen.has(b)) { seen.add(b); todo.push(b) } } }
    return { ids: seen, down }
  }, [g, v, C, sel, trace])
  // Gaps: a risk no control addresses, a control not in the RCM, and the steps beside a gap risk.
  const gap = useMemo(() => {
    const bad = new Set<string>(); const thin = new Set<string>()
    if (!ctx) return { bad, thin }
    for (const n of g.nodes) {
      const r = recordOf(ctx, n)
      if (n.kind === 'risk') { const key = (r?.controls ?? []).filter((x: any) => x.key).length; if (!r?.controls?.length) bad.add(n.id); else if (key <= 1) thin.add(n.id) }
      if (n.kind === 'control' && !r) bad.add(n.id)
    }
    for (const e of g.edges) for (const [a, b] of [[e.from, e.to], [e.to, e.from]]) { const x = g.nodes.find(n => n.id === a); const y = g.nodes.find(n => n.id === b)
      if (x?.kind === 'risk' && bad.has(a) && y && !['control', 'risk'].includes(y.kind ?? '')) bad.add(b) }
    return { bad, thin }
  }, [g, ctx])
  if (!chart) return <p className="muted">{err || 'Loading…'}</p>
  // Drawn by hand: each step where it was put, arrows as drawn, lanes at their own heights.
  const D = !!g.size; const BW = D ? 210 : W, BH = D ? 84 : H
  const laneList = D ? g.lanes : L.lanes
  const laneH = (i: number) => (D ? laneList[i]?.h : undefined) ?? LANE_H
  const laneY = (i: number) => { let t = 0; for (let k = 0; k < i; k++) t += laneH(k); return t }
  const pos = (n: FlowNode) => { if (D && n.at) return { x: n.at[0], y: n.at[1] }; const a = L.at(n); return { x: HEAD + PAD + a.col * (BW + GAP), y: laneY(a.row) + TOP } }
  const byId = new Map(g.nodes.map(n => [n.id, n]))
  const roundish = (n: FlowNode) => n.kind === 'start' || n.kind === 'end'
  const side = (n: FlowNode, s: 'l' | 'r') => { const { x } = pos(n); return roundish(n) ? x + BW / 2 + (s === 'r' ? R : -R) : s === 'r' ? x + BW : x }
  // A control's or risk's reference under its mark, and a word on what it is.
  const markText = (a: FlowNode): [string, string] => { const r = recordOf(ctx, a)
    if (a.kind === 'control') return [a.ref || a.label, r ? [r.key ? 'Key' : 'Non-key', r.nature ?? (r.relies?.length ? 'IT-dependent' : '')].filter(Boolean).join(' · ') : ctx ? 'Not in the RCM' : 'Control']
    if (a.kind === 'assessment') return [a.ref || a.label, a.ref ? a.label : 'Risk assessment']
    if (a.kind === 'report') return [a.ref || a.label, r?.key ? 'Key report' : 'Report']
    if (a.kind === 'ai') return [a.ref || a.label, 'AI agent']
    return [a.ref || a.label, a.ref ? (g.size ? a.label : cut(a.label, 16)) : 'Risk'] }
  // Arrows: straight to the next step in the lane; otherwise out to the gap after the step, along the edge of
  // the target's lane (over the top going on, underneath looping back), and into the step from its left.
  const busy_ = new Map<number, number>()
  type Arrow = { from: string, to: string, label?: string, d: string, lx: number, ly: number, anchor: 'start' | 'middle', dash?: string }
  const edges = v.edges.flatMap((e): Arrow[] => {
    const a = byId.get(e.from); const b = byId.get(e.to); if (!a || !b) return []
    if (D && e.path) return [{ ...e, d: e.path, lx: e.at?.[0] ?? 0, ly: e.at?.[1] ?? 0, anchor: 'start' as const }]
    const A = L.at(a); const B = L.at(b); const p = pos(a); const t = pos(b)
    const x1 = side(a, 'r'), y1 = p.y + BH / 2, x2 = side(b, 'l'), y2 = t.y + BH / 2
    const via = e.label === 'via other teams'
    if (A.row === B.row && B.col === A.col + 1) return [{ ...e, d: `M${x1} ${y1} H${x2}`, lx: (x1 + x2) / 2, ly: y1 - 7, anchor: 'middle' as const, dash: via ? '2 4' : undefined }]
    const back = A.row === B.row && B.col <= A.col
    const top = A.row === B.row ? !back : B.row > A.row
    let ch = top ? laneY(B.row) + 8 : laneY(B.row) + laneH(B.row) - 7
    const k = busy_.get(ch) ?? 0; busy_.set(ch, k + 1); ch += (top ? 1 : -1) * (k % 3) * 4
    const gx = p.x + BW + GAP / 2 - (k % 3) * 4, ex = t.x - 16 + (k % 3) * 4
    return [{ ...e, d: `M${x1} ${y1} H${gx} V${ch} H${ex} V${y2} H${x2}`, lx: gx + 5, ly: (y1 + ch) / 2 + 4, anchor: 'start' as const, dash: back ? '5 4' : via ? '2 4' : undefined }]
  })
  const width = D ? g.size![0] : HEAD + PAD * 2 + L.cols * (BW + GAP); const height = D ? g.size![1] : L.lanes.length * LANE_H
  const fit = boxW ? Math.max(0.3, Math.min(1, boxW / width)) : 1
  const scale = zoom === 'fit' ? fit : zoom
  const STEPS = [0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 2]
  const zoomBy = (d: 1 | -1) => setZoom(() => { const s = d > 0 ? STEPS.find(x => x > scale + 0.001) : [...STEPS].reverse().find(x => x < scale - 0.001); return s ?? scale })
  const allSigned = lanes.length > 0 && lanes.every(l => l.signed)

  return (
    <div className="stack">
      <div className="small"><Link href={`/app/${orgId}/flowcharts`}>← Flowcharts</Link></div>
      <div className="top"><div>
        <div className="row"><h1>{chart.ref} · {chart.title}</h1><span className={'badge ' + (demo && allSigned ? 'approved' : chart.status)}>{demo ? allSigned ? 'Approved' : 'Waiting for sign-off' : LABEL[chart.status as keyof typeof LABEL]}</span>{demo && <span className="badge">Example</span>}</div>
        {demo ? <p className="lead">Choose any icon on the chart to see the control, risk, report or AI agent behind it. Each team signs off its own lane.</p> : <p className="lead">Each team signs off its own lane. Once every lane is signed, the flowchart can go for review; changing it starts a new version and the sign-offs again.</p>}
      </div>
        {canEdit && !model && <button type="button" className="btn primary" onClick={() => { setOpen(false); setTrace(false); setEditErr(''); setModel(toModel(chart.graph ?? { lanes: [], nodes: [], edges: [] })) }}>Edit flowchart</button>}</div>
      {err && <div className="notice bad">{err}</div>}{msg && <div className="notice">{msg}</div>}

      <section className="fc-collab" aria-label="Sign-off by team">
        <div><b>Sign-off by team</b><span>{lanes.filter(l => l.signed).length} of {lanes.length} teams have signed their part{allSigned && !demo ? ': ready for review' : ''}</span></div>
        <div className="fc-bar"><span style={{ width: `${lanes.length ? lanes.filter(l => l.signed).length / lanes.length * 100 : 0}%` }} /></div>
        <ul>{lanes.map(l => <li key={l.lane_id} className={(l.signed ? 'done' : '') + (only.has(l.lane_id) ? ' on' : '') + (only.size && !only.has(l.lane_id) ? ' off' : '')}>
          <button type="button" className="fc-chip" aria-pressed={only.has(l.lane_id)} disabled={!!model} title={model ? 'Filtering is off while editing' : only.has(l.lane_id) ? `Stop showing only ${l.team}` : `Show ${l.team}’s steps`} onClick={() => toggleTeam(l.lane_id)}>
          <span className="fc-av" aria-hidden="true">{String(l.team).split(/\s+/).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
          <span><b>{l.team}</b><small>{l.signed ? `✓ ${l.signed_by} · ${new Date(l.signed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Waiting'}</small></span></button></li>)}</ul>
        <p className="fc-filter small">{only.size && !model ? <>Showing {lanes.filter(l => only.has(l.lane_id)).map(l => l.team).join(', ')}: {v.nodes.length} {v.nodes.length === 1 ? 'step' : 'steps'}. Steps in other teams are joined by a dashed “via other teams” arrow. <button type="button" className="fl-link" style={{ color: 'var(--brand)' }} onClick={() => setOnly(new Set())}>Show every team</button></> : 'Click a team to see only its steps; click more to add them.'}</p>
      </section>
      <div className="fc-tools">
        <form className="fc-find" role="search" onSubmit={e => { e.preventDefault(); find(1) }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" aria-label="Find a step, control, risk or system" placeholder="Find a step, control, risk or system" value={q} onChange={e => { setQ(e.target.value); setHit(-1) }} />
          {q.trim() && <span className="small muted" aria-live="polite">{hits.length ? `${hit >= 0 ? hit + 1 + ' of ' : ''}${hits.length} found` : 'Nothing found'}</span>}
          {hits.length > 1 && <><button type="button" className="btn sm" aria-label="Previous match" onClick={() => find(-1)}>‹</button><button type="button" className="btn sm" aria-label="Next match" onClick={() => find(1)}>›</button></>}
        </form>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className={'btn sm' + (trace ? ' primary' : '')} aria-pressed={trace} onClick={() => { setTrace(t => !t); if (!sel) setSel(order.find(n => n.kind === 'control')?.id ?? order[0]?.id ?? null) }}>Trace</button>
          <button type="button" className={'btn sm' + (gaps ? ' primary' : '')} aria-pressed={gaps} onClick={() => setGaps(x => !x)}>Gaps</button>
        </div>
      </div>
      {q.trim() && hits.length > 0 && <ul className="fc-hits" aria-label="Matches">{hits.slice(0, 8).map((n, i) => <li key={n.id}><button type="button" className={i === hit ? 'on' : ''} onClick={() => { setHit(i); show(n.id) }}>
        <b>{n.ref || KIND_LABEL[n.kind ?? 'step'] || 'Step'}</b> {n.label}{C.host.has(n.id) && <span className="muted"> · on “{byId.get(C.host.get(n.id)!)?.label}”</span>}</button></li>)}{hits.length > 8 && <li className="small muted">and {hits.length - 8} more: press Enter to step through them</li>}</ul>}
      {trace && lit && <div className="fc-banner">Tracing {lit.down ? 'what' : 'what feeds'} <b>{byId.get(sel!)?.ref ?? byId.get(sel!)?.label}</b>{lit.down ? ' reaches' : ''}: {lit.ids.size - 1} step{lit.ids.size === 2 ? '' : 's'} lit. Click another step to trace from it.</div>}
      {gaps && <div className={'fc-banner' + (gap.bad.size ? ' bad' : '')}>{gap.bad.size ? `${[...gap.bad].filter(x => byId.get(x)?.kind === 'risk').length} risk${[...gap.bad].filter(x => byId.get(x)?.kind === 'risk').length === 1 ? '' : 's'} with no control and ${[...gap.bad].filter(x => byId.get(x)?.kind === 'control').length} control${[...gap.bad].filter(x => byId.get(x)?.kind === 'control').length === 1 ? '' : 's'} not in the RCM, outlined in red.` : 'No gaps: every risk on the chart has a control, and every control is in the RCM.'}{gap.thin.size > 0 && ` ${gap.thin.size} risk${gap.thin.size === 1 ? ' rests' : 's rest'} on a single key control, outlined in amber.`}</div>}

      <div className="fc-zoom" role="group" aria-label="Zoom">
        <button type="button" className="btn sm" aria-label="Zoom out" disabled={scale <= STEPS[0]} onClick={() => zoomBy(-1)}>−</button>
        <span className="fc-zl" aria-live="polite">{Math.round(scale * 100)}%</span>
        <button type="button" className="btn sm" aria-label="Zoom in" disabled={scale >= STEPS[STEPS.length - 1]} onClick={() => zoomBy(1)}>+</button>
        <button type="button" className={'btn sm' + (zoom === 'fit' ? ' primary' : '')} aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>Fit to window</button>
        <button type="button" className={'btn sm' + (zoom === 1 ? ' primary' : '')} aria-pressed={zoom === 1} onClick={() => setZoom(1)}>Actual size</button>
      </div>
      {/* The chart, and beside it the review assistant asking its questions one at a time. */}
      <div className={'fc-work' + (demo ? ' demo' : '')}>
      <div ref={watch} className="table-wrap fc-canvas" style={D ? { padding: 0, background: '#fff', border: '1px solid #e6dfd0', borderLeft: '6px solid #4f6b5f', borderRadius: 6 } : { padding: 0 }}>
        <svg viewBox={`0 0 ${width} ${height}`} width={Math.round(width * scale)} height={Math.round(height * scale)} role="img" aria-label={`${chart.title} in swimlanes`} style={{ display: 'block', fontFamily: 'var(--font)' }}>
          <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--ink-3)" /></marker></defs>
          {D && <defs>{DRAWN_ICONS}<marker id="arrow-d" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8a857a" /></marker></defs>}
          {D && laneList.map((l, i) => {
            const s = lanes.find(x => x.lane_id === l.id); const t = wrap(l.team, 15); const ly = l.ly ?? laneY(i) + laneH(i) / 2 - 6 - (t.length - 1) * 9.5
            return <g key={l.id}>
              <rect x={0} y={laneY(i)} width={width} height={laneH(i)} fill={i % 2 ? '#ede3d3' : '#FFFFFF'} />
              {i > 0 && <line x1={0} x2={width} y1={laneY(i)} y2={laneY(i)} stroke="#e6dfd0" strokeWidth={1.5} />}
              {t.map((x, k) => <text key={k} x={18} y={ly + k * 19} fontSize="16" fontWeight="700" fill="#1d1d1b">{x}</text>)}
              <text x={18} y={ly + (t.length - 1) * 19 + 22} fontSize="13" fill={s?.signed ? '#1f7a4d' : '#c2560e'}>{s?.signed ? '✓ Signed off' : 'Awaiting sign-off'}</text>
            </g>
          })}
          {D && <><line x1={HEAD} x2={HEAD} y1={0} y2={height} stroke="#e6dfd0" strokeWidth={1.5} /></>}
          {!D && L.lanes.map((l, i) => {
            const s = lanes.find(x => x.lane_id === l.id)
            return <g key={l.id}>
              <rect x={0} y={i * LANE_H} width={width} height={LANE_H} fill={i % 2 ? 'var(--bg)' : '#FFFFFF'} />
              <rect x={0} y={i * LANE_H} width={5} height={LANE_H} fill="var(--brand)" opacity={0.75} />
              <line x1={0} x2={width} y1={(i + 1) * LANE_H} y2={(i + 1) * LANE_H} stroke="var(--line)" />
              {wrap(l.team, 17).map((t, k, all) => <text key={k} x={18} y={i * LANE_H + LANE_H / 2 - (all.length - 1) * 8 + k * 16 - 6} fontSize="14" fontWeight="600" fill="var(--ink)">{t}</text>)}
              <text x={18} y={i * LANE_H + LANE_H / 2 + (wrap(l.team, 17).length - 1) * 8 + 16} fontSize="11.5" fill={s?.signed ? 'var(--good)' : 'var(--warn)'}>{s?.signed ? '✓ Signed off' : 'Awaiting sign-off'}</text>
            </g>
          })}
          {!D && <line x1={HEAD} x2={HEAD} y1={0} y2={height} stroke="var(--line)" />}
          {edges.map((e, i) => <g key={i} opacity={lit && !(lit.ids.has(e.from) && lit.ids.has(e.to)) ? 0.25 : dim(e.from) && dim(e.to) ? 0.35 : 1}>
            {D ? <path d={e.d} fill="none" stroke="#8a857a" strokeWidth="1.6" strokeDasharray={e.dash} markerEnd="url(#arrow-d)" />
              : <path d={e.d} fill="none" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray={e.dash} strokeLinejoin="round" markerEnd="url(#arrow)" />}
            {e.label && D && <text x={e.lx} y={e.ly} fontSize="13" fontWeight="600" fill="#1d1d1b">{e.label}</text>}
            {e.label && !D && <text x={e.lx} y={e.ly} textAnchor={e.anchor} fontSize="11" fontWeight="600" fill="var(--ink-2)" stroke="#fff" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">{e.label}</text>}</g>)}
          {v.nodes.map(n => {
            const { x, y } = pos(n); const att = C.on.get(n.id) ?? []
            const up = att.filter(a => UP.includes(a.kind ?? '')); const down = att.filter(a => !UP.includes(a.kind ?? ''))
            const kind = n.kind ?? 'step'; const round = kind === 'start' || kind === 'end'
            const risky = down.some(a => a.kind === 'risk'); const covered = down.some(a => a.kind === 'control')
            const pick = () => { setSel(n.id); if (!trace) setOpen(true) }
            const found = q.trim() && hitIds.has(n.id)
            const here = !!look && (C.host.get(look) ?? look) === n.id
            const ring = here ? 'var(--ochre)' : gaps && gap.bad.has(n.id) ? 'var(--bad)' : gaps && gap.thin.has(n.id) ? 'var(--warn)' : found ? 'var(--warn)' : sel === n.id ? 'var(--ink)' : null
            const tone = TONE[kind] ?? 'var(--steel-2)'
            const cx = x + BW / 2, cy = y + BH / 2
            const icon = (a: FlowNode, ax: number, ay: number, r: number) => {
              const t = TONE[a.kind ?? ''] ?? 'var(--steel-2)'
              const aring = gaps && gap.bad.has(a.id) ? 'var(--bad)' : gaps && gap.thin.has(a.id) ? 'var(--warn)' : q.trim() && hitIds.has(a.id) ? 'var(--warn)' : sel === a.id ? 'var(--ink)' : '#FFFFFF'
              const sw = aring === '#FFFFFF' ? 2 : 3
              return <>{a.kind === 'risk' ? <path d={`M${ax} ${ay - r - 2}L${ax + r + 2} ${ay + r}L${ax - r - 2} ${ay + r}Z`} fill={t} stroke={aring} strokeWidth={sw} strokeLinejoin="round" />
                : a.kind === 'report' ? <rect x={ax - r} y={ay - r} width={r * 2} height={r * 2} rx={4} fill={t} stroke={aring} strokeWidth={sw} />
                : <circle cx={ax} cy={ay} r={r} fill={t} stroke={aring} strokeWidth={sw} />}
                {LINKED[a.kind ?? ''] && <svg x={ax - 7} y={ay - (a.kind === 'risk' ? 5 : 7)} width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: a.kind === 'risk' ? '<path d="M12 7v6M12 17h.01"/>' : LINKED[a.kind!].icon }} />}</>
            }
            const open1 = (a: FlowNode) => ({ role: 'button', tabIndex: 0, id: 'fcn-' + a.id, 'aria-label': (KIND[a.kind ?? ''] ?? 'Item') + ': ' + (a.ref ? a.ref + ' ' : '') + a.label + '. Show details',
              opacity: ctx && LINKED[a.kind ?? ''] && !recordOf(ctx, a) ? 0.6 : 1,
              onClick: (ev: React.MouseEvent) => { ev.stopPropagation(); setSel(a.id); if (!trace) setOpen(true) },
              onKeyDown: (ev: React.KeyboardEvent) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); setSel(a.id); setOpen(true) } } })
            // Systems, interfaces and service organisations as chips above the step; at most two, then a count.
            const chips = up.length > 2 ? up.slice(0, 1) : up
            const cw = chips.length === 1 && up.length <= 2 ? Math.min(BW, 34 + chipText(chips[0]).length * 6.4) : (BW - 6) / 2
            // Controls, risks, reports and AI agents as marks below it, each with its reference; at most three, then a count.
            const marks = down.length > 3 ? down.slice(0, 2) : down
            const slot = BW / 3; const mx0 = cx - (marks.length + (down.length > 3 ? 1 : 0)) * slot / 2 + slot / 2
            const my = y + BH + 24
            if (D) return <g key={n.id} id={'fcn-' + n.id} className="fc-node" role="button" tabIndex={0} aria-label={`${KIND_LABEL[kind] ?? 'Step'}: ${n.label}${n.who ? ', ' + n.who : ''}${n.when ? ', ' + n.when : ''}. Show details`}
              opacity={lit && !lit.ids.has(n.id) ? 0.3 : dim(n.id) ? 0.35 : 1} onClick={pick} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(n.id); setOpen(true) } }}>
              <title>{n.label}</title>
              {up.map((a, j) => { const w = Math.round(79 + chipText(a).length * 3.75); const ax = cx - (up.length * w + (up.length - 1) * 8) / 2 + j * (w + 8); const ay = y - 48
                return <g key={a.id} className="fc-badge" {...open1(a)}><title>{(KIND[a.kind ?? ''] ?? '') + (a.ref ? ' · ' + a.ref : '') + ': ' + a.label}</title>
                  <rect x={ax} y={ay} width={w} height={26} rx={13} fill="#f6f2ea" stroke={sel === a.id || (q.trim() && hitIds.has(a.id)) ? 'var(--ink)' : '#e6dfd0'} strokeWidth={sel === a.id ? 2.5 : 1.4} />
                  <use href="#fcd-db" x={ax + 12} y={ay + 5} width={16} height={16} style={{ color: '#6b665c' }} />
                  <text x={ax + 34} y={ay + 18} fontSize="12.5" fontWeight="500" fill="#1d1d1b">{chipText(a)}</text>
                  <line x1={ax + w / 2} x2={ax + w / 2} y1={ay + 26} y2={y} stroke="#8a857a" strokeWidth="1.5" strokeDasharray="2 3" /></g> })}
              {ring && (round ? <circle cx={cx} cy={cy} r={R + 8} fill="none" stroke={ring} strokeWidth={2.5} strokeDasharray={ring !== 'var(--ink)' ? '6 3' : undefined} />
                : <rect x={x - 6} y={y - (kind === 'decision' ? 16 : 6)} width={BW + 12} height={BH + (kind === 'decision' ? 32 : 12)} rx={12} fill="none" stroke={ring} strokeWidth={2.5} strokeDasharray={ring !== 'var(--ink)' ? '6 3' : undefined} />)}
              {kind === 'start' ? <><circle cx={cx} cy={cy} r={26} fill="#FFFFFF" stroke="#1f7a4d" strokeWidth={3} /><path d={`M${cx - 7} ${cy - 11}v22l18-11z`} fill="#1f7a4d" />
                {(n.lines ?? [n.label]).map((t, k) => <text key={k} x={cx + 39} y={cy - 6 + k * 17} fontSize="12.5" fill="#6b665c">{t}</text>)}</>
                : kind === 'end' ? <><circle cx={cx} cy={cy} r={28} fill="#FFFFFF" stroke="#1d1d1b" strokeWidth={4} /><rect x={cx - 10} y={cy - 10} width={20} height={20} rx={3} fill="#1d1d1b" />
                  {(n.lines ?? [n.label]).map((t, k) => <text key={k} x={cx} y={cy + 50 + k * 16} textAnchor="middle" fontSize="12.5" fill="#6b665c">{t}</text>)}</>
                : kind === 'decision' ? (() => { const t = n.lines ?? wrap(n.label, 20); const t0 = cy - 6 - (t.length - 1) * 6
                  return <><path d={`M${cx} ${y - 12}L${x + BW + 10} ${cy}L${cx} ${y + BH + 12}L${x - 10} ${cy}Z`} fill="#fff8e8" stroke="#c2560e" strokeWidth={1.6} />
                    {t.map((l, k) => <text key={k} x={cx} y={t0 + k * 17} textAnchor="middle" fontSize="13.5" fontWeight="600" fill="#1d1d1b">{l}</text>)}
                    {(n.who || n.when) && <text x={cx} y={t0 + (t.length - 1) * 17 + 20} textAnchor="middle" fontSize="12.5" fill="#6b665c">{[n.who, n.when?.split(',')[0]].filter(Boolean).join(' · ')}</text>}</> })()
                : (() => { const t = n.lines ?? wrap(n.label, 26); const two = t.length > 1
                  return <><rect x={x} y={y} width={BW} height={BH} rx={8} fill="#FFFFFF" stroke="#4f5f57" strokeWidth={1.4} />
                    {t.map((l, k) => <text key={k} x={x + 14} y={y + (two ? 20 : 24) + k * 17} fontSize="14" fontWeight="600" fill="#1d1d1b">{l}</text>)}
                    {n.who && <text x={x + 14} y={y + (two ? 56 : 50)} fontSize="12.5" fill="#6b665c"><tspan fontWeight="600">Who</tspan> {n.who}</text>}
                    {n.when && <text x={x + 14} y={y + (two ? 74 : 70)} fontSize="12.5" fill="#6b665c"><tspan fontWeight="600">When</tspan> {n.when}</text>}</> })()}
              {down.map((a, j) => { const ax = down.length === 1 ? cx : cx - 57 + j * 119; const top = kind === 'decision' ? y + BH + 12 : y + BH; const o = kind === 'decision' ? 12 : 14; const [l1, l2] = markText(a)
                return <g key={a.id} className="fc-badge" {...open1(a)}><title>{(KIND[a.kind ?? ''] ?? '') + (a.ref ? ' ' + a.ref : '') + ': ' + (a.note ?? a.label)}</title>
                  <line x1={ax} x2={ax} y1={top} y2={top + o} stroke="#8a857a" strokeWidth="1.5" strokeDasharray="2 3" />
                  {(sel === a.id || (q.trim() && hitIds.has(a.id)) || (gaps && gap.bad.has(a.id))) && <circle cx={ax} cy={top + o + 12} r={17} fill="none" stroke={gaps && gap.bad.has(a.id) ? 'var(--bad)' : 'var(--ink)'} strokeWidth={2} />}
                  <use href={'#fcd-' + (a.kind ?? 'control')} x={ax - (a.kind === 'risk' ? 13 : 12)} y={top + o} width={a.kind === 'risk' ? 26 : 24} height={24} />
                  <text x={ax} y={top + o + 40} textAnchor="middle" fontSize="13" fontWeight="700" fill={a.kind === 'risk' ? '#b3261e' : '#1d1d1b'}>{l1}</text>
                  {l2 && <text x={ax} y={top + o + 55} textAnchor="middle" fontSize="12" fill="#6b665c">{l2}</text>}</g> })}
            </g>
            return <g key={n.id} id={'fcn-' + n.id} className="fc-node" role="button" tabIndex={0} aria-label={`${KIND_LABEL[kind] ?? 'Step'}: ${n.ref ? n.ref + ' ' : ''}${n.label}. Show details`}
              opacity={lit && !lit.ids.has(n.id) ? 0.3 : dim(n.id) ? 0.35 : 1} onClick={pick} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(n.id); setOpen(true) } }}>
              <title>{(KIND[kind] ? KIND[kind] + ': ' : '') + n.label}</title>
              {chips.map((a, j) => { const w = cw; const ax = chips.length === 1 && up.length <= 2 ? cx - w / 2 : x + j * (w + 6); const ay = y - 40
                return <g key={a.id} className="fc-badge" {...open1(a)}><title>{(KIND[a.kind ?? ''] ?? '') + (a.ref ? ' · ' + a.ref : '') + ': ' + a.label}</title>
                  <line x1={ax + w / 2} x2={ax + w / 2} y1={ay + 24} y2={y} stroke="var(--steel-2)" strokeWidth="1.3" strokeDasharray="2 3" />
                  <rect x={ax} y={ay} width={w} height={24} rx={12} fill="#FFFFFF" stroke={q.trim() && hitIds.has(a.id) ? 'var(--warn)' : sel === a.id ? 'var(--ink)' : 'var(--steel-line)'} strokeWidth={q.trim() && hitIds.has(a.id) || sel === a.id ? 2.5 : 1.2} />
                  <svg x={ax + 8} y={ay + 5} width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={TONE[a.kind ?? '']} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: LINKED[a.kind ?? '']?.icon ?? '' }} />
                  <text x={ax + 27} y={ay + 16} fontSize="11" fontWeight="600" fill="var(--ink-2)">{cut(chipText(a), Math.floor((w - 34) / 6.4))}</text></g> })}
              {up.length > 2 && <g><rect x={x + cw + 6} y={y - 40} width={cw} height={24} rx={12} fill="var(--steel-bg)" stroke="var(--steel-line)" /><text x={x + cw + 6 + cw / 2} y={y - 24} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--steel-ink)">+{up.length - 1} systems</text>
                <title>{up.slice(1).map(a => a.label).join(', ')}</title></g>}
              {ring && (round ? <circle cx={cx} cy={cy} r={R + 5} fill="none" stroke={ring} strokeWidth={2.5} strokeDasharray={ring !== 'var(--ink)' ? '6 3' : undefined} />
                : <rect x={x - 5} y={y - 5} width={BW + 10} height={BH + 10} rx={12} fill="none" stroke={ring} strokeWidth={2.5} strokeDasharray={ring !== 'var(--ink)' ? '6 3' : undefined} />)}
              {here && <g aria-hidden="true"><rect x={x - 5} y={y - 74} width={78} height={20} rx={10} fill="var(--ochre)" /><text x={x + 34} y={y - 60} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff" letterSpacing=".06em">LOOK HERE</text></g>}
              {kind === 'start' ? <><circle cx={cx} cy={cy} r={R} fill="var(--good-bg)" stroke="var(--good)" strokeWidth={2.5} /><path d={`M${cx - 5} ${cy - 8}L${cx + 8} ${cy}L${cx - 5} ${cy + 8}Z`} fill="var(--good)" /></>
                : kind === 'end' ? <><circle cx={cx} cy={cy} r={R} fill="#FFFFFF" stroke="var(--ink-2)" strokeWidth={4} /><rect x={cx - 7} y={cy - 7} width={14} height={14} rx={2} fill="var(--ink-2)" /></>
                : kind === 'decision' ? <path d={`M${cx} ${y - 8}L${x + BW} ${cy}L${cx} ${y + BH + 8}L${x} ${cy}Z`} fill="var(--warn-bg)" stroke="var(--warn)" strokeWidth={1.6} strokeLinejoin="round" />
                : <rect x={x} y={y} width={BW} height={BH} rx={9} fill={risky ? 'var(--bad-bg)' : kind === 'control' ? 'var(--brand-50)' : '#FFFFFF'} stroke={risky && !covered ? 'var(--bad)' : risky ? 'var(--bad-line)' : tone} strokeWidth={risky && !covered ? 2 : kind === 'control' ? 2 : 1.4} />}
              {round ? wrap(n.label, 26).slice(0, 2).map((line, k) => <text key={k} x={cx} y={cy + R + 16 + k * 14} textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">{line}</text>)
                : kind === 'decision' ? wrap(n.label, 20).slice(0, 2).map((line, k, all) => <text key={k} x={cx} y={cy + 4 - (all.length - 1) * 7 + k * 14} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">{line}</text>)
                : <>{KIND[kind] && <text x={x + 10} y={y + 16} fontSize="10.5" fontWeight="600" fill={tone}>{KIND[kind]}{n.ref ? ' · ' + n.ref : ''}</text>}
                  {wrap(n.label, 25).slice(0, KIND[kind] ? 2 : 3).map((line, k, all) => <text key={k} x={x + 10} y={KIND[kind] ? y + 33 + k * 15 : cy + 5 - (all.length - 1) * 7.5 + k * 15} fontSize="12.5" fontWeight="500" fill="var(--ink)">{line}</text>)}</>}
              {n.kind && LINKED[n.kind] && <g opacity={ctx && !recordOf(ctx, n) ? 0.55 : 1}><circle cx={x + BW - 2} cy={y + 2} r={12} fill={tone} stroke="#fff" strokeWidth="2" />
                <svg x={x + BW - 10} y={y - 6} width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: LINKED[n.kind].icon }} /></g>}
              {marks.map((a, j) => { const ax = mx0 + j * slot; const [l1, l2] = markText(a)
                return <g key={a.id} className="fc-badge" {...open1(a)}><title>{(KIND[a.kind ?? ''] ?? '') + (a.ref ? ' · ' + a.ref : '') + ': ' + a.label}</title>
                  <line x1={ax} x2={ax} y1={y + BH} y2={my - 12} stroke={TONE[a.kind ?? '']} strokeWidth="1.2" strokeDasharray="2 3" />
                  {icon(a, ax, my, 11)}
                  <text x={ax} y={my + 25} textAnchor="middle" fontSize="11" fontWeight="700" fill={a.kind === 'risk' ? 'var(--bad-ink)' : 'var(--ink)'}>{cut(l1, 11)}</text>
                  {l2 && <text x={ax} y={my + 38} textAnchor="middle" fontSize="9.5" fill="var(--ink-3)">{cut(l2, 14)}</text>}</g> })}
              {down.length > 3 && <g><circle cx={mx0 + 2 * slot} cy={my} r={11} fill="var(--fill)" stroke="var(--line-2)" /><text x={mx0 + 2 * slot} y={my + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink-2)">+{down.length - 2}</text>
                <title>{down.slice(2).map(a => (a.ref ? a.ref + ' ' : '') + a.label).join(', ')}</title></g>}
            </g>
          })}
        </svg>
      </div>
        {demo ? <DemoSignOff demo={demo} lanes={lanes} setLanes={setLanes} /> : <FlowReview orgId={orgId} chartId={id} version={chart.version} g={g} ctx={ctx as any} canEdit={canEdit} busy={busy}
          mapped={!!chart.process_id || (plan?.link_controls?.length ?? 0) > 0 || g.nodes.some(n => n.kind === 'control' && !!recordOf(ctx, n))}
          canSubmit={actions.some(a => a.action === 'submit') && allSigned} waiting={lanes.filter(l => !l.signed).map(l => l.team)}
          onLook={nid => { setLook(nid); if (nid) requestAnimationFrame(() => document.getElementById('fcn-' + (C.host.get(nid) ?? nid))?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })) }}
          onEdit={() => { if (model) return; setOpen(false); setTrace(false); setEditErr(''); setModel(toModel(chart.graph ?? { lanes: [], nodes: [], edges: [] })) }}
          onSubmit={note => run(() => api(`${base}/r/flowcharts/${id}/transition`, { method: 'POST', json: { action: 'submit', note: note || undefined } }), 'Sent for review, with the notes from the checks.')} />}
      </div>
      {!model && g.nodes.some(n => n.who) && <StepTable g={g} />}
      {!model && chart.changes?.length > 0 && <section className="fc-steps"><h2>What changed from the previous map</h2><ol className="fc-chg">{chart.changes.map((c: string, i: number) => <li key={i}>{c}</li>)}</ol></section>}
      <details className="fc-key">
        <summary><b>Key</b> Show what each mark means</summary>
        <div className="fc-key-g">
          <div><h4>How it runs</h4>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="9" fill="var(--good-bg)" stroke="var(--good)" strokeWidth="2" /><path d="M8.5 7L15 11L8.5 15Z" fill="var(--good)" /></svg>Start, with where it comes from</span>
            <span><svg width="30" height="20" viewBox="0 0 30 20"><rect x="1" y="2" width="28" height="16" rx="4" fill="#fff" stroke="var(--steel-2)" strokeWidth="1.4" /></svg>Step</span>
            <span><svg width="26" height="22" viewBox="0 0 26 22"><path d="M13 1L25 11L13 21L1 11Z" fill="var(--warn-bg)" stroke="var(--warn)" strokeWidth="1.4" /></svg>Decision, with its exits labelled</span>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="8.5" fill="#fff" stroke="var(--ink-2)" strokeWidth="3" /><rect x="7.5" y="7.5" width="7" height="7" rx="1" fill="var(--ink-2)" /></svg>End, with where it goes next</span>
            <span><svg width="34" height="12" viewBox="0 0 34 12"><path d="M1 6H30" stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>Loops back to an earlier step</span>
          </div>
          <div><h4>Who and where</h4>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><rect x="2" y="1" width="18" height="20" fill="var(--bg)" /><rect x="2" y="1" width="3" height="20" fill="var(--brand)" /></svg>A lane: one team, which signs off its steps</span>
            <span><svg width="44" height="20" viewBox="0 0 44 20"><rect x="1" y="1" width="42" height="18" rx="9" fill="#fff" stroke="var(--steel-line)" /><g transform="translate(6 4) scale(.5)" fill="none" stroke="var(--steel-2)" strokeWidth="2.6" dangerouslySetInnerHTML={{ __html: LINKED.system.icon }} /></svg>IT system the step runs in (above it)</span>
            <span><svg width="44" height="20" viewBox="0 0 44 20"><rect x="1" y="1" width="42" height="18" rx="9" fill="#fff" stroke="var(--steel-line)" /><g transform="translate(6 4) scale(.5)" fill="none" stroke="var(--slate)" strokeWidth="2.6" dangerouslySetInnerHTML={{ __html: LINKED.ai.icon }} /></svg>AI agent, interface or service organisation</span>
          </div>
          <div><h4>Risks and controls</h4>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><path d="M11 2L21 19H1Z" fill="var(--bad)" /></svg>Risk at the step, with its reference</span>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="9" fill="var(--brand)" /><path d="M7 11l3 3 5-6" fill="none" stroke="#fff" strokeWidth="2" /></svg>Control, key or not, and if it relies on IT</span>
            <span><svg width="22" height="22" viewBox="0 0 22 22"><rect x="2" y="2" width="18" height="18" rx="4" fill="var(--steel-2)" /></svg>Report (IPE) the step relies on</span>
            <span><svg width="30" height="20" viewBox="0 0 30 20"><rect x="1" y="2" width="28" height="16" rx="4" fill="var(--bad-bg)" stroke="var(--bad)" strokeWidth="2" /></svg>A step with a risk and no control on it</span>
          </div>
        </div>
      </details>
      {model && <FlowchartEditor model={model} onChange={setModel} ctx={ctx} busy={busy} err={editErr} onCancel={() => { setModel(null); setEditErr('') }}
        onSave={async () => {
          const blank = model.steps.findIndex(s => !s.label.trim()); if (blank >= 0) { setEditErr(`Step ${blank + 1} needs a name.`); return }
          const team = model.lanes.findIndex(l => !l.team.trim()); if (team >= 0) { setEditErr(`Team ${team + 1} needs a name.`); return }
          const item = model.steps.flatMap(s => s.on).find(a => !a.label.trim() && !a.ref.trim()); if (item) { setEditErr('Each control, risk or IT item needs a ref or a name.'); return }
          setBusy(true); setEditErr('')
          try { await api(`${base}/r/flowcharts/${id}`, { method: 'PATCH', json: { graph: fromModel(model) } }); setModel(null); setMsg('Saved as a new version. Each team now signs off its lane again.'); await load() }
          catch (e: any) { setEditErr(e.body?.fields ? Object.values(e.body.fields).flat().join(' ') : e.message) } finally { setBusy(false) }
        }} />}
      {!model && open && sel && byId.get(sel) && (() => {
        const n = byId.get(sel)!; const i = order.findIndex(x => x.id === sel)
        return <FlowStepPopup orgId={orgId} node={n} nodes={g.nodes} lane={g.lanes.find(l => l.id === n.lane)?.team ?? ''} ctx={ctx} canAsk={canEdit} demo={!!demo}
          before={(C.host.has(n.id) ? g : v).edges.filter(e => e.to === n.id).map(e => byId.get(e.from)!).filter(Boolean)} after={(C.host.has(n.id) ? g : v).edges.filter(e => e.from === n.id).map(e => byId.get(e.to)!).filter(Boolean)}
          pos={`Step ${i + 1} of ${order.length}`} onPick={setSel} onPrev={() => go(-1)} onNext={() => go(1)} onClose={() => setOpen(false)} />
      })()}

      {!demo && <div className="grid cols-2">
        <section className="card stack">
          <h2>Sign-off by team · version {chart.version}</h2>
          <div className="table-wrap"><table><tbody>{lanes.map(l => <tr key={l.lane_id}><td><b>{l.team}</b></td>
            <td>{l.signed ? <span className="small">Signed by {l.signed_by} · {new Date(l.signed_at).toLocaleDateString()}</span> : <span className="small muted">Waiting</span>}</td>
            <td>{canEdit && !l.signed && <button className="btn sm primary" disabled={busy} onClick={() => run(() => api(`${base}/flowcharts/${id}/signoffs`, { method: 'POST', json: { lane_id: l.lane_id } }), `${l.team} signed off.`)}>Sign off</button>}
              {canEdit && l.mine && <button className="btn sm" disabled={busy} onClick={() => run(() => api(`${base}/flowcharts/${id}/signoffs?lane_id=${l.lane_id}`, { method: 'DELETE' }))}>Withdraw</button>}</td></tr>)}
            {!lanes.length && <tr><td className="muted">This flowchart has no lanes yet: add them in the repository.</td></tr>}</tbody></table></div>
          {actions.length > 0 && <div className="row">{actions.map(a => <button key={a.action} className={'btn' + (a.action === 'approve' ? ' primary' : '')} disabled={busy || (a.action === 'submit' && !allSigned)}
            onClick={() => run(() => api(`${base}/r/flowcharts/${id}/transition`, { method: 'POST', json: { action: a.action, note: a.action === 'reject' ? window.prompt('Why is it being sent back?') ?? undefined : undefined } }))}>
            {{ submit: 'Send for review', approve: 'Approve', reject: 'Send back', reopen: 'Reopen', archive: 'Archive' }[a.action]}</button>)}</div>}
          {actions.some(a => a.action === 'submit') && !allSigned && <p className="small muted">It can go for review once every team has signed off.</p>}
        </section>
        <section className="card stack">
          <h2>What it adds to the inventories</h2>
          {plan && <>
            {plan.add.length ? <ul style={{ margin: 0, paddingLeft: 18 }}>{plan.add.map((a: any) => <li key={a.inventory + a.ref}>{a.name} <span className="muted small">· {a.ref} · {a.inventory.replace('_', ' ')}</span></li>)}</ul>
              : <p className="muted small">Every system, report, interface, AI use and vendor it names is already in its inventory.</p>}
            {plan.link_controls.length > 0 && <p className="small">Links RCM controls: {plan.link_controls.join(', ')}</p>}
            {plan.unknown_controls.length > 0 && <div className="notice warn small">Not in the RCM: {plan.unknown_controls.join(', ')}</div>}
            {canEdit && (plan.add.length > 0 || plan.link_controls.length > 0) && <div><button className="btn primary" disabled={busy}
              onClick={() => run(() => api(`${base}/flowcharts/${id}/populate`, { method: 'POST', json: { apply: true } }), 'Added as drafts, for their owners to complete and approve.')}>Add them as drafts</button></div>}
          </>}
        </section>
      </div>}
    </div>
  )
}

/** The example's sign-off: each team with its part, what they said, and the last team's signature to try. */
function DemoSignOff ({ demo, lanes, setLanes }: { demo: FlowDemo, lanes: ExLane[], setLanes: (l: ExLane[]) => void }) {
  const all = lanes.every(l => l.signed)
  const sign = (id: string) => setLanes(lanes.map(l => l.lane_id === id ? { ...l, signed: true, signed_by: demo.signer[id] ?? 'You', signed_at: '2026-10-08' } : l))
  return <aside className="card fr" aria-label="Sign-off"><div className="fr-top"><div><b>Teams sign off together</b><small>{lanes.filter(l => l.signed).length} of {lanes.length} have signed</small></div>
    {lanes.some((l, i) => l.signed !== demo.lanes[i].signed) && <button type="button" className="btn sm" onClick={() => setLanes(demo.lanes)}>Start again</button>}</div>
    <ul className="fd-teams">{lanes.map(l => <li key={l.lane_id}><span><b>{l.team}</b><small>{l.signed ? `✓ ${l.signed_by}, ${new Date(l.signed_at!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : `Waiting for ${demo.signer[l.lane_id] ?? 'the team'}`}</small></span>{l.signed ? <span className="su-tag done">Signed</span> : <button type="button" className="btn sm primary" onClick={() => sign(l.lane_id)}>Sign off</button>}</li>)}</ul>
    {all ? <div className="notice" aria-live="polite"><b>Every team has signed.</b> The flowchart is approved and shows as current in the inventory.</div> : <p className="small muted" style={{ margin: 0 }}>Try it: sign for the last team.</p>}
    <b className="small">What the teams said</b>
    <ul className="fd-talk">{demo.talk.map(t => <li key={t.text}><b>{t.by}</b> <span className="small muted">{t.team}, {t.at}</span><p>{t.text}</p>{t.done && <small>✓ {t.done}</small>}</li>)}</ul></aside>
}

function wrap (s: string, n: number) {
  const out: string[] = []; let line = ''
  for (const w of s.split(' ')) { if ((line + ' ' + w).trim().length > n) { if (line) out.push(line); line = w } else line = (line + ' ' + w).trim() }
  if (line) out.push(line)
  if (out.length > 2) out[1] = out[1].slice(0, n - 1) + '…'
  return out
}

// The drawn layout's marks: a control, a risk, a report, an AI agent, a risk assessment and a system.
const DRAWN_ICONS = <>
  <symbol id="fcd-control" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#2f4a3f" /><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="none" stroke="#fff" strokeWidth="1.6" /><path d="M9 12.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></symbol>
  <symbol id="fcd-risk" viewBox="0 0 26 24"><path d="M13 1L25 23H1z" fill="#b3261e" /><rect x="12" y="8" width="2.2" height="8" rx="1" fill="#fff" /><circle cx="13.1" cy="19" r="1.3" fill="#fff" /></symbol>
  <symbol id="fcd-report" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#2f4a3f" /><path d="M7 5h7l3 3v11H7z" fill="none" stroke="#fff" strokeWidth="1.5" /><path d="M9.5 16v-3M12 16v-5M14.5 16v-2" stroke="#fff" strokeWidth="1.5" /></symbol>
  <symbol id="fcd-ai" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#8a6a1f" /><rect x="6.5" y="8.5" width="11" height="8" rx="2" fill="none" stroke="#fff" strokeWidth="1.5" /><circle cx="10" cy="12.5" r="1.1" fill="#fff" /><circle cx="14" cy="12.5" r="1.1" fill="#fff" /><path d="M12 8.5V6" stroke="#fff" strokeWidth="1.5" /></symbol>
  <symbol id="fcd-assessment" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#1f5f8b" /><path d="M6 15a6 6 0 0 1 12 0" fill="none" stroke="#fff" strokeWidth="1.6" /><path d="M12 15l3-4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /><circle cx="12" cy="15" r="1.4" fill="#fff" /><path d="M6.5 18h11" stroke="#fff" strokeWidth="1.4" /></symbol>
  <symbol id="fcd-db" viewBox="0 0 16 16"><ellipse cx="8" cy="4" rx="5" ry="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M3 4v8c0 1.1 2.2 2 5 2s5-.9 5-2V4M3 8c0 1.1 2.2 2 5 2s5-.9 5-2" fill="none" stroke="currentColor" strokeWidth="1.3" /></symbol>
</>

const TAG: Record<string, string> = { control: '#1f7a4d', report: '#1f7a4d', risk: '#b3261e', assessment: '#1f5f8b', ai: '#8a6a1f' }
/** Each step with its team, who does it and when, the system it runs in, and the controls, risks and links on it. */
function StepTable ({ g }: { g: FlowGraph }) {
  const { graph, on } = collapse(g)
  const team = (n: FlowNode) => g.lanes.find(l => l.id === n.lane)?.team ?? ''
  const rows = graph.nodes.flatMap(n => {
    const att = on.get(n.id) ?? []; const sys = att.find(a => a.kind === 'system')?.label ?? n.system ?? ''
    const links = att.filter(a => a.kind !== 'system')
    const name = n.label + (n.kind === 'start' ? ' (start)' : n.kind === 'end' ? ' (end)' : '')
    const link = (a?: FlowNode) => a ? <><span className="fc-tag" style={{ color: TAG[a.kind ?? ''] ?? 'var(--ink)' }}>{a.ref ?? a.label}</span><span className="muted">{a.note ?? a.label}</span></> : n.note ? <span className="muted">{n.note}</span> : null
    return [<tr key={n.id}><td><b>{name}</b></td><td>{team(n)}</td><td>{n.who_full ?? n.who ?? ''}</td><td>{n.when ?? ''}</td><td>{sys}</td><td>{link(links[0])}</td></tr>,
      ...links.slice(1).map(a => <tr key={a.id}><td /><td /><td /><td /><td /><td>{link(a)}</td></tr>)]
  })
  return <section className="fc-steps"><h2>Steps, owners and timing</h2>
    <div className="table-wrap"><table><thead><tr><th>Step</th><th>Lane</th><th>Who</th><th>When</th><th>System</th><th>Controls, risks and links</th></tr></thead><tbody>{rows}</tbody></table></div></section>
}
