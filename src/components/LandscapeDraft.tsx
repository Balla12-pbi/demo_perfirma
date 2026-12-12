'use client'
// Drafting the system landscape: suggested from which systems the controls rely on together (no
// AI, the default), or proposed by Claude from what the records say. The person sees them drawn,
// corrects each (direction, what moves, how often, manual or not), keeps the right ones, and
// creates them as draft interface records.
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { FREQUENCIES } from '@/lib/domain/lists'
import { layout, type MapInterface, type MapSystem } from '@/lib/domain/systemRecord'
import { SystemLandscape } from './SystemLandscape'

type P = { source_system_id: string | null, external_source: string | null, target_system_id: string | null, external_target: string | null,
  name: string, frequency: string, nature: string, control_refs: string[], control_ids: string[], why: string }
const NATURE: Record<string, string> = { automated_batch: 'Automated', automated_real_time: 'Automated, real time', semi_manual: 'Semi-manual', manual: 'Manual' }

export function LandscapeDraft ({ orgId, systems, interfaces, canDraft, aiOn, connected }: { orgId: string, systems: MapSystem[], interfaces: MapInterface[], canDraft: boolean, aiOn: boolean, connected: boolean }) {
  const router = useRouter()
  const [p, setP] = useState<null | { interfaces: P[], notes: string[], model: string | null }>(null)
  const [keep, setKeep] = useState<Set<number>>(new Set()); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const name = (id: string | null, ext: string | null) => id ? systems.find(s => s.id === id)?.name ?? '?' : `${ext} (external)`
  const preview = useMemo(() => p ? layout(systems, [...interfaces, ...p.interfaces.filter((_, i) => keep.has(i)).map((x, i) => ({ id: `new${i}`, ref: 'New', ...x }))]) : null, [p, keep, systems, interfaces])
  const [mode, setMode] = useState<'rules' | 'ai'>('rules')
  const edit = (i: number, patch: Partial<P>) => setP(x => x && { ...x, interfaces: x.interfaces.map((y, j) => j === i ? { ...y, ...patch } : y) })
  const swap = (i: number) => { const x = p!.interfaces[i]; edit(i, { source_system_id: x.target_system_id, external_source: x.external_target, target_system_id: x.source_system_id, external_target: x.external_source }) }
  async function propose (how: 'rules' | 'ai') {
    setBusy(true); setErr(''); setMsg(''); setMode(how)
    try { const r = await api(`/api/orgs/${orgId}/it-systems/landscape`, { method: 'POST', json: { mode: how } }); setP(r); setKeep(new Set(r.interfaces.map((_: P, i: number) => i))) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function create () {
    if (!p) return
    setBusy(true); setErr('')
    try {
      const r = await api(`/api/orgs/${orgId}/it-systems/landscape`, { method: 'POST', json: { create: p.interfaces.filter((_, i) => keep.has(i)).map(({ control_refs, ...x }) => x) } })
      setMsg(`${r.created.length} interfaces created as drafts (${r.created[0]} to ${r.created.at(-1)}). Each is linked to its systems and to the controls that rely on it; IT confirms them under IT Dependencies → Interfaces.`)
      setP(null); router.refresh()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  if (!canDraft) return null
  return <div className="stack">
    {!p && <section className={'card ld-offer' + (connected ? ' quiet' : '')}>
      <div><b>{connected ? 'Find interfaces the landscape is missing' : 'Draw the landscape from what the company’s records already say'}</b>
        <span>Perfirma connects the systems each control relies on together: the system most controls use is the core finance system, sources feed it, and the tools where AI, reporting and reconciliations run take data from it. You see the suggestions drawn, correct each one, and keep the ones that are right.{aiOn ? ' With AI, Claude also reads what each control does, to say what moves, how often, whether it is manual, and which outside parties (such as the bank) send data.' : ''}</span></div>
      <div className="row" style={{ gap: 8 }}><button className="btn primary" disabled={busy} onClick={() => propose('rules')}>{busy && mode === 'rules' ? 'Suggesting…' : 'Suggest connections'}</button>
        {aiOn && <button className="btn" disabled={busy} onClick={() => propose('ai')}>{busy && mode === 'ai' ? 'Reading the records… this can take a minute' : '✦ Draft with AI'}</button>}</div>
    </section>}
    {err && <div className="notice bad">{err}</div>}{msg && <div className="notice good">{msg}</div>}
    {p && <section className="card stack ld-draft" aria-label="Proposed interfaces">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{p.model ? 'Proposed by AI' : 'Suggested'}: {p.interfaces.length} interfaces</h2><span className="badge in_review">Not saved</span></div>
      <p className="small muted" style={{ margin: 0 }}>{p.model ? `Proposed by ${p.model} from the company’s records.` : 'Suggested from which systems the controls rely on together, without AI.'} Correct each row, untick any that are wrong; the map shows what you keep. Created as drafts: IT confirms each one.</p>
      {preview && <SystemLandscape orgId={orgId} map={preview} />}
      <div className="table-wrap"><table><thead><tr><th /><th>From</th><th /><th>To</th><th>What moves</th><th>How often</th><th>Type</th><th>Controls relying on it</th></tr></thead>
        <tbody>{p.interfaces.map((x, i) => <tr key={i} className={keep.has(i) ? '' : 'ld-off'}>
          <td><input type="checkbox" aria-label={`Keep ${x.name}`} checked={keep.has(i)} onChange={() => setKeep(k => { const n = new Set(k); if (n.has(i)) n.delete(i); else n.add(i); return n })} /></td>
          <td>{name(x.source_system_id, x.external_source)}</td><td><button type="button" className="btn sm" title="Swap the direction" aria-label={`Swap the direction of ${x.name}`} onClick={() => swap(i)}>⇄</button></td><td>{name(x.target_system_id, x.external_target)}</td>
          <td><input value={x.name} onChange={e => edit(i, { name: e.target.value })} aria-label="What moves" style={{ minWidth: 200 }} />{x.why && <div className="small muted">{x.why}</div>}</td>
          <td><select value={x.frequency} onChange={e => edit(i, { frequency: e.target.value })} aria-label="How often">{FREQUENCIES.map(f => <option key={f}>{f}</option>)}</select></td>
          <td><select value={x.nature} onChange={e => edit(i, { nature: e.target.value })} aria-label="Type">{Object.entries(NATURE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
          <td className="mono small">{x.control_refs.join(', ') || <span className="muted">–</span>}</td></tr>)}</tbody></table></div>
      {p.notes.length > 0 && <div className="notice warn small"><b>What the records leave open</b><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{p.notes.map(n => <li key={n}>{n}</li>)}</ul></div>}
      <div className="row"><button className="btn primary" disabled={busy || !keep.size || p.interfaces.some((x, i) => keep.has(i) && !x.name.trim())} onClick={create}>{busy ? 'Creating…' : `Create ${keep.size} ${keep.size === 1 ? 'interface' : 'interfaces'}`}</button><button className="btn" disabled={busy} onClick={() => setP(null)}>Discard</button></div>
    </section>}
  </div>
}
