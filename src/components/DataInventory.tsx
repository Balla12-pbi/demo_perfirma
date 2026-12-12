'use client'
// The data inventory: the key data controls rely on, gathered from the key fields recorded on reports,
// interfaces, automated controls and AI uses. Where the data lives, what needs attention (including
// definitions that disagree), filters, and each data element with every record that uses it.
import { recordPath } from '@/lib/domain/navigation'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { DATA_ISSUE_LABEL, DATA_KIND_LABEL, DATA_KIND_PATH, dataMatches, lineage, type DatasetSignoff, type DataFilters, type DataIssue, type DataKind, type DataRow } from '@/lib/domain/dataInventory'

export function DataInventory ({ orgId, rows, datasets, canDraft = false }: { orgId: string, rows: DataRow[], datasets: DatasetSignoff | null, canDraft?: boolean }) {
  const [f, setF] = useState<DataFilters>({}); const [open, setOpen] = useState<string | null>(null)
  const list = useMemo(() => rows.filter(r => dataMatches(r, f)), [rows, f])
  const set = (p: Partial<DataFilters>) => setF(x => { const n = { ...x, ...p }; for (const key of Object.keys(n) as (keyof DataFilters)[]) if (!n[key]) delete n[key]; return n })
  const systems = useMemo(() => [...new Set(rows.flatMap(r => r.systems))].sort(), [rows])
  const bySys = useMemo(() => systems.map(s => [s, list.filter(r => r.systems.includes(s)).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 8), [systems, list])
  const max = Math.max(1, ...bySys.map(([, n]) => n))
  const records = new Set(list.flatMap(r => r.uses.map(u => u.id))).size
  const attention = list.filter(r => r.issues.length).length
  const issues = (Object.keys(DATA_ISSUE_LABEL) as DataIssue[]).map(i => [i, rows.filter(r => r.issues.includes(i)).length] as const).filter(([, n]) => n)
  const at = (p: string) => `/app/${orgId}${p}`

  return <div className="fi il di">
    <section className="fi-hero">
      <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></svg></span>
        <div><div className="fi-eye"><Link href={at('/documentation')}>Documentation Centre</Link> · Data architecture</div><h1>Data inventory</h1>
          <p className="small" style={{ margin: '4px 0 0', color: 'var(--ink-2)' }}>The data your controls rely on, from the key fields recorded on reports, interfaces, automated controls and AI uses: where it lives, how it is defined and who relies on it.</p></div></div>
    </section>

    <section className="fi-card" aria-label="At a glance">
      <span className="fi-lbl">At a glance · follows your filters</span>
      <div className="fi-stats">{([['Data elements', list.length, ''], ['Key data', list.filter(r => r.keyField).length, ''], ['Records using them', records, ''], ['Need attention', attention, attention ? 'due' : '']] as const).map(([l, n, t]) =>
        <div key={l}><span className={'fi-orb ' + t}>{n}</span><span>{l}</span></div>)}</div>
    </section>

    <div className="il-grid">
      <section className="fi-card" aria-label="Where the data lives">
        <div className="fi-row"><span className="fi-lbl">Where the data lives</span>{f.system && <button type="button" className="btn sm" onClick={() => set({ system: undefined })}>Show every system</button>}</div>
        {bySys.length ? <ul className="di-bars">{bySys.map(([s, n]) => <li key={s}><button type="button" className={f.system === s ? 'on' : ''} aria-pressed={f.system === s} onClick={() => set({ system: f.system === s ? undefined : s })}>
          <span className="di-sys">{s}</span><span className="di-track"><i style={{ width: `${n / max * 100}%` }} /></span><b>{n}</b></button></li>)}</ul>
          : <p className="small muted">No record using this data says which system it runs in yet.</p>}
        <p className="small muted" style={{ margin: 0 }}>Data elements by the system of the record that uses them. Click a system to see only its data.</p>
      </section>
      <section className="fi-card" aria-label="What needs attention">
        <span className="fi-lbl">What needs attention</span>
        {issues.length ? <ul className="il-issues">{issues.map(([i, n]) => <li key={i}><button type="button" className={f.issue === i ? 'on' : ''} aria-pressed={f.issue === i} onClick={() => set({ issue: f.issue === i ? undefined : i })}><span>{DATA_ISSUE_LABEL[i]}</span><b>{n}</b></button></li>)}</ul>
          : <p className="small muted">{rows.length ? 'Nothing: every data element is defined the same way, with its source and a control.' : 'Nothing yet.'}</p>}
      </section>
    </div>

    <section className="fi-card" aria-label="Filters">
      <div className="fi-row"><span className="fi-lbl">Filter</span><button type="button" className="btn sm" onClick={() => setF({})}>Clear all filters</button></div>
      <div className="fi-filters">
        <label className="fi-fl">Search<input type="search" value={f.text ?? ''} onChange={e => set({ text: e.target.value })} placeholder="Field, definition, record, control" /></label>
        <label className="fi-fl">Used in<select className={f.kind ? 'on' : ''} value={f.kind ?? ''} onChange={e => set({ kind: e.target.value as DataKind })}><option value="">All</option>{(Object.keys(DATA_KIND_LABEL) as DataKind[]).map(k => <option key={k} value={k}>{DATA_KIND_LABEL[k]}</option>)}</select></label>
        <label className="fi-fl">System<select className={f.system ? 'on' : ''} value={f.system ?? ''} onChange={e => set({ system: e.target.value })}><option value="">All</option>{systems.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="fi-fl">Needs<select className={f.issue ? 'on' : ''} value={f.issue ?? ''} onChange={e => set({ issue: e.target.value as DataFilters['issue'] })}><option value="">All</option><option value="any">Anything</option>{(Object.keys(DATA_ISSUE_LABEL) as DataIssue[]).map(i => <option key={i} value={i}>{DATA_ISSUE_LABEL[i]}</option>)}</select></label>
        <label className="fi-fl di-chk"><span>Key data only</span><input type="checkbox" checked={!!f.keyOnly} onChange={e => set({ keyOnly: e.target.checked })} /></label>
      </div>
    </section>

    <section className="fi-card" aria-label="Data elements">
      <div className="fi-row"><span className="fi-lbl">Data elements</span><span className="small muted">{list.length} of {rows.length} shown · open a row for every record that uses it</span></div>
      <div className="table-wrap"><table className="fi-table"><thead><tr><th>Data element</th><th>Definition</th><th>Source</th><th>Used in</th><th>Systems</th><th>Controls</th><th>Needs</th></tr></thead>
        <tbody>{list.map(r => <Fragment key={r.key}><tr>
          <td><button type="button" className="so-exp" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}><span aria-hidden="true">{open === r.key ? '▾' : '▸'}</span><span><b>{r.name}</b>{r.keyField && <small className="di-key">Key</small>}</span></button></td>
          <td className="di-def">{r.definitions.length === 1 ? r.definitions[0] : r.definitions.length ? <span style={{ color: 'var(--bad-ink)' }}>{r.definitions.length} different definitions</span> : '—'}</td>
          <td>{r.sources.length ? r.sources.join(', ') : '—'}</td>
          <td>{r.uses.length} record{r.uses.length === 1 ? '' : 's'}<small className="il-sub">{[...new Set(r.uses.map(u => DATA_KIND_LABEL[u.kind]))].join(', ')}</small></td>
          <td>{r.systems.length ? r.systems.join(', ') : '—'}</td>
          <td>{r.controls.length ? r.controls.map(c => <span key={c} className="il-chip">{c}</span>) : '—'}</td>
          <td>{r.issues.length ? <span className="fi-st due" title={r.issues.map(i => DATA_ISSUE_LABEL[i]).join('\n')}>{r.issues.length === 1 ? DATA_ISSUE_LABEL[r.issues[0]] : `${r.issues.length} things`}</span> : <span className="fi-st ok">Complete</span>}</td></tr>
          {open === r.key && <tr className="so-more"><td colSpan={7}><Lineage r={r} at={at} /><table className="di-uses"><thead><tr><th>Record</th><th>Kind</th><th>System</th><th>Definition there</th><th>Type</th><th>Source there</th></tr></thead>
            <tbody>{r.uses.map((u, i) => <tr key={u.id + i}><td><Link href={at(recordPath(DATA_KIND_PATH[u.kind], u.id))}>{u.ref}</Link> {u.name !== u.ref ? u.name : ''}</td><td>{DATA_KIND_LABEL[u.kind]}</td><td>{u.system ?? '—'}</td>
              <td>{u.definition || <span className="muted">—</span>}</td><td>{u.type || '—'}</td><td>{u.source || '—'}</td></tr>)}</tbody></table></td></tr>}</Fragment>)}
          {!list.length && <tr><td colSpan={7} className="muted">{rows.length ? 'No data element matches these filters.' : 'No key fields are recorded yet. They are added on each report, interface, automated control and AI use, under Data.'}</td></tr>}</tbody></table></div>
    </section>
    {datasets && <section className="fi-card" aria-label="Input datasets">
      <div className="fi-row"><span className="fi-lbl">Input datasets: sign-off</span><Link className="small" href={at('/input_data/datasets')}>Open the input datasets →</Link></div>
      <div className="md3-track" title={`${datasets.approved} of ${datasets.total}`}><span style={{ width: `${datasets.total ? datasets.approved / datasets.total * 100 : 0}%` }} /></div>
      <p className="small" style={{ margin: 0 }}>{datasets.total ? `${datasets.approved} of ${datasets.total} signed off (approved by the 2nd line).` : 'No input datasets recorded yet.'}</p>
      {datasets.waiting.length > 0 && <ul className="di-recs">{datasets.waiting.slice(0, 12).map(w => <li key={w.id}><b>{w.ref}</b><span>{w.name} · <span className="muted">{w.status.replace('_', ' ')}</span></span></li>)}
        {datasets.waiting.length > 12 && <li><span className="muted">and {datasets.waiting.length - 12} more</span></li>}</ul>}
      {canDraft && <DraftDatasets orgId={orgId} />}
    </section>}
  </div>
}

// Each path the data element travels: system, interface, system, then the record and the controls.
function Lineage ({ r, at }: { r: DataRow, at: (p: string) => string }) {
  const paths = lineage(r); if (!paths.length) return null
  return <div className="di-lin" aria-label="Lineage"><b className="small">Lineage</b>
    {paths.map((p, i) => <ol key={i} className="di-path">{p.map((s, j) => <li key={j} className={'di-step ' + s.kind}>
      {s.id && s.kind !== 'system' && s.kind !== 'control' ? <Link href={at(recordPath(DATA_KIND_PATH[s.kind], s.id))}>{s.label}</Link> : s.label}
      <small>{s.kind === 'system' ? 'System' : s.kind === 'control' ? 'Control' : DATA_KIND_LABEL[s.kind]}</small></li>)}</ol>)}</div>
}

type Drafted = { ref: string, name: string, kind: string, controls: number, system: string | null }
const FEEDS: Record<string, string> = { ipe: 'Report', interface: 'Interface', automated_control: 'Automated control', ai_input: 'AI use' }

/** Drafts the input datasets from the reports, interfaces, automated controls and AI uses the controls rely on: shown first, added on request. */
function DraftDatasets ({ orgId }: { orgId: string }) {
  const router = useRouter()
  const [seen, setSeen] = useState<Drafted[] | null>(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const call = async (apply: boolean) => {
    setBusy(true); setMsg('')
    try { const d = await api(`/api/orgs/${orgId}/datasets/draft`, { method: 'POST', json: { apply } })
      if (apply) { setSeen(null); setMsg(`${d.added} input ${d.added === 1 ? 'dataset' : 'datasets'} added as drafts, each linked to the controls that use it as a suggestion.`); router.refresh() } else setSeen(d.drafts) }
    catch (e: any) { setMsg(e.message) } finally { setBusy(false) }
  }
  return <div className="stack" style={{ gap: 8 }}>
    {!seen && <div className="row" style={{ gap: 8 }}><button className="btn" disabled={busy} onClick={() => call(false)}>Draft the input data from the records</button>
      <span className="small muted">From each report, interface, automated control and AI use a control relies on, and so from its IT system.</span></div>}
    {seen && (seen.length ? <>
      <p className="small" style={{ margin: 0 }}><b>{seen.length} input {seen.length === 1 ? 'dataset' : 'datasets'}</b> would be added as drafts. Nothing is saved yet.</p>
      <div className="table-wrap"><table><thead><tr><th>ID</th><th>Dataset</th><th>Comes from</th><th>IT system</th><th>Controls</th></tr></thead><tbody>
        {seen.map(x => <tr key={x.ref}><td>{x.ref}</td><td>{x.name}</td><td>{FEEDS[x.kind] ?? x.kind}</td><td>{x.system ?? <span style={{ color: 'var(--warn)' }}>None recorded</span>}</td><td>{x.controls}</td></tr>)}
      </tbody></table></div>
      <div className="row"><button className="btn primary" disabled={busy} onClick={() => call(true)}>Add them as drafts</button><button className="btn" disabled={busy} onClick={() => setSeen(null)}>Cancel</button></div>
    </> : <p className="small muted" style={{ margin: 0 }}>Every record a control relies on already has its input dataset.</p>)}
    {msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
  </div>
}
