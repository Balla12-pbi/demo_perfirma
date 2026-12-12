'use client'
// The RCM inventory. Each person chooses which columns they see; the choice is
// remembered in their browser. A row opens the control, its links and its workflow. It can be seen
// as one list, or grouped by team, process or owner; the workflow column opens a control's workflow.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { LABEL } from '@/lib/domain/workflow'
import { OwnerChart } from './OwnerChart'
import type { ChartControl, ChartPerson } from '@/lib/domain/ownerChart'

const yes = (v: boolean) => v ? 'Yes' : 'No'
const COLS: [string, string, (r: any) => React.ReactNode, boolean][] = [
  ['control_ref', 'Control ID', r => r.control_ref, true], ['name', 'Control', r => r.name, true], ['segment', 'Segment', r => r.segment, true], ['process', 'Process', r => r.process, true], ['sub_process', 'Sub-process', r => r.sub_process, false],
  ['owner', 'Owner', r => r.owner, true], ['preparers', 'Preparer', r => r.preparers, false], ['reviewers', 'Reviewer', r => r.reviewers, false], ['team', 'Team', r => r.team, false], ['business_unit', 'Business unit', r => r.business_unit, false],
  ['frequency', 'Frequency', r => r.frequency?.replace(/_/g, ' '), true], ['due_by', 'Due by', r => r.due_by, false], ['nature', 'Control type', r => r.nature?.replace(/_/g, ' '), true], ['control_kind', 'Preventive or detective', r => r.control_kind, false],
  ['key_control', 'Key', r => yes(r.key_control), true], ['description', 'Description', r => r.description, false], ['objective', 'Objective', r => r.objective, false], ['risk_ref', 'Risk ID', r => r.risk_ref, false], ['risk_description', 'Risk', r => r.risk_description, false], ['assertions', 'Assertions', r => r.assertions, false],
  ['entities', 'Entities', r => r.entities, false], ['fslis', 'FSLIs', r => r.fslis, false], ['accounts', 'GL accounts', r => r.accounts, false], ['uses_threshold', 'Threshold', r => r.uses_threshold ? r.threshold_note || 'Yes' : 'No', false], ['interface_control', 'Interface control', r => yes(r.interface_control), false],
  ['uses_reports', 'Reports', r => r.reports || '–', true], ['uses_ai', 'AI', r => yes(r.uses_ai), false], ['uses_bot', 'BOT', r => yes(r.uses_bot), false], ['system', 'IT system', r => r.system, true], ['regulations', 'Regulation', r => r.regulations, false],
  ['confirmed_at', 'Owner confirmed', r => r.confirmed_at ? <span className="badge approved">Confirmed</span> : <span className="badge in_review">Awaiting</span>, true],
  ['workflow', 'Workflow', r => r.workflow ? <Link href={`/app/${r.org}/workflow/${r.id}`} className={'badge ' + r.workflow}>{LABEL[r.workflow as keyof typeof LABEL]} ›</Link> : <span className="muted">Not yet</span>, true],
  ['status', 'In the extract', r => r.status === 'active' ? 'Yes' : <span className="badge warning">No longer</span>, false]
]
const awaitingN = (rs: any[]) => rs.filter(r => !r.confirmed_at).length
const KEY = 'perfirma.rcm.columns'
const defaults = COLS.filter(c => c[3]).map(c => c[0])
const VIEWS = [['list', 'List'], ['team', 'By team'], ['process', 'By process'], ['owner', 'By owner (org chart)']] as const
type View = typeof VIEWS[number][0]

