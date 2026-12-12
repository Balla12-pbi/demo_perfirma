'use client'
// The year's scope, chosen from master data: FSLIs at each entity (pick by
// entity, or a whole segment, region or country), the accounts in scope, or a
// scoping file. Save it, then send it for approval like any prepared record.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { LABEL } from '@/lib/domain/workflow'

type Dim = 'segment' | 'region' | 'country'

export function ScopePanel ({ orgId, fy: initial, canEdit }: { orgId: string, fy: number, canEdit: boolean }) {
  const [fy, setFy] = useState(initial)
  const [entities, setEntities] = useState<any[]>([]); const [fslis, setFslis] = useState<any[]>([]); const [accounts, setAccounts] = useState<any[]>([])
  const [on, setOn] = useState<Set<string>>(new Set()); const [accOn, setAccOn] = useState<Set<string>>(new Set()); const [approval, setApproval] = useState<any>({ status: 'draft' })
  const [dirty, setDirty] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [note, setNote] = useState('')
  const [dim, setDim] = useState<Dim>('segment'); const [val, setVal] = useState(''); const [pickFsli, setPickFsli] = useState('')
  const [file, setFile] = useState<File | null>(null); const [check, setCheck] = useState<any>(null)

  const load = useCallback(async () => {
    try {
      const [e, f, a, s] = await Promise.all([api(`/api/orgs/${orgId}/r/entities?limit=500`), api(`/api/orgs/${orgId}/r/fslis?limit=500`),
        api(`/api/orgs/${orgId}/r/accounts?limit=500`), api(`/api/orgs/${orgId}/scope?fy=${fy}`)])
      setEntities(e.rows); setFslis(f.rows); setAccounts(a.rows); setOn(new Set(s.cells.map((c: any) => c.entity_id + '|' + c.fsli_id)))
      setAccOn(new Set(s.accounts)); setApproval(s.approval); setDirty(false); setErr('')
    } catch (x: any) { setErr(x.message) }
  }, [orgId, fy])
  useEffect(() => { load() }, [load])

  const edit = (fn: (s: Set<string>) => void) => { if (!canEdit) return; setOn(s => { const n = new Set(s); fn(n); return n }); setDirty(true) }
  const toggle = (k: string) => edit(n => { n.has(k) ? n.delete(k) : n.add(k) })
  const setMany = (keys: string[]) => edit(n => { const all = keys.every(k => n.has(k)); keys.forEach(k => all ? n.delete(k) : n.add(k)) })
  const values = useMemo(() => [...new Set(entities.map(e => e[dim]).filter(Boolean))].sort(), [entities, dim])
  const inScopeFslis = useMemo(() => new Set([...on].map(k => k.split('|')[1])), [on])
  const scopedAccounts = accounts.filter(a => a.fsli_id && inScopeFslis.has(a.fsli_id))

  function addGroup () {
    const ents = entities.filter(e => e[dim] === val); const fs = pickFsli ? fslis.filter(f => f.id === pickFsli) : fslis
    edit(n => ents.forEach(e => fs.forEach(f => n.add(e.id + '|' + f.id))))
  }
  async function save () {
    setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/scope`, { method: 'PUT', json: { fy, cells: [...on].map(k => { const [entity_id, fsli_id] = k.split('|'); return { entity_id, fsli_id } }), accounts: [...accOn] } }); await load() }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  async function act (action: string) {
    setBusy(true); setErr('')
    try { const d = await api(`/api/orgs/${orgId}/scope`, { method: 'POST', json: { fy, action, note: note || undefined } }); setApproval(d.approval) }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  async function upload (mode: 'preview' | 'commit') {
    if (!file) return
    setBusy(true); setErr('')
    const form = new FormData(); form.set('kind', 'scoping'); form.set('mode', mode); form.set('fy', String(fy)); form.set('file', file)
    try { const d = await api(`/api/orgs/${orgId}/imports`, { method: 'POST', body: form }); setCheck(d); if (mode === 'commit') { setFile(null); await load() } }
    catch (x: any) { setErr(x.message); if (x.body?.detail) setCheck(x.body.detail) } finally { setBusy(false) }
  }

  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row"><h2 style={{ margin: 0 }}>Scoping summary</h2><span className={'badge ' + approval.status}>{LABEL[approval.status as keyof typeof LABEL]}</span>
          {approval.sod_waived && <span className="badge warning">SoD waived</span>}</div>
        <div className="row"><button className="btn sm" onClick={() => setFy(fy - 1)} aria-label="Previous year">‹</button><b>FY{fy}</b><button className="btn sm" onClick={() => setFy(fy + 1)} aria-label="Next year">›</button></div>
      </div>
      <p className="small muted">{on.size} FSLI × entity in scope · {accOn.size} accounts. No financial data is held. Gaps against the RCM show under the Governance Centre.</p>

      {!entities.length || !fslis.length ? <p className="muted">Load the group structure and the FSLI matrix under Master data first.</p> : <>
        {canEdit && <div className="row">
          <span className="small">Add every entity in</span>
          <select id="scope-dim" value={dim} onChange={e => { setDim(e.target.value as Dim); setVal('') }} style={{ width: 120 }}><option value="segment">segment</option><option value="region">region</option><option value="country">country</option></select>
          <select id="scope-val" value={val} onChange={e => setVal(e.target.value)} style={{ width: 180 }}><option value="">choose…</option>{values.map(v => <option key={v}>{v}</option>)}</select>
          <span className="small">for</span>
          <select id="scope-fsli" value={pickFsli} onChange={e => setPickFsli(e.target.value)} style={{ width: 200 }}><option value="">every FSLI</option>{fslis.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <button className="btn sm" disabled={!val} onClick={addGroup}>Add</button>
        </div>}
        <div className="table-wrap"><table>
          <thead><tr><th>FSLI <span className="muted small">(click a heading to tick the row or column)</span></th>{entities.map(e => <th key={e.id} title={`${e.name} · ${e.segment ?? ''}`}
            style={{ cursor: canEdit ? 'pointer' : undefined }} onClick={() => setMany(fslis.map(f => e.id + '|' + f.id))}>{e.code}<div className="small muted" style={{ fontWeight: 400 }}>{e.segment ?? ''}</div></th>)}</tr></thead>
          <tbody>{fslis.map(f => <tr key={f.id}><td style={{ cursor: canEdit ? 'pointer' : undefined }} onClick={() => setMany(entities.map(e => e.id + '|' + f.id))}>{f.name}</td>
            {entities.map(e => { const k = e.id + '|' + f.id
              return <td key={k} style={{ textAlign: 'center' }}><input type="checkbox" aria-label={`${f.name} at ${e.name}`} checked={on.has(k)} onChange={() => toggle(k)} disabled={!canEdit} /></td> })}</tr>)}
          </tbody></table></div>
        {scopedAccounts.length > 0 && <details>
          <summary className="small" style={{ cursor: 'pointer' }}>Accounts in scope ({accOn.size} of {scopedAccounts.length} under the FSLIs in scope)</summary>
          <div className="grid cols-3" style={{ marginTop: 10 }}>{scopedAccounts.map(a => <label key={a.id} className="row small">
            <input type="checkbox" checked={accOn.has(a.id)} disabled={!canEdit} onChange={() => { setAccOn(s => { const n = new Set(s); n.has(a.id) ? n.delete(a.id) : n.add(a.id); return n }); setDirty(true) }} />
            {a.number} {a.name}</label>)}</div>
        </details>}
      </>}

      {err && <div className="notice bad">{err}</div>}
      {canEdit && <div className="row">
        <button className="btn primary" disabled={!dirty || busy} onClick={save}>Save the scope</button>
        {approval.status === 'draft' && !dirty && on.size > 0 && <button className="btn" disabled={busy} onClick={() => act('submit')}>Send for review</button>}
        {approval.status === 'in_review' && <><input id="scope-note" style={{ maxWidth: 260 }} placeholder="Note (needed to send back)" value={note} onChange={e => setNote(e.target.value)} />
          <button className="btn primary" disabled={busy} onClick={() => act('approve')}>Approve and publish</button><button className="btn" disabled={busy} onClick={() => act('reject')}>Send back</button></>}
        {approval.status === 'approved' && <button className="btn" disabled={busy} onClick={() => act('reopen')}>Reopen</button>}
      </div>}

      {canEdit && <details>
        <summary className="small" style={{ cursor: 'pointer' }}>Load the scope from a file</summary>
        <div className="stack" style={{ marginTop: 10 }}>
          <p className="small muted">Columns: Entity (or Segment, Region, Country), FSLI and/or Account, and optionally In scope (Y/N). From Excel, or a table copied out of a PowerPoint into Excel. It replaces FY{fy}’s scope.</p>
          <div className="row"><input id="scope-file" type="file" accept=".xlsx,.xlsm,.xls,.csv" onChange={e => { setFile(e.target.files?.[0] ?? null); setCheck(null) }} style={{ maxWidth: 320 }} />
            <button className="btn sm" disabled={!file || busy} onClick={() => upload('preview')}>Check the file</button>
            <button className="btn sm primary" disabled={!file || busy || !check || check.errors?.length > 0} onClick={() => upload('commit')}>Load it</button></div>
          {check && <div className={'notice ' + (check.errors?.length ? 'bad' : '')}>{check.rows} rows → {check.cells} FSLI × entity and {check.accounts} accounts in scope.
            {check.errors?.length > 0 && <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{check.errors.slice(0, 10).map((x: any, i: number) => <li key={i}>{x.row ? `Row ${x.row}: ` : ''}{x.message}</li>)}</ul>}</div>}
        </div>
      </details>}
    </section>
  )
}
