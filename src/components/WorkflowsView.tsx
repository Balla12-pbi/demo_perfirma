'use client'
// Control workflows: one line per control, so a company can create them in stages.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { LABEL } from '@/lib/domain/workflow'
import { recordPath } from '@/lib/domain/navigation'

// An automated control is not a workflow: it is documented on its own page in IT dependencies.
const automatedPage = (r: any) => r.nature === 'automated' && r.automated?.length ? r.automated[0] as { id: string, ref: string } : null

export function WorkflowsView ({ orgId }: { orgId: string }) {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [filter, setFilter] = useState('')
  useEffect(() => { api(`/api/orgs/${orgId}/rcm`).then(d => setRows(d.controls.filter((c: any) => c.status === 'active'))).catch(e => setErr(e.message)) }, [orgId])
  const list = useMemo(() => (rows ?? []).filter(r => (!filter || (filter === 'none' ? !r.workflow : r.workflow === filter))
    && (!q || JSON.stringify([r.control_ref, r.name, r.owner, r.process, r.segment]).toLowerCase().includes(q.toLowerCase()))), [rows, q, filter])
  const made = (rows ?? []).filter(r => r.workflow).length
  return (
    <div className="stack">
      <div className="top"><div><div className="small"><Link href={`/app/${orgId}/controls`}>← Controls</Link></div><h1>Control workflows</h1><p className="lead">{made} of {(rows ?? []).length} controls have a workflow. Open a control to draft its workflow from the RCM.</p></div></div>
      <div className="row"><input id="search" style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        <select id="filter" aria-label="Status" style={{ maxWidth: 200 }} value={filter} onChange={e => setFilter(e.target.value)}><option value="">Every status</option><option value="none">Not created</option>{Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      {err && <div className="notice bad">{err}</div>}
      <div className="table-wrap"><table>
        <thead><tr><th>Control ID</th><th>Control</th><th>Owner</th><th>Process</th><th>Segment</th><th className="num">Minutes each run</th><th>Workflow</th></tr></thead>
        <tbody>{list.map(r => <tr key={r.id}><td><Link href={`/app/${orgId}/workflow/${r.id}`}>{r.control_ref}</Link></td><td>{r.name}</td><td>{r.owner ?? <span className="muted">–</span>}</td><td>{r.process ?? <span className="muted">–</span>}</td><td>{r.segment ?? <span className="muted">–</span>}</td>
          <td className="num">{r.workflow_minutes ?? '–'}</td><td>{automatedPage(r) ? <Link href={`/app/${orgId}${recordPath('automated-controls', automatedPage(r)!.id)}`}>Automated: {automatedPage(r)!.ref} in IT dependencies ›</Link> : r.workflow ? <span className={'badge ' + r.workflow}>{LABEL[r.workflow as keyof typeof LABEL]}</span> : <span className="muted">Not created</span>}</td></tr>)}
          {rows && !list.length && <tr><td colSpan={7} className="muted">Nothing here. Load the RCM extract under Master data.</td></tr>}
          {!rows && !err && <tr><td colSpan={7} className="muted">Loading…</td></tr>}</tbody>
      </table></div>
    </div>
  )
}
