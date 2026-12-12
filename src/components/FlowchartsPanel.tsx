'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { LABEL } from '@/lib/domain/workflow'
import { blankGraph } from '@/lib/domain/flowchart'
import type { FlowGraph } from '@/lib/domain/types'
import { FlowReview } from './FlowReview'

/** The next free FC-001 style ref. */
export const nextFlowRef = (taken: string[]) => { let n = 1; const t = new Set(taken.map(x => x.toUpperCase())); while (t.has(`FC-${String(n).padStart(3, '0')}`)) n++; return `FC-${String(n).padStart(3, '0')}` }

export function FlowchartsPanel ({ orgId, canEdit, toolsOnly = false }: { orgId: string, canEdit: boolean, toolsOnly?: boolean }) {
  const router = useRouter()
  const [rows, setRows] = useState<any[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { api(`/api/orgs/${orgId}/r/flowcharts?limit=200`).then(d => setRows(d.rows)).catch(e => setErr(e.message)) }, [orgId])
  const [form, setForm] = useState<null | { title: string, team: string }>(null)
  async function create () {
    if (!form?.title.trim()) return
    setBusy(true); setErr('')
    try { const d = await api(`/api/orgs/${orgId}/r/flowcharts`, { method: 'POST', json: { ref: nextFlowRef(rows.map(r => r.ref)), title: form.title.trim(), graph: blankGraph(form.team) } }); router.push(`/app/${orgId}/chart/${d.row.id}`) }
    catch (e: any) { setErr(e.message); setBusy(false) }
  }
  // Drafting from a narrative: what AI read, shown before anything is created.
  const [narr, setNarr] = useState<null | { file: File | null, text: string }>(null)
  const [drawn, setDrawn_] = useState<null | { title: string, graph: any, summary: { steps: number, lanes: string[], controls: string[], unmatched: string[], unclear: string[] }, model: string, stamp?: string }>(null)
  // Each drawing is reviewed afresh: its answers are kept under its own key until it is created.
  const setDrawn = (d: typeof drawn) => setDrawn_(d && !d.stamp ? { ...d, stamp: String(Date.now()) } : d)
  // What the review assistant checks the draft against: the RCM and the inventories.
  const [ctx, setCtx] = useState<any>(null); const [look, setLook] = useState<string | null>(null)
  useEffect(() => { if (!drawn?.stamp) return; setCtx(null); api(`/api/orgs/${orgId}/flowcharts/new/context`).then(setCtx).catch(() => setCtx({ controls: {}, reports: {}, ai: {}, systems: {}, risks: {} })) }, [orgId, drawn?.stamp])
  async function readIt () {
    if (!narr) return
    setBusy(true); setErr('')
    try { const form = new FormData(); if (narr.file) form.set('file', narr.file); else form.set('text', narr.text)
      setDrawn(await api(`/api/orgs/${orgId}/flowcharts/draft`, { method: 'POST', body: form })); setNarr(null) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  // Drawing a process from the records: its controls and what each relies on, no AI.
  const [recs, setRecs] = useState<null | { process_id: string, list: { id: string, name: string }[] }>(null)
  async function openRecs () {
    setBusy(true); setErr(''); setNarr(null); setDrawn(null); setForm(null)
    try { const d = await api(`/api/orgs/${orgId}/r/processes?limit=500`); const list = (d.rows as any[]).map(p => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name))
      setRecs({ process_id: list[0]?.id ?? '', list }) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function drawRecs () {
    if (!recs?.process_id) return
    setBusy(true); setErr('')
    try { setDrawn(await api(`/api/orgs/${orgId}/flowcharts/from-records`, { method: 'POST', json: { process_id: recs.process_id } })); setRecs(null) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function keep () {
    if (!drawn) return
    setBusy(true); setErr('')
    try { const d = await api(`/api/orgs/${orgId}/r/flowcharts`, { method: 'POST', json: { ref: nextFlowRef(rows.map(r => r.ref)), title: drawn.title.trim() || 'Process flowchart', graph: drawn.graph } })
      // The review carries on beside the chart: the answers given on the draft go with it.
      try { const from = `fc-review-new-${drawn.stamp}-v1`; const v = localStorage.getItem(from); if (v) { localStorage.setItem(`fc-review-${d.row.id}-v${d.row.version ?? 1}`, v); localStorage.removeItem(from) } } catch { /* private mode */ }
      // The systems, reports, interfaces, AI agents and service organisations it names go into their inventories as drafts,
      // and the RCM controls it shows are linked, so the flowchart and the inventories agree from the start.
      await api(`/api/orgs/${orgId}/flowcharts/${d.row.id}/populate`, { method: 'POST', json: { apply: true } }).catch(() => null)
      router.push(`/app/${orgId}/chart/${d.row.id}`) }
    catch (e: any) { setErr(e.message); setBusy(false) }
  }
  async function example () {
    setBusy(true); setErr('')
    try { const d = await api(`/api/orgs/${orgId}/flowcharts/example`, { method: 'POST' }); router.push(`/app/${orgId}/chart/${d.flowchart.id}`) }
    catch (e: any) { setErr(e.message); setBusy(false) }
  }
  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{toolsOnly ? 'Create a new flowchart' : 'Flowcharts'}</h2>
        {canEdit && <div className="row" style={{ gap: 6 }}><button className="btn primary" disabled={busy} onClick={openRecs}>Draft from the records</button><button className="btn" disabled={busy} onClick={() => { setNarr({ file: null, text: '' }); setDrawn(null); setForm(null); setRecs(null) }}>✦ Draft from a narrative</button><button className="btn" disabled={busy} onClick={() => setForm({ title: '', team: '' })}>New flowchart</button><button className="btn" disabled={busy} onClick={example}>Create the worked example</button></div>}
      </div>
      {canEdit && <ol className="fc-path" aria-label="How a new flowchart is made"><li className={drawn ? 'done' : 'on'}><b>1</b>Draw the draft</li><li className={drawn ? 'on' : ''}><b>2</b>Review it with the assistant</li><li><b>3</b>Sign-off by each team</li></ol>}
      {form && <form className="card stack" style={{ padding: 12 }} onSubmit={e => { e.preventDefault(); create() }}>
        <div className="grid cols-2"><label className="field">Title<input id="fc-title" autoFocus required value={form.title} placeholder="For example, Order to cash: billing" onChange={e => setForm({ ...form, title: e.target.value })} /></label>
          <label className="field">First team<input id="fc-team" value={form.team} placeholder="For example, Credit control" onChange={e => setForm({ ...form, team: e.target.value })} /></label></div>
        <p className="small muted" style={{ margin: 0 }}>It opens in the editor with one team’s lane, a start and an end. Add steps, teams and controls there. A control’s steps can also be drafted into a flowchart from its workflow page.</p>
        <div className="row"><button className="btn primary" disabled={busy || !form.title.trim()}>Create and open</button><button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button></div>
      </form>}
      {recs && <form className="card stack fc-narr" style={{ padding: 14 }} onSubmit={e => { e.preventDefault(); drawRecs() }}>
        <div><b>Draft a flowchart from the records</b><p className="small muted" style={{ margin: '2px 0 0' }}>Draws the process from what Perfirma already holds: a lane for each team that owns a control, a step for each control, and on each step its risk and the systems, reports, interfaces, AI uses and service organisations it relies on. No AI. You see it before anything is created.</p></div>
        {recs.list.length ? <label className="field" style={{ maxWidth: 420 }}>Process<select value={recs.process_id} onChange={e => setRecs({ ...recs, process_id: e.target.value })}>{recs.list.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          : <p className="small muted" style={{ margin: 0 }}>No processes yet: they come from the FSLI matrix and the RCM.</p>}
        <div className="row"><button className="btn primary" disabled={busy || !recs.process_id}>Draw it</button><button type="button" className="btn" disabled={busy} onClick={() => setRecs(null)}>Cancel</button></div>
      </form>}
      {narr && <form className="card stack fc-narr" style={{ padding: 14 }} onSubmit={e => { e.preventDefault(); readIt() }}>
        <div><b>Draft a flowchart from a process narrative</b><p className="small muted" style={{ margin: '2px 0 0' }}>AI reads it and draws the steps by team, the decisions, and each control and risk on the step it operates at, matched to the RCM, with the systems, reports and AI each step uses. You see what it read before anything is created.</p></div>
        <label className="field">The narrative: a Word file, a PDF or a text file<input type="file" accept=".docx,.pdf,.txt,.md" disabled={busy} onChange={e => setNarr({ file: e.target.files?.[0] ?? null, text: '' })} /></label>
        {!narr.file && <label className="field">Or paste its text<textarea rows={6} value={narr.text} onChange={e => setNarr({ file: null, text: e.target.value })} placeholder="Paste the process narrative here." /></label>}
        <div className="row"><button className="btn primary" disabled={busy || (!narr.file && narr.text.trim().length < 40)}>{busy ? 'Reading the narrative… this can take a minute' : 'Read it and draw'}</button><button type="button" className="btn" disabled={busy} onClick={() => setNarr(null)}>Cancel</button></div>
      </form>}
      {drawn && <div className="fc-work">{/* The draft, and beside it the review assistant asking its questions before anything is created. */}
      <section className="card stack fc-narr" style={{ padding: 14 }} aria-label="What the narrative describes">
        <div className="row" style={{ justifyContent: 'space-between' }}><b>{drawn.model === 'the records' ? 'Drawn from the records: check it' : 'Drawn from the narrative: check it'}</b><span className="badge in_review">Not saved</span></div>
        <label className="field" style={{ maxWidth: 520 }}>Title<input value={drawn.title} onChange={e => setDrawn({ ...drawn, title: e.target.value })} /></label>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li><b>{drawn.summary.steps} steps</b> in {drawn.summary.lanes.length} {drawn.summary.lanes.length === 1 ? 'lane' : 'lanes'}: {drawn.summary.lanes.join(', ')}</li>
          <li><b>{drawn.summary.controls.length} {drawn.summary.controls.length === 1 ? 'control' : 'controls'} from the RCM</b> placed on their steps{drawn.summary.controls.length ? `: ${drawn.summary.controls.join(', ')}` : ''}</li>
          {drawn.model !== 'the records' && drawn.summary.unmatched.length > 0 && <li style={{ color: 'var(--warn)' }}>Named in the narrative but not in the RCM: {drawn.summary.unmatched.join(', ')}. They are drawn, and can be added to the RCM or removed.</li>}
        </ul>
        {drawn.summary.unclear.length > 0 && <div className="notice warn small"><b>{drawn.model === 'the records' ? 'To do on the drawing' : 'What the narrative leaves open'}</b><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{drawn.summary.unclear.map(u => <li key={u}>{u}</li>)}</ul></div>}
        <DraftPreview g={drawn.graph} look={look} />
        <p className="small muted" style={{ margin: 0 }}>{drawn.model === 'the records' ? 'Drawn from the control inventory, the workflows and the IT, AI and service organisation records.' : `Read by ${drawn.model} from the narrative only.`} The review assistant beside it asks its questions now; once created, it opens as a draft in the diagram, where you fix what you noted, and each team signs off its lane. The systems, reports and AI agents it names are added to their inventories as drafts.</p>
        <div className="row"><button className="btn primary" disabled={busy} onClick={keep}>Create the draft flowchart</button><button className="btn" disabled={busy} onClick={() => setDrawn(null)}>Discard</button></div>
      </section>
      <FlowReview orgId={orgId} chartId={`new-${drawn.stamp}`} version={1} g={drawn.graph} ctx={ctx} draft canEdit={canEdit} canSubmit={false} waiting={[]} busy={busy}
        mapped={drawn.model === 'the records' || (drawn.graph as FlowGraph).nodes.some(n => n.kind === 'control' && !!ctx?.controls?.[String(n.ref ?? n.label).trim().toLowerCase()])}
        onLook={setLook} onEdit={() => {}} onSubmit={() => keep()} /></div>}
      <p className="small muted">The example is three sub-processes performed by three teams: each team signs off its part, then the flowchart fills the IT, AI and service organisation inventories.</p>
      {err && <div className="notice bad">{err}</div>}
      {!toolsOnly && <div className="table-wrap"><table><thead><tr><th>Ref</th><th>Title</th><th>Status</th><th /></tr></thead><tbody>
        {rows.map(r => <tr key={r.id}><td>{r.ref}</td><td>{r.title}</td><td><span className={'badge ' + r.status}>{LABEL[r.status as keyof typeof LABEL]}</span></td>
          <td><Link href={`/app/${orgId}/chart/${r.id}`}>Open the diagram →</Link></td></tr>)}
        {!rows.length && <tr><td colSpan={4} className="muted">No flowcharts yet.</td></tr>}
      </tbody></table></div>}
    </section>
  )
}

const FLOW = new Set(['start', 'step', 'decision', 'end'])
const MARK: Record<string, string> = { control: 'Control', risk: 'Risk', system: 'IT system', report: 'Report', interface: 'Interface', ai: 'AI', vendor: 'Service org' }
/** The draft, team by team: each step with what sits on it. The step a question is about is outlined. */
function DraftPreview ({ g, look }: { g: FlowGraph, look: string | null }) {
  const by = new Map(g.nodes.map(n => [n.id, n]))
  const on = (id: string) => g.edges.flatMap(e => e.from === id ? [e.to] : e.to === id ? [e.from] : []).map(x => by.get(x)).filter(n => n && !FLOW.has(n.kind ?? 'step')) as FlowGraph['nodes']
  const loose = g.nodes.filter(n => FLOW.has(n.kind ?? 'step') && !g.lanes.some(l => l.id === n.lane))
  const lanes = [...g.lanes.map(l => ({ id: l.id, team: l.team, steps: g.nodes.filter(n => FLOW.has(n.kind ?? 'step') && n.lane === l.id) })), ...(loose.length ? [{ id: '-', team: 'Not in a lane', steps: loose }] : [])]
  return <div className="fc-draft" aria-label="The draft flowchart">{lanes.map(l => <div key={l.id} className="fc-dl"><b>{l.team}</b>
    <ol>{l.steps.map(n => { const items = on(n.id); const here = look === n.id || items.some(x => x.id === look)
      return <li key={n.id} className={'k-' + (n.kind ?? 'step') + (here ? ' look' : '')}>{here && <span className="fc-lh">Look here</span>}<span>{n.label}</span>
        {items.length > 0 && <span className="fc-di">{items.map(x => <i key={x.id} className={'m-' + x.kind + (x.id === look ? ' look' : '')}>{MARK[x.kind ?? ''] ?? x.kind}: {x.ref || x.label}</i>)}</span>}</li> })}</ol></div>)}</div>
}
