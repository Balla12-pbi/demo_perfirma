'use client'
// Any inventory, from its entry in the registry: a searchable list, a form to
// add or change a record, and the approval actions the user may take.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { BY_LABEL, hiddenFields, isLocked, resource as find, listFields, type Field, type FieldBy, type ListSource } from '@/lib/domain/resources'
import { LABEL, type Action } from '@/lib/domain/workflow'
import { recordPath } from '@/lib/domain/navigation'
import { RecordHistory } from './LogsView'
import { reviewKindOf } from '@/lib/domain/review'
import { ReviewPanel } from './ReviewPanel'
import { InventoryUpload } from './InventoryUpload'
import { canUpload } from '@/lib/domain/inventoryUpload'

type Row = Record<string, any> & { id: string }
const ACTION_LABEL: Record<Action, string> = { submit: 'Send for review', approve: 'Approve', reject: 'Send back', reopen: 'Reopen', archive: 'Retire (no longer in use)' }
const DATA_FIELD = { field: '', key: false, definition: '', type: 'raw', source: '', controls: '' }

// The records a reference field can point at, by their label.
function useRefs (orgId: string, r: NonNullable<ReturnType<typeof find>>) {
  const [refs, setRefs] = useState<Record<string, { id: string, label: string }[]>>({})
  useEffect(() => {
    const wanted = [...new Set(r.fields.filter(f => f.type === 'ref').map(f => f.ref!))]
    Promise.all(wanted.map(async key => {
      const target = find(key)!
      const d = await api(`/api/orgs/${orgId}/r/${key}?limit=500`).catch(() => ({ rows: [] }))
      return [key, d.rows.map((x: Row) => ({ id: x.id, label: [x[target.keyField] !== x[target.labelField] ? x[target.keyField] : null, x[target.labelField]].filter(Boolean).join(' · ') }))] as const
    })).then(pairs => setRefs(Object.fromEntries(pairs)))
  }, [orgId, r])
  return refs
}

