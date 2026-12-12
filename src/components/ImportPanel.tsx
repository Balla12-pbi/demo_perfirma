'use client'
// Load master data: choose the kind, preview what the file would change and
// what is wrong with it, then load it. Blocking errors stop the load.
import { useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'

const KINDS = [
  ['structure', 'Group structure', 'Entity, segment, business unit, region, country. No financial data.'],
  ['fsli_matrix', 'FSLI matrix', 'FSLI × chart of accounts × business process (P, S, Pv). No financial data.'],
  ['directory', 'Active Directory', 'People, teams, managers, who has left.'],
  ['rcm', 'RCM extract', 'Controls from the GRC tool, on one or several tabs. A control needs only a Control ID. Columns for reports, systems and interfaces, and a reports tab, fill the IT landscape. Controls missing from a new extract are marked removed.']
] as const

export function ImportPanel ({ orgId, canLoad }: { orgId: string, canLoad: boolean }) {
  const [kind, setKind] = useState<string>('structure'); const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState('')
  const [history, setHistory] = useState<any[]>([])
  // Removed loads leave the list; they stay in the audit log.
  const loadHistory = () => api(`/api/orgs/${orgId}/imports`).then(d => setHistory(d.imports.filter((h: any) => !h.undone_at))).catch(() => {})
  useEffect(() => { loadHistory() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [removing, setRemoving] = useState<{ load: any, plan: any } | null>(null)
  async function askRemove (load: any) {
    setErr(''); setDone(''); setRemoving({ load, plan: null })
    try { setRemoving({ load, plan: await api(`/api/orgs/${orgId}/imports/${load.id}`) }) } catch (e: any) { setErr(e.message); setRemoving(null) }
  }
  async function confirmRemove () {
    if (!removing) return
    setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/imports/${removing.load.id}`, { method: 'DELETE' }); setDone('Load removed: the data is back as it was before it, and the load is gone from this list (the audit log keeps it).'); setRemoving(null); loadHistory() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  async function send (mode: 'preview' | 'commit') {
    if (!file) return
    setBusy(true); setErr(''); setDone('')
    const form = new FormData(); form.set('kind', kind); form.set('mode', mode); form.set('file', file)
    try {
      const d = await api(`/api/orgs/${orgId}/imports`, { method: 'POST', body: form })
      setResult(d)
      if (mode === 'commit') { setDone(`Loaded ${d.rows} rows: ${d.changes.added} added, ${d.changes.changed} changed, ${d.changes.removed} removed.`); loadHistory() }
    } catch (e: any) { setErr(e.message); if (e.body?.detail) setResult(e.body.detail) } finally { setBusy(false) }
  }

  return (
    <div className="grid cols-2">
      <section className="card stack">
        <h2>Load master data</h2>
        {!canLoad && <div className="notice warn">Master data is loaded by the second line or an administrator.</div>}
        <label className="field">What the file holds
          <select id="kind" value={kind} onChange={e => { setKind(e.target.value); setResult(null) }} disabled={!canLoad}>
            {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <p className="small muted">{KINDS.find(k => k[0] === kind)![2]}</p>
        <label className="field">Excel workbook or CSV (up to 10 MB)
          <input id="file" type="file" accept=".xlsx,.xlsm,.xls,.csv" onChange={e => { setFile(e.target.files?.[0] ?? null); setResult(null) }} disabled={!canLoad} /></label>
        <div className="row">
          <button className="btn" disabled={!file || busy || !canLoad} onClick={() => send('preview')}>Check the file</button>
          <button className="btn primary" disabled={!file || busy || !canLoad || !result || result.errors?.length > 0} onClick={() => send('commit')}>Load it</button>
        </div>
        {err && <div className="notice bad">{err}</div>}
        {done && <div className="notice">{done}</div>}
        {result && <div className="stack">
          <div className="small">Read {result.rows} rows{result.sheet ? ` from “${result.sheet}”` : ''}: <b>{result.changes.added}</b> new, <b>{result.changes.changed}</b> changed, <b>{result.changes.removed}</b> no longer in the file.</div>
          {result.it && <div className="notice small">From this file, Perfirma will suggest to control owners <b>{result.it.systems}</b> IT systems, which are created when an owner confirms them, and draft <b>{result.it.reports}</b> reports, <b>{result.it.interfaces}</b> interfaces, <b>{result.it.automated}</b> automated controls and <b>{result.it.bots}</b> BOTs. Each is linked to its control.</div>}
          {result.errors.length > 0 && <div className="notice bad"><b>{result.errors.length} blocking</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {result.errors.slice(0, 15).map((x: any, i: number) => <li key={i}>{x.row ? `Row ${x.row}: ` : ''}{x.message}</li>)}</ul></div>}
          {result.warnings.length > 0 && <div className="notice warn"><b>{result.warnings.length} to look at</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {result.warnings.slice(0, 10).map((x: any, i: number) => <li key={i}>{x.row ? `Row ${x.row}: ` : ''}{x.message}</li>)}</ul></div>}
        </div>}
      </section>
      <section className="card stack">
        <h2>Loads so far</h2>
        {history.length ? <div className="table-wrap"><table><thead><tr><th>When</th><th>What</th><th className="num">Rows</th><th>Changes</th><th /></tr></thead><tbody>
          {history.map(h => <tr key={h.id}>
            <td>{new Date(h.created_at).toLocaleString()}</td>
            <td>{KINDS.find(k => k[0] === h.kind)?.[1] ?? (h.kind === 'scoping' ? `Scoping FY${h.summary.fiscal_year ?? ''}` : h.kind)}<div className="small muted">{h.file_name}</div></td>
            <td className="num">{h.rows_in}</td>
            <td className="small">{h.summary?.cleared ? `−${h.summary.removed ?? 0} (all cleared)` : h.kind === 'scoping' ? `${h.summary.cells ?? 0} in scope` : `+${h.summary.added ?? 0} · ~${h.summary.changed ?? 0} · −${h.summary.removed ?? 0}`}</td>
            <td><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><a className="btn sm" href={`/api/orgs/${orgId}/imports/${h.id}/file`} title={h.has_file ? `Download ${h.file_name ?? 'the file'}` : 'The file was not kept for loads before downloads were added: this gives what the load changed.'}>{h.has_file ? 'Download' : 'Download changes'}</a>
              {h.removable && <button className="btn sm danger" onClick={() => askRemove(h)} disabled={busy}>Remove</button>}</div></td></tr>)}
        </tbody></table></div> : <p className="muted">Nothing loaded yet. Start with the group structure, then the FSLI matrix, the directory and the RCM.</p>}
        {removing && <div className="notice warn stack">
          <b>Remove the {KINDS.find(k => k[0] === removing.load.kind)?.[1] ?? removing.load.kind} load of {new Date(removing.load.created_at).toLocaleString()}?</b>
          {!removing.plan ? <span>Working out what it would change…</span> : <>
            {removing.plan.effect.length ? <ul style={{ margin: 0, paddingLeft: 18 }}>{removing.plan.effect.map((e: any) => <li key={e.what}>
              {e.deleted > 0 && `${e.deleted} ${e.what} deleted`}{e.deleted > 0 && e.restored > 0 && ', '}{e.restored > 0 && `${e.restored} ${e.what} put back as they were`}</li>)}</ul>
              : <span>Nothing to change: the data already matches how it was before this load.</span>}
            <span className="small">{removing.plan.exact
              ? 'The data goes back to how it was just before this load. Anything changed by hand since, in the same records, goes back too.'
              : 'This load was made before loads kept a copy of what came before, and it was the first of its kind, so removing it clears all of this kind of master data (and what hangs on it, such as scope and coverage lines).'}</span>
            <div className="row"><button className="btn danger" disabled={busy} onClick={confirmRemove}>Remove the load</button><button className="btn" onClick={() => setRemoving(null)}>Keep it</button></div>
          </>}
        </div>}
      </section>
    </div>
  )
}
