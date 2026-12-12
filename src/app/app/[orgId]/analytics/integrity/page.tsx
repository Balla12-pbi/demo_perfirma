import Link from 'next/link'
import { fiscalYear, isSteward, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { CHECKS, runChecks, skippedChecks } from '@/lib/domain/integrity'
import { integrityView } from '@/lib/domain/integrityView'
import { GovernancePanel } from '@/components/GovernancePanel'
import { IntegrityView } from '@/components/IntegrityView'

// Data integrity analysis: every check run now on the company's data, grouped into what goes wrong;
// then the recorded runs of the checks, the exceptions accepted, and the reports.
export default async function Integrity ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const d = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month))
  const v = integrityView(runChecks(d), CHECKS, skippedChecks(d).length)
  return <div className="stack">
    <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}/analytics`}>Analytics &amp; Strategy</Link> / <b>Data integrity</b></nav>
    <IntegrityView orgId={orgId} v={v} />
    <section className="stack" aria-label="Integrity checks and reports"><h2 style={{ margin: '8px 0 0' }}>Integrity checks and reports</h2>
      <GovernancePanel orgId={orgId} canRun={isSteward(c)} hasScope={c.centres.includes('scope_risk')} /></section>
  </div>
}
