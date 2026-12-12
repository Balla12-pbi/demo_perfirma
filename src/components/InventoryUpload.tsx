'use client'
// Upload the company's own inventory: Perfirma suggests what each column is, which of its records each row
// is and which controls use it; people accept or change each suggestion, then apply.
import { useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import type { Resource } from '@/lib/domain/resources'
import type { Action, Plan, PlanRow } from '@/lib/domain/inventoryUpload'

type Rec = { id: string, ref: string, name: string, status: string | null }
type Choice = { action: Action, match_id?: string | null }
type Result = { updated: number, added: number, linked: number, skipped: number, backToDraft: number, errors: { n: number, message: string }[] }
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export function InventoryUpload ({ orgId, r, onClose, onDone }: { orgId: string, r: Resource, onClose: () => void, onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null); const [records, setRecords] = useState<Rec[]>([])
  const [mapping, setMapping] = useState<Record<number, string | null>>({})
  const [choice, setChoice] = useState<Record<number, Choice>>({})
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState<Result | null>(null)
  const [onlyAct, setOnlyAct] = useState(false)
  const url = `/api/orgs/${orgId}/r/${r.key}/upload`
  const plural_ = r.plural ?? r.label.toLowerCase()

  async function send (f: File, mode: 'plan' | 'apply', map: Record<number, string | null>, decisions?: unknown) {
    const body = new FormData(); body.set('file', f); body.set('mode', mode); body.set('mapping', JSON.stringify(map))
    if (decisions) body.set('decisions', JSON.stringify(decisions))
    return api(url, { method: 'POST', body })
  }
  async function read (f: File, map: Record<number, string | null>) {
    setBusy(true); setErr(''); setDone(null)
    try { const d = await send(f, 'plan', map); setPlan(d.plan); setRecords(d.records); setChoice({}) } catch (e: any) { setErr(e.message); setPlan(null) } finally { setBusy(false) }
  }
  const pick = (f: File | null) => { setFile(f); setMapping({}); setPlan(null); if (f) read(f, {}) }
  const remap = (i: number, t: string) => { const m = { ...mapping, [i]: t || null }; setMapping(m); if (file) read(file, m) }

  const decisionOf = (x: PlanRow): Choice => choice[x.n] ?? { action: x.action, match_id: x.match?.id ?? null }
  const rows = useMemo(() => (plan?.rows ?? []).filter(x => !onlyAct || decisionOf(x).action !== 'skip'), [plan, onlyAct, choice]) // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => {
    const c = { update: 0, new: 0, skip: 0, links: 0, draft: 0 }
    for (const x of plan?.rows ?? []) { const d = decisionOf(x); c[d.action]++; if (d.action !== 'skip') c.links += x.controls.length
      const rec = d.action === 'update' ? records.find(e => e.id === (d.match_id ?? x.match?.id)) : null; if (rec?.status && rec.status !== 'draft' && x.fill.length) c.draft++ }
    return c
  }, [plan, choice, records]) // eslint-disable-line react-hooks/exhaustive-deps

  async function apply () {
    if (!file || !plan) return
    setBusy(true); setErr('')
    try {
      const decisions = plan.rows.map(x => ({ n: x.n, ...decisionOf(x) }))
      setDone(await send(file, 'apply', mapping, decisions)); setPlan(null); onDone()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const valueOf = (x: PlanRow) => { const d = decisionOf(x); return d.action === 'update' ? `u:${d.match_id ?? x.match?.id ?? ''}` : d.action }
  const choose = (x: PlanRow, v: string) => setChoice(c => ({ ...c, [x.n]: v.startsWith('u:') ? { action: 'update', match_id: v.slice(2) } : { action: v as Action, match_id: null } }))

  return (
    <section className="card stack iu" aria-label="Upload your own inventory">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start' }}>
        <div><h2 style={{ margin: 0 }}>Upload your own inventory</h2>
          <p className="small muted" style={{ margin: '4px 0 0', maxWidth: '72ch' }}>If you already keep a list of {plural_}, upload it as it is, in your own IDs and columns. Perfirma suggests what each column is, which of its {plural_} each row is, and which controls use it. You accept or change each suggestion. A record already here only has its blanks filled in; links to controls are suggestions for their owners to confirm.</p></div>
        <button type="button" className="btn sm" onClick={onClose}>Close</button>
      </div>

      <label className="field" style={{ maxWidth: 460 }}>Your file (Excel or CSV)
        <input type="file" accept=".xlsx,.xlsm,.xls,.csv" disabled={busy} onChange={e => pick(e.target.files?.[0] ?? null)} /></label>
      {busy && <p className="small muted">Reading the file…</p>}
      {err && <div className="notice bad">{err}</div>}
      {done && <div className="notice good" role="status">
        Filled in {plural(done.updated, r.singular, plural_)}, added {done.added} new as drafts, and linked {plural(done.linked, 'control')} as suggestions for their owners to confirm. {done.skipped} left out.
        {done.backToDraft > 0 && <> {plural(done.backToDraft, 'record')} that had been reviewed or approved went back to draft, for a new review.</>}
        {done.errors.length > 0 && <ul className="small" style={{ margin: '6px 0 0' }}>{done.errors.map(e => <li key={e.n}>Row {e.n}: {e.message}</li>)}</ul>}</div>}

      {plan && <>
        <div className="stack" style={{ gap: 8 }}>
          <h3 style={{ margin: 0 }}>Your columns</h3>
          <p className="small muted" style={{ margin: 0 }}>From the sheet "{plan.sheet}", headings on row {plan.headerRow}. Change where a column goes, or leave it out.</p>
          <div className="table-wrap"><table className="iu-cols">
            <thead><tr><th>Column in your file</th><th>For example</th><th>Goes into</th></tr></thead>
            <tbody>{plan.columns.filter(c => c.header).map(c => <tr key={c.i}>
              <td><b>{c.header}</b></td><td className="small muted">{c.sample || '–'}</td>
              <td><select aria-label={`Where ${c.header} goes`} value={c.target ?? ''} disabled={busy} onChange={e => remap(c.i, e.target.value)}>
                <option value="">Leave it out</option>{plan.targets.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
                {c.target && c.target === c.suggested && <span className="iu-sug">Suggested</span>}</td></tr>)}</tbody></table></div>
          {plan.unused.length > 0 && <p className="small muted" style={{ margin: 0 }}>Not kept: {plan.unused.join(', ')}. Perfirma has no field for {plan.unused.length === 1 ? 'it' : 'them'}; choose one above if it belongs somewhere.</p>}
        </div>

        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Your rows</h3>
            <label className="row small" style={{ gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={onlyAct} onChange={e => setOnlyAct(e.target.checked)} />Only those to fill in or add</label>
          </div>
          <div className="iu-sum">
            <span><b>{counts.update}</b>to fill in</span><span><b>{counts.new}</b>to add</span><span><b>{counts.skip}</b>left out</span><span><b>{counts.links}</b>links to controls</span>
          </div>
          {counts.draft > 0 && <div className="notice warn small">{plural(counts.draft, 'record')} already reviewed or approved would go back to draft when filled in, for a new review.</div>}
          <div className="table-wrap"><table className="iu-rows">
            <thead><tr><th>Row</th><th>In your file</th><th>In Perfirma</th><th>What happens</th><th>Used by</th></tr></thead>
            <tbody>{rows.map(x => { const d = decisionOf(x); const other = d.action === 'update' && d.match_id && d.match_id !== x.match?.id
              return <tr key={x.n} className={d.action === 'skip' ? 'iu-skip' : ''}>
                <td className="small muted">{x.n}</td>
                <td><span className="iu-ref">{x.ref}</span> {x.name}</td>
                <td><select aria-label={`What to do with row ${x.n}`} value={valueOf(x)} onChange={e => choose(x, e.target.value)}>
                  {x.match && <option value={`u:${x.match.id}`}>Fill in {x.match.ref} · {x.match.name}</option>}
                  <option value="new">Add as new</option><option value="skip">Leave out</option>
                  <optgroup label="It is another record">{records.filter(e => e.id !== x.match?.id).map(e => <option key={e.id} value={`u:${e.id}`}>{e.ref} · {e.name}</option>)}</optgroup>
                </select>{x.match && !other && <div className="small muted">{x.match.why}</div>}</td>
                <td className="small">{d.action === 'skip' ? <span className="muted">{x.why}</span>
                  : other ? <span className="muted">Fills in that record's blanks from this row.</span>
                  : d.action === 'new' ? <span>A new draft{x.notes.length ? '' : '.'}</span>
                  : x.fill.length ? <span>Fills in {x.fill.map(f => f.label).join(', ')}</span> : <span className="muted">Nothing blank to fill in.</span>}
                  {d.action === 'update' && !other && x.differs.length > 0 && <div className="muted">Kept as in Perfirma: {x.differs.map(f => `${f.label} (file says "${f.theirs}")`).join('; ')}</div>}
                  {x.notes.length > 0 && <div className="iu-note">{x.notes.join('. ')}</div>}</td>
                <td className="small">{x.controls.length ? x.controls.map(c => c.ref).join(', ') : <span className="muted">–</span>}{x.segments.length > 0 && <div className="muted">{x.segments.join(', ')}</div>}</td>
              </tr> })}</tbody></table></div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn primary" disabled={busy || counts.update + counts.new === 0} onClick={apply}>Apply: fill in {counts.update}, add {counts.new}</button>
            <span className="small muted">Nothing is saved until you apply.</span>
          </div>
        </div>
      </>}
    </section>
  )
}
