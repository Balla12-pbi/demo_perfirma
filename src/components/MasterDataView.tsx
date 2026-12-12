'use client'
// Master data maintenance: one tab per list, each searchable and edited in place,
// with checks across the lists that open the one that needs fixing.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { ResourceView } from './ResourceView'
import { ImportPanel } from './ImportPanel'
import { ClearData } from './ClearData'
import { FiledFslisUpload } from './FiledFslisUpload'

export type Tab = { key: string, label: string, count: number, about: string }
export type Check = { tab: string, label: string, n: number }

export function MasterDataView ({ orgId, tabs, checks, start, canWrite, isAdmin }: { orgId: string, tabs: Tab[], checks: Check[], start: string, canWrite: boolean, isAdmin: boolean }) {
  const [tab, setTab] = useState(start)
  const router = useRouter(); const [busy, startTransition] = useTransition()
  const t = tabs.find(x => x.key === tab)!
  const open = (key: string) => { setTab(key); history.replaceState(null, '', `?tab=${key}`); document.getElementById('md-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const issues = checks.filter(c => c.n > 0).length
  return (
    <div className="md">
      <div className="md-head">
        <div>
          <h1>Master data</h1>
          <p>The lists every centre relies on. Search, add, change or remove a record here; changes show everywhere straight away and go in the audit log.{!canWrite && ' Only the second line and administrators can change master data.'}</p>
        </div>
        <button type="button" className="btn" disabled={busy} onClick={() => startTransition(() => router.refresh())}>{busy ? 'Checking…' : 'Re-run the checks'}</button>
      </div>

      <section aria-label="Checks" className="md-checks">
        <div className="md-checkhead"><b>{issues ? `${issues} ${issues === 1 ? 'thing needs' : 'things need'} attention` : 'Everything checks out'}</b><span>Checked across the lists each time the page opens.</span></div>
        <ul>{checks.map(c => <li key={c.label}>
          {c.tab === 'controls'
            ? <Link href={`/app/${orgId}/controls/inventory`} className={'md-check' + (c.n ? ' bad' : '')}><b>{c.n}</b><span>{c.label}</span></Link>
            : <button type="button" className={'md-check' + (c.n ? ' bad' : '')} onClick={() => open(c.tab)}><b>{c.n}</b><span>{c.label}</span></button>}
        </li>)}</ul>
      </section>

      <div id="md-tabs" className="md-tabs" role="tablist" aria-label="Master data lists">
        {tabs.map(x => <button key={x.key} type="button" role="tab" aria-selected={x.key === tab} className={x.key === tab ? 'on' : ''} onClick={() => open(x.key)}>
          {x.label}<span>{x.count}</span>{checks.some(c => c.tab === x.key && c.n > 0) && <i aria-label="needs attention" />}</button>)}
      </div>
      <section role="tabpanel" aria-label={t.label} className="md-panel">
        <p className="md-about">{t.about}</p>
        {tab === 'filed-fslis' && canWrite && <FiledFslisUpload orgId={orgId} />}
        <ResourceView key={tab} orgId={orgId} resourceKey={tab} canWrite={canWrite} embedded />
      </section>

      <details className="md-bulk">
        <summary><b>Load or replace a whole list from a file</b><span>Group structure, FSLI matrix, Active Directory or the RCM extract, with a preview before anything changes.</span></summary>
        <div className="stack" style={{ paddingTop: 14 }}>
          <ImportPanel orgId={orgId} canLoad={canWrite} />
          {canWrite && <ClearData orgId={orgId} kind="controls" />}
          {isAdmin && <ClearData orgId={orgId} kind="all" />}
        </div>
      </details>
    </div>
  )
}