export function ControlsView ({ orgId, people, company }: { orgId: string, people: ChartPerson[], company: string }) {
  const [who, setWho] = useState<string | null>(null)
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [filter, setFilter] = useState('active'); const [pick, setPick] = useState(false)
  const [view, setView] = useState<View>('list')
  // Opened from elsewhere to show the controls with a workflow.
  useEffect(() => { const p = new URLSearchParams(window.location.search).get('show'); if (p === 'workflow' || p === 'no-workflow') setFilter(p); if (new URLSearchParams(window.location.search).get('view') === 'owner') setView('owner') }, [])
  const [shown, setShown] = useState<string[]>(defaults)
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setShown(JSON.parse(s)) } catch { /* the default columns are fine */ } }, [])
  useEffect(() => { api(`/api/orgs/${orgId}/rcm`).then(d => setRows((d.controls as any[]).map(r => ({ ...r, org: orgId })))).catch(e => setErr(e.message)) }, [orgId])
  const toggle = (k: string) => { const next = shown.includes(k) ? shown.filter(x => x !== k) : [...shown, k]; setShown(next); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* kept for this visit */ } }
  const list = useMemo(() => (rows ?? []).filter(r => (filter === 'all' || (filter === 'active' ? r.status === 'active' : filter === 'awaiting' ? r.status === 'active' && !r.confirmed_at
      : filter === 'key' ? r.status === 'active' && r.key_control : filter === 'approved' ? r.status === 'active' && r.workflow === 'approved'
      : filter === 'workflow' ? r.status === 'active' && !!r.workflow : filter === 'no-workflow' ? r.status === 'active' && !r.workflow : r.status === 'removed'))
    && (!q || JSON.stringify([r.control_ref, r.name, r.owner, r.process, r.segment, r.description]).toLowerCase().includes(q.toLowerCase()))), [rows, q, filter])
  const cols = COLS.filter(c => shown.includes(c[0]))
  // Grouped views: one table for each team, process or owner, the ones with none last.
  const groups: [string | null, any[]][] = useMemo(() => {
    if (view === 'owner') return who ? [[people.find(p => p.id === who)?.name ?? 'Their controls', list.filter(r => r.owner_person_id === who)]] : []
    if (view === 'list' || !list.length) return [[null, list]]
    const none = { team: 'No team', process: 'No process' }[view]; const m = new Map<string, any[]>()
    for (const r of list) { const k = String(r[view] ?? '').trim() || none; m.set(k, [...(m.get(k) ?? []), r]) }
    return [...m.entries()].sort((a, b) => (a[0] === none ? 1 : 0) - (b[0] === none ? 1 : 0) || a[0].localeCompare(b[0]))
  }, [list, view, who, people])
  const active = (rows ?? []).filter(r => r.status === 'active')
  const chart: ChartControl[] = useMemo(() => list.map(r => ({ id: r.id, ref: r.control_ref, name: r.name, owner: r.owner_person_id, state: r.ownership_disputed_at ? 'disputed' : r.confirmed_at ? 'confirmed' : 'waiting' })), [list])
  const inChart = useMemo(() => new Set(people.map(p => p.id)), [people])
  const noOwner = chart.filter(c => !c.owner || !inChart.has(c.owner)).length
  const TILES: [string, string, number, string][] = [['active', 'Controls', active.length, 'in the RCM'], ['key', 'Key controls', active.filter(r => r.key_control).length, 'the ones that are tested'], ['awaiting', 'Waiting for the owner', awaitingN(active), 'to confirm it is theirs'], ['approved', 'Workflow approved', active.filter(r => r.workflow === 'approved').length, 'how to do it is agreed']]
  const awaiting = (rows ?? []).filter(r => r.status === 'active' && !r.confirmed_at).length
  return (
    <div className="stack">
      <div className="top"><div><h1>Control inventory</h1><p className="lead">{(rows ?? []).filter(r => r.status === 'active').length} controls from the GRC. {awaiting > 0 ? `${awaiting} awaiting their owner’s confirmation.` : ''}</p></div></div>
      <Link className="mx-ex" href={`/app/${orgId}/controls/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See one control, complete</b><small>Its risk, who does it, when, and the reports, systems and AI it relies on.</small></span><span className="go">Open the example →</span></Link>
      <div className="mx-tabs">{TILES.map(([k, l, n, sub]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(filter === k && k !== 'active' ? 'active' : k)}><b>{rows ? n : '–'}</b><span>{l}</span><small>{sub}</small></button>)}</div>
      <div className="row">
        <input id="search" style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        <select id="filter" aria-label="Which controls" style={{ maxWidth: 220 }} value={filter} onChange={e => setFilter(e.target.value)}><option value="active">In the extract</option><option value="key">Key controls</option><option value="approved">Workflow approved</option><option value="awaiting">Awaiting confirmation</option><option value="workflow">With a workflow</option><option value="no-workflow">Without a workflow</option><option value="removed">No longer in the extract</option><option value="all">All</option></select>
        <button className="btn" onClick={() => setPick(!pick)}>Choose columns</button>
        <div className="ci-views" role="group" aria-label="View">{VIEWS.map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); setWho(null) }}>{l}</button>)}</div>
      </div>
      {pick && <div className="card row small" style={{ gap: '6px 14px' }}>{COLS.map(c => <label key={c[0]} className="row" style={{ gap: 4 }}><input type="checkbox" checked={shown.includes(c[0])} onChange={() => toggle(c[0])} /> {c[1]}</label>)}</div>}
      {err && <div className="notice bad">{err}</div>}
      {view === 'owner' && rows && <><OwnerChart people={people} controls={chart} company={company} selected={who} pick={id => setWho(who === id ? null : id)} />
        <p className="small muted" style={{ margin: 0 }}>{noOwner > 0 && `${noOwner} ${noOwner === 1 ? 'control has' : 'controls have'} no owner in the directory, so ${noOwner === 1 ? 'it is' : 'they are'} not on the chart. `}<Link href={`/app/${orgId}/controls/owners`}>Filter by team, region or country</Link></p></>}
      {groups.map(([name, rs]) => <div key={name ?? 'all'}>
        {name != null && <h3 className="ci-group">{name}<small>{rs.length} {rs.length === 1 ? 'control' : 'controls'}</small></h3>}
        <div className="table-wrap"><table>
          <thead><tr>{cols.map(c => <th key={c[0]}>{c[1]}</th>)}</tr></thead>
          <tbody>{rs.map(r => <tr key={r.id}>{cols.map((c, i) => <td key={c[0]}>{i === 0 ? <Link href={`/app/${orgId}/control/${r.id}`}>{c[2](r)}</Link> : c[2](r) ?? <span className="muted">–</span>}</td>)}</tr>)}
            {rows && !rs.length && <tr><td colSpan={cols.length} className="muted">No controls here. Load the RCM extract under Master data.</td></tr>}
            {!rows && !err && <tr><td colSpan={cols.length} className="muted">Loading…</td></tr>}</tbody>
        </table></div></div>)}
    </div>
  )
}