type Views = { views: Record<string, { hidden?: string[] }>, available: boolean, can_choose: boolean }
// Which fields this company hides, per kind of record; empty until loaded (or before migration 0016).
function useFieldViews (orgId: string) {
  const [v, setV] = useState<Views>({ views: {}, available: false, can_choose: false })
  const load = useCallback(() => api(`/api/orgs/${orgId}/field-views`).then(setV).catch(() => {}), [orgId])
  useEffect(() => { load() }, [load])
  return { ...v, reload: load }
}
// Lists from master data: the segments in the group structure, the teams in the directory.
function useLists (orgId: string, r: NonNullable<ReturnType<typeof find>>) {
  const [lists, setLists] = useState<Record<ListSource, string[]>>({ segments: [], teams: [] })
  useEffect(() => {
    const want = new Set(r.fields.flatMap(f => [typeof f.choices === 'string' ? f.choices : null, f.suggest ?? null]).filter(Boolean) as ListSource[])
    const distinct = (rows: Row[], k: string) => [...new Set(rows.map(x => String(x[k] ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
    if (want.has('segments')) api(`/api/orgs/${orgId}/r/entities?limit=500`).then(d => setLists(s => ({ ...s, segments: distinct(d.rows, 'segment') }))).catch(() => {})
    if (want.has('teams')) api(`/api/orgs/${orgId}/r/people?limit=500`).then(d => setLists(s => ({ ...s, teams: distinct(d.rows, 'team') }))).catch(() => {})
  }, [orgId, r])
  return lists
}

/** One record as a page of its own: its fields, what it connects to, and who confirms what. */
export function RecordPage ({ orgId, resourceKey, id, canWrite, backHref, backLabel }: { orgId: string, resourceKey: string, id: string, canWrite: boolean, backHref: string, backLabel: string }) {
  const r = find(resourceKey)!
  const base = `/api/orgs/${orgId}/r/${r.key}`
  const refs = useRefs(orgId, r); const router = useRouter(); const fv = useFieldViews(orgId); const lists = useLists(orgId, r)
  const [choose, setChoose] = useState(false)
  const [open, setOpen] = useState<{ row: Row, actions: { action: Action, waived?: boolean }[], links?: any } | null>(null); const [err, setErr] = useState('')
  const load = useCallback(async () => { try { const d = await api(`${base}/${id}`); setOpen({ row: d.row, actions: d.actions, links: d.links }) } catch (e: any) { setErr(e.message) } }, [base, id])
  useEffect(() => { load() }, [load])
  const back = <div className="small"><Link href={backHref}>← {backLabel}</Link></div>
  if (!open) return <div className="stack">{back}<p className="muted">{err || 'Loading…'}</p></div>
  return <div className="stack"><div className="row" style={{ justifyContent: 'space-between' }}>{back}{fv.can_choose && <button type="button" className="btn sm" onClick={() => setChoose(true)}>Choose fields</button>}</div>
    {choose && <FieldChooser orgId={orgId} r={r} views={fv.views} onClose={() => setChoose(false)} onSaved={() => { fv.reload(); setChoose(false) }} />}
    <Editor key={open.row.id + open.row.status} asPage r={r} base={base} row={open.row} actions={open.actions} links={open.links} orgId={orgId} refs={refs} canWrite={canWrite} page={null} hidden={hiddenFields(r, fv.views)} lists={lists}
      onClose={() => router.push(backHref)} onSaved={async row => { if (row) await load(); else router.push(backHref) }} />
    <RecordHistory orgId={orgId} recordId={id} /></div>
}

export function ResourceView ({ orgId, resourceKey, canWrite, embedded }: { orgId: string, resourceKey: string, canWrite: boolean, embedded?: boolean }) {
  const r = find(resourceKey)!
  const base = `/api/orgs/${orgId}/r/${r.key}`; const router = useRouter()
  const [rows, setRows] = useState<Row[]>([]); const [total, setTotal] = useState(0)
  const [q, setQ] = useState(''); const [status, setStatus] = useState('')
  const [open, setOpen] = useState<{ row: Row | null, actions: { action: Action, waived?: boolean }[], links?: any } | null>(null)
  const refs = useRefs(orgId, r)
  const [err, setErr] = useState('')
  const fv = useFieldViews(orgId); const lists = useLists(orgId, r); const [choose, setChoose] = useState(false); const [upload, setUpload] = useState(false)
  const hidden = useMemo(() => hiddenFields(r, fv.views), [r, fv.views])

  const load = useCallback(async () => {
    const u = new URLSearchParams({ limit: '200' }); if (q) u.set('q', q); if (status) u.set('status', status)
    try { const d = await api(`${base}?${u}`); setRows(d.rows); setTotal(d.total); setErr('') } catch (e: any) { setErr(e.message) }
  }, [base, q, status])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])

  const show = (f: Field, v: any) => {
    if (v === null || v === undefined || v === '') return <span className="muted">–</span>
    if (f.type === 'boolean') return v ? 'Yes' : 'No'
    if (f.type === 'ref') return refs[f.ref!]?.find(x => x.id === v)?.label ?? <span className="muted">…</span>
    if (f.type === 'json') return <span className="muted">{Array.isArray(v) ? `${v.length} items` : 'set'}</span>
    if (f.type === 'select') return String(v).replace(/_/g, ' ')
    return String(v)
  }

  async function openRow (row: Row | null) {
    // A control workflow is a page of its own.
    if (row && r.key === 'control-workflows') { router.push(`/app/${orgId}/workflow/${row.control_id}`); return }
    if (!row) { setOpen({ row: null, actions: [] }); return }
    // An IT system or dependency is a page of its own too.
    if (reviewKindOf(r.key)) { router.push(`/app/${orgId}${recordPath(r.key, row.id)}`); return }
    const d = await api(`${base}/${row.id}`); setOpen({ row: d.row, actions: d.actions, links: d.links })
  }

  const cols = useMemo(() => listFields(r).filter(f => !hidden.has(f.name)), [r, hidden])
  return (
    <div className="stack">
      <div className="top">
        <div>{embedded ? <h2 style={{ margin: 0 }}>{r.label}</h2> : <><h1>{r.label}</h1><p className="lead">{total} {total === 1 ? r.singular : r.plural ?? r.label.toLowerCase()}{r.workflow ? '. Each is approved by someone other than the person who prepared it.' : '.'}</p></>}</div>
        <div className="row" style={{ gap: 8 }}>{fv.can_choose && <button type="button" className="btn" onClick={() => setChoose(true)}>Choose fields</button>}
          {canWrite && canUpload(r.key) && <button type="button" className="btn" onClick={() => setUpload(u => !u)}>Upload your inventory</button>}
          {canWrite && <button className="btn primary" onClick={() => openRow(null)}>Add {r.singular}</button>}</div>
      </div>
      {upload && <InventoryUpload orgId={orgId} r={r} onClose={() => setUpload(false)} onDone={load} />}
      {choose && <FieldChooser orgId={orgId} r={r} views={fv.views} onClose={() => setChoose(false)} onSaved={() => { fv.reload(); setChoose(false) }} />}
      <div className="row">
        <input id="search" style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        {r.workflow && <select id="status" style={{ maxWidth: 180 }} value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Every status</option>{Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
      </div>
      {err && <div className="notice bad">{err}</div>}
      <div className="table-wrap">
        <table>
          <thead><tr>{cols.map(f => <th key={f.name}>{f.label}</th>)}{r.workflow && <th>Status</th>}</tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="click" onClick={() => openRow(row)}>
                {cols.map(f => <td key={f.name}>{show(f, row[f.name])}</td>)}
                {r.workflow && <td><span className={'badge ' + row.status}>{LABEL[row.status as keyof typeof LABEL]}</span>{row.sod_waived && <span className="badge warning" style={{ marginLeft: 6 }}>SoD waived</span>}</td>}
              </tr>))}
            {!rows.length && <tr><td colSpan={cols.length + 1} className="muted">Nothing here yet{canWrite ? `. Add the first ${r.singular}.` : '.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {r.note && <p className="small muted" style={{ margin: 0 }}>{r.note}</p>}
      {open && <Editor key={open.row ? open.row.id + open.row.status : 'new'} r={r} base={base} row={open.row} actions={open.actions} links={open.links} orgId={orgId} refs={refs} canWrite={canWrite} hidden={hidden} lists={lists}
        page={open.row && r.key === 'controls' ? `/app/${orgId}/workflow/${open.row.id}` : null}
        onClose={() => setOpen(null)} onSaved={async (row) => { await load(); if (row) await openRow(row); else setOpen(null) }} />}
    </div>
  )
}

// What this record connects to, pulled from the other inventories.
function LinkedPanel ({ links, orgId }: { links: any, orgId: string }) {
  const groups: [string, { id?: string, ref: string, name: string, href?: string }[]][] = [['Used in controls', links.controls ?? []], ['Reports', links.reports ?? []], ['Interfaces', links.interfaces ?? []], ['Automated controls', links.automated ?? []], ['BOTs', links.bots ?? []]]
  if (!groups.some(([, l]) => l.length)) return links.controls ? <p className="notice warn small" style={{ margin: 0 }}>Not linked to any control yet. Link it from the control’s page.</p> : null
  return <div className="notice stack" style={{ gap: 8 }}>{groups.filter(([, l]) => l.length).map(([label, l]) => <div key={label}><b className="small">{label} ({l.length})</b>
    <div className="row small" style={{ gap: 8, marginTop: 4 }}>{l.map(x => x.href && x.id ? <a key={x.id} href={`/app/${orgId}${x.href}`} title={x.name}>{x.ref}</a> : <span key={x.ref} title={x.name}>{x.ref}</span>)}</div></div>)}</div>
}

// The fields of a report, interface or automated control: key ones are completed, others left grey.
function DataFields ({ label, rows, disabled, onChange, ai = false }: { label: string, rows: any[], disabled: boolean, onChange: (v: any[]) => void, ai?: boolean }) {
  const set = (i: number, k: string, v: unknown) => onChange(rows.map((r, j) => j === i ? { ...r, [k]: v } : r))
  const kinds: [string, string][] = ai ? [['input', 'Input'], ['output', 'Output'], ['config', 'Configuration']] : [['raw', 'Raw'], ['calculated', 'Calculated'], ['system', 'System (added at run time)']]
  return <div className="stack" style={{ gap: 6 }}><span className="small muted">{label}: key means a control relies on it. Controls: one per line or separated by “;”, starting with the reference, for example “GL-02 new accounts approved”.</span>
    <div className="table-wrap"><table className="small"><thead><tr><th>{ai ? 'Item' : 'Field'}</th><th>Key</th><th>Definition</th><th>Type</th><th>{ai ? 'Source' : 'Table'}</th><th>System</th><th>External</th><th>Controls over it</th><th /></tr></thead><tbody>
      {rows.map((x, i) => <tr key={i}><td><input aria-label="Field" value={x.field ?? ''} disabled={disabled} onChange={e => set(i, 'field', e.target.value)} /></td>
        <td><input aria-label="Key" type="checkbox" checked={!!x.key} disabled={disabled} onChange={e => set(i, 'key', e.target.checked)} /></td>
        {(['definition'] as const).map(k => <td key={k}><input aria-label="Definition" value={x[k] ?? ''} disabled={disabled || !x.key} onChange={e => set(i, k, e.target.value)} /></td>)}
        <td><select aria-label="Type" value={x.type ?? kinds[0][0]} disabled={disabled || !x.key} onChange={e => set(i, 'type', e.target.value)}>{kinds.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
        <td><input aria-label="Source" value={x.source ?? ''} disabled={disabled || !x.key} onChange={e => set(i, 'source', e.target.value)} /></td>
        <td><input aria-label="System" value={x.system ?? ''} placeholder={ai ? '' : 'Source system'} disabled={disabled || !x.key} onChange={e => set(i, 'system', e.target.value)} /></td>
        <td><input aria-label="External" type="checkbox" checked={!!x.external} disabled={disabled || !x.key} onChange={e => set(i, 'external', e.target.checked)} /></td>
        <td><input aria-label="Controls" value={x.controls ?? ''} disabled={disabled || !x.key} onChange={e => set(i, 'controls', e.target.value)} /></td>
        <td>{!disabled && <button type="button" className="btn sm" onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</button>}</td></tr>)}
      {!rows.length && <tr><td colSpan={9} className="muted">No {ai ? 'items' : 'fields'} yet.</td></tr>}
    </tbody></table></div>
    {!disabled && <div><button type="button" className="btn sm" onClick={() => onChange([...rows, { ...DATA_FIELD, ...(ai ? { type: 'input' } : {}) }])}>{ai ? 'Add an item' : 'Add a field'}</button></div>}</div>
}

function Editor ({ r, base, row, actions, links, orgId, refs, canWrite, page, asPage, hidden, lists, onClose, onSaved }: {
  r: NonNullable<ReturnType<typeof find>>, base: string, row: Row | null, actions: { action: Action, waived?: boolean }[], page: string | null, links?: any, orgId: string,
  refs: Record<string, { id: string, label: string }[]>, canWrite: boolean, asPage?: boolean, hidden: Set<string>, lists: Record<ListSource, string[]>, onClose: () => void, onSaved: (row: Row | null) => Promise<void>
}) {
  const [values, setValues] = useState<Record<string, any>>(() => Object.fromEntries(r.fields.map(f => [f.name,
    f.type === 'datafields' ? (row?.[f.name] ?? [])
      : f.type === 'json' ? JSON.stringify(row?.[f.name] ?? (f.name === 'graph' ? { nodes: [], edges: [], lanes: [] } : []), null, 2)
      : f.type === 'boolean' ? !!row?.[f.name] : row?.[f.name] ?? ''])))
  const [note, setNote] = useState(''); const [err, setErr] = useState<string>(''); const [busy, setBusy] = useState(false)
  const set = (k: string, v: any) => setValues(s => ({ ...s, [k]: v }))
  const reviewKind = reviewKindOf(r.key)
  // Records reviewed in three parts show each party's fields together, in the order they fill them in.
  type Group = [FieldBy | null, Field[]]
  const shownFields = r.fields.filter(f => !hidden.has(f.name))
  const split: Group[] = [[null, shownFields.filter(f => !f.by)], ...(['owner', 'it', 'compliance'] as const).map((b): Group => [b, shownFields.filter(f => f.by === b)])]
  const groups: Group[] = r.fields.some(f => f.by) ? split.filter(g => g[1].length) : [[null, shownFields]]
  const options = (f: Field) => typeof f.choices === 'string' ? lists[f.choices] : f.choices ?? []
  const personOf = (k: string) => { const f = r.fields.find(x => x.name === k); return f && values[k] ? (refs[f.ref!] ?? []).find(o => o.id === values[k])?.label ?? null : null }
  // For an IT record, sending for review and approving happen through its three parts.
  const shown = reviewKind ? actions.filter(a => a.action !== 'submit' && a.action !== 'approve') : actions

  async function save (e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      const body: Record<string, any> = {}
      for (const f of r.fields) {
        let v = values[f.name]
        if (f.type === 'json') { try { v = JSON.parse(v || 'null') ?? [] } catch { throw new Error(`${f.label} is not valid JSON.`) } }
        if (f.type === 'number') v = v === '' ? null : Number(v)
        // A field greyed out by another answer is not sent.
        if (row && f.when && values[f.when.field] !== f.when.is) continue
        if (row && JSON.stringify(v ?? null) === JSON.stringify(row[f.name] ?? (f.type === 'boolean' ? false : null))) continue
        body[f.name] = v
      }
      const d = row ? await (Object.keys(body).length ? api(`${base}/${row.id}`, { method: 'PATCH', json: body }) : Promise.resolve({ row }))
        : await api(base, { method: 'POST', json: body })
      await onSaved(d.row)
    } catch (e: any) { setErr(e.body?.fields ? Object.values(e.body.fields).flat().join(' ') : e.message) } finally { setBusy(false) }
  }
  async function act (action: Action) {
    setBusy(true); setErr('')
    try { const d = await api(`${base}/${row!.id}/transition`, { method: 'POST', json: { action, note: note || undefined } }); await onSaved(d.row) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function remove () {
    setBusy(true); setErr('')
    try { await api(`${base}/${row!.id}`, { method: 'DELETE' }); await onSaved(null) } catch (e: any) { setErr(e.message); setBusy(false) }
  }

  return (
    <>
      {!asPage && <div className="scrim" onClick={onClose} />}
      <aside className={asPage ? 'card record-page' : 'drawer'} aria-label={row ? `Edit ${r.singular}` : `Add ${r.singular}`}>
        <form className="stack" onSubmit={save}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            {asPage ? <h1 style={{ margin: 0 }}>{row?.ref && row.ref !== row[r.labelField] ? `${row.ref} · ` : ''}{row?.[r.labelField] ?? r.singular}</h1> : <h2 style={{ margin: 0 }}>{row ? row[r.labelField] ?? r.singular : `New ${r.singular}`}</h2>}
            {!asPage && <button type="button" className="btn sm" onClick={onClose}>Close</button>}
          </div>
          {page && <a className="btn" href={page}>Open its workflow page →</a>}
          {row && r.workflow && <div className="row"><span className={'badge ' + row.status}>{LABEL[row.status as keyof typeof LABEL]}</span>
            {row.sod_waived && <span className="badge warning">SoD waived</span>}{row.review_note && <span className="small muted">“{row.review_note}”</span>}</div>}
          {links && <LinkedPanel links={links} orgId={orgId} />}
          {groups.map(([by, fields]) => { const body = fields.map((f, i) => { const off = !!f.when && values[f.when.field] !== f.when.is; const fieldOff = !canWrite || off; return (
            <div key={f.name} style={off ? { opacity: 0.5 } : undefined} className="stack">
            {f.section && f.section !== fields[i - 1]?.section && <h3 style={{ margin: '10px 0 0' }}>{f.section}</h3>}
            {f.type === 'datafields' ? <DataFields label={f.label} rows={values[f.name] ?? []} disabled={fieldOff} onChange={v => set(f.name, v)} ai={r.key === 'ai-uses'} /> :
            <label className="field">{f.label}{f.required ? ' *' : ''}
              {f.type === 'boolean' ? <input id={f.name} type="checkbox" checked={!!values[f.name]} onChange={e => set(f.name, e.target.checked)} disabled={fieldOff} />
                : f.type === 'select' ? <select id={f.name} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} disabled={fieldOff}>
                  <option value="">–</option>{f.options!.map(o => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}</select>
                  : f.type === 'ref' ? <select id={f.name} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} disabled={fieldOff}>
                    <option value="">–</option>{(refs[f.ref!] ?? []).map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
                    : f.choices ? <select id={f.name} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} disabled={fieldOff}>
                      <option value="">{options(f).length ? '–' : typeof f.choices === 'string' ? `None in master data yet` : '–'}</option>
                      {values[f.name] && !options(f).includes(values[f.name]) && <option value={values[f.name]}>{values[f.name]} (not on the list)</option>}
                      {options(f).map(o => <option key={o} value={o}>{o}</option>)}</select>
                    : f.suggest ? <><input id={f.name} list={`${f.name}-list`} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} disabled={fieldOff} />
                      <datalist id={`${f.name}-list`}>{lists[f.suggest].map(o => <option key={o} value={o} />)}</datalist></>
                    : f.type === 'textarea' || f.type === 'json' ? <textarea id={f.name} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} disabled={fieldOff}
                      style={f.type === 'json' ? { fontFamily: 'var(--mono)', fontSize: 12.5, minHeight: 140 } : undefined} />
                      : <input id={f.name} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} value={values[f.name] ?? ''} onChange={e => set(f.name, e.target.value)}
                        required={f.required} disabled={fieldOff} placeholder={f.type === 'url' ? 'https://… (a SharePoint, Drive or web link)' : undefined} />}
            </label>}
            </div>) })
            if (!by) return <div key="all" className="stack">{body}</div>
            const who = by === 'owner' ? personOf('business_owner_person_id') : by === 'it' ? personOf('owner_person_id') ?? personOf('it_owner_person_id') : null
            return <section key={by} className={'who-part ' + by} aria-label={`Filled in by ${BY_LABEL[by].title}`}>
              <header><span className="who-n">{(['owner', 'it', 'compliance'] as const).indexOf(by) + 1}</span>
                <div><b>{BY_LABEL[by].title}{who ? ` · ${who}` : ''}</b><span>{BY_LABEL[by].what}</span></div></header>
              <div className="stack">{body}</div></section> })}
          {err && <div className="notice bad">{err}</div>}
          {canWrite && <div className="row"><button className="btn primary" disabled={busy}>{row ? 'Save changes' : `Add ${r.singular}`}</button>
            {row && <button type="button" className="btn danger" disabled={busy} onClick={remove}>Delete</button>}</div>}
          {row && r.workflow && row.status === 'approved' && canWrite && <p className="small muted">Saving a change to an approved record sends it back to draft for a new review.</p>}
        </form>
        {row && reviewKind && canWrite && <ReviewPanel orgId={orgId} kind={reviewKind} id={row.id} onChanged={() => { void onSaved(row) }} />}
        {row && r.workflow && shown.length > 0 && (
          <div className="stack" style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
            <h3>{reviewKind ? 'Send back or reopen' : 'Approval'}</h3>
            {shown.some(a => a.action === 'reject') && <label className="field">Note (needed to send back)<input id="review-note" value={note} onChange={e => setNote(e.target.value)} /></label>}
            <div className="row">{shown.map(a => <button key={a.action} className={'btn' + (a.action === 'approve' ? ' primary' : '')} disabled={busy} onClick={() => act(a.action)}>
              {ACTION_LABEL[a.action]}{a.waived ? ' (SoD waived)' : ''}</button>)}</div>
          </div>)}
      </aside>
    </>
  )
}

// Which fields this company shows on this kind of record. What the platform relies on is always
// shown; the rest can be hidden, keeping their data. Saved for everyone in the company.
function FieldChooser ({ orgId, r, views, onClose, onSaved }: { orgId: string, r: NonNullable<ReturnType<typeof find>>, views: Record<string, { hidden?: string[] }>, onClose: () => void, onSaved: () => void }) {
  const [hide, setHide] = useState<Set<string>>(() => new Set(views[r.key]?.hidden ?? []))
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const fields = r.fields.filter(f => f.type !== 'json')
  const sections = [...new Set(fields.map(f => f.section ?? 'Fields'))]
  const effective = hiddenFields(r, { [r.key]: { hidden: [...hide] } })
  const flip = (n: string) => setHide(s => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x })
  async function save () {
    setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/field-views`, { method: 'PUT', json: { resource: r.key, hidden: [...hide] } }); onSaved() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <>
    <div className="scrim" onClick={onClose} />
    <aside className="drawer fchoose" aria-label={`Choose the fields on ${r.plural ?? r.label}`}>
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Choose the fields on {r.plural ?? r.label.toLowerCase()}</h2><button type="button" className="btn sm" onClick={onClose}>Close</button></div>
      <p className="small muted" style={{ margin: 0 }}>For everyone in your company. Fields marked “Always shown” are the minimum the platform needs to work. A hidden field keeps its data: show it again and the values come back.</p>
      {sections.map(s => <section key={s} className="stack" style={{ gap: 6 }}><h3 className="fchoose-h">{s}</h3>
        <div className="fchoose-grid">{fields.filter(f => (f.section ?? 'Fields') === s).map(f => { const locked = isLocked(r, f); const on = locked || !hide.has(f.name)
          return <label key={f.name} className={'fchoose-item' + (locked ? ' locked' : '')}><span>{f.label}</span>
            {locked ? <small>Always shown</small> : !hide.has(f.name) && effective.has(f.name) ? <small>Hidden with “{r.fields.find(x => x.name === f.when?.field)?.label}”</small> : <span className="fswitch"><input type="checkbox" role="switch" checked={on} onChange={() => flip(f.name)} aria-label={`Show ${f.label}`} /><i aria-hidden="true" /></span>}</label> })}</div></section>)}
      {err && <div className="notice bad small">{err}</div>}
      <div className="row"><button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save for the company'}</button><button type="button" className="btn" onClick={onClose}>Cancel</button>
        <span className="small muted">{hide.size ? `${hide.size} hidden` : 'Every field shown'}</span></div>
    </aside></>
}
