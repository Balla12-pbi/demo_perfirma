import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { canEdit, fiscalYear, isAdmin, isSteward, orgContext } from '@/lib/api/context'
import { centre as findCentre, CENTRES, type CentreKey } from '@/lib/domain/centres'
import { resourcesOf } from '@/lib/domain/resources'
import { ImportPanel } from '@/components/ImportPanel'
import { SettingsPanel } from '@/components/SettingsPanel'
import { ScopePanel } from '@/components/ScopePanel'
import { FlowchartsPanel } from '@/components/FlowchartsPanel'
import { ClearData } from '@/components/ClearData'
import { DeleteCompany } from '@/components/DeleteCompany'
import { YearArchive } from '@/components/YearArchive'
import { OversightOnly } from '@/components/OversightOnly'

// A centre: what it is for, its inventories, and its own tools.
export default async function CentrePage ({ params }: { params: Promise<{ orgId: string, centre: string }> }) {
  const { orgId, centre } = await params
  const moved: Record<string, string> = { rcm: '/controls', control_workflows: '/controls/inventory?show=workflow', it_landscape: '/it-dependencies', service_orgs: '/it-dependencies/service-orgs', ai_controls: '/ai-in-controls' }
  if (moved[centre]) redirect(`/app/${orgId}${moved[centre]}`)
  const ctr = findCentre(centre)
  const c = await orgContext(orgId)
  if (!ctr || !c.centres.includes(ctr.key)) notFound()
  // Settings sit in the Governance Centre, which is for the 2nd line and administrators.
  if (ctr.key === 'settings' && !isSteward(c)) return <OversightOnly orgId={orgId} centre="Governance Centre" />
  // A sub-centre's inventories show inside its parent (control workflows inside RCM).
  const children = CENTRES.filter(x => x.parent === ctr.key && c.centres.includes(x.key))
  const inventories = [...resourcesOf(ctr.key as CentreKey), ...children.flatMap(x => resourcesOf(x.key))]
  // How many records each inventory holds, and how many are still drafts.
  const count = async (table: string, draft: boolean) => {
    let q = c.supabase.from(table).select('*', { count: 'exact', head: true }).eq('org_id', c.org.id)
    if (draft) q = q.eq('status', 'draft')
    return (await q).count ?? 0
  }
  const counts = Object.fromEntries(await Promise.all(inventories.filter(r => r.origin).map(async r => {
    const [total, drafts] = await Promise.all([count(r.table, false), r.workflow ? count(r.table, true) : 0])
    const what = total === 0 ? '0 so far' : `${total} ${total === 1 ? r.singular : r.plural}${drafts ? `, ${drafts} draft${drafts === 1 ? '' : 's'}` : ''}`
    return [r.key, `${r.origin} · ${what}`]
  })))
  return (
    <div className="stack">
      <div className="top"><div>
        <div className="row"><h1>{ctr.name}</h1>{ctr.kind !== 'core' && <span className="badge">Add-on</span>}</div>
        <p className="lead">{ctr.summary}</p>
      </div></div>
      {inventories.length > 0 && <div className="grid cols-3">
        {inventories.map(r => (
          <Link key={r.key} href={`/app/${orgId}/${ctr.key}/${r.key}`} className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
            <h3>{r.label}</h3><p className="small muted" style={{ margin: 0 }}>{counts[r.key] ?? (r.workflow ? 'Prepared, reviewed and approved' : r.write === 'steward' ? 'Kept by the second line' : 'Kept by preparers')} · Open →</p>
          </Link>))}
      </div>}
      {ctr.key === 'master_data' && <ImportPanel orgId={orgId} canLoad={isSteward(c)} />}
      {ctr.key === 'master_data' && isSteward(c) && <ClearData orgId={orgId} kind="controls" />}
      {(ctr.key === 'master_data' || ctr.key === 'settings') && isAdmin(c) && <ClearData orgId={orgId} kind="all" />}
      {ctr.key === 'scope_risk' && <ScopePanel orgId={orgId} fy={fiscalYear(c.org.fiscal_year_end_month)} canEdit={isSteward(c)} />}
      {ctr.key === 'flowcharts' && <FlowchartsPanel orgId={orgId} canEdit={canEdit(c)} />}
      {ctr.key === 'settings' && <SettingsPanel orgId={orgId} isAdmin={isAdmin(c)} />}
      {ctr.key === 'settings' && isSteward(c) && <YearArchive orgId={orgId} fy={fiscalYear(c.org.fiscal_year_end_month)} />}
      {ctr.key === 'settings' && isAdmin(c) && <DeleteCompany orgId={orgId} name={c.org.name} />}
      {!inventories.length && !['master_data', 'scope_risk', 'flowcharts', 'settings'].includes(ctr.key) && canEdit(c) && <p className="muted">Nothing to keep here yet.</p>}
    </div>
  )
}
