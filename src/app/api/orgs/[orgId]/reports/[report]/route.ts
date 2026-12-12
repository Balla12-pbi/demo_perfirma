// GET ?fy=2026   one of the pilot reports: coverage-gaps, data-health, rcm-drift,
//                owner-accountability, status-by-centre
import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { FiscalYear, HttpError, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { coverageGaps, dataHealth, ownerAccountability, rcmDrift, REPORTS, statusByCentre, systemImpact, type ReportKey } from '@/lib/domain/reports'

type P = { params: Promise<{ orgId: string, report: string }> }

export const GET = route(async (req: Request, { params }: P) => {
  const { orgId, report } = await params
  if (!(report in REPORTS)) throw new HttpError(404, 'No such report.')
  const c = await orgContext(orgId)
  const fy = FiscalYear.parse(new URL(req.url).searchParams.get('fy') ?? fiscalYear(c.org.fiscal_year_end_month))
  const key = report as ReportKey
  const base = { report: key, question: REPORTS[key], fiscal_year: fy, generated_at: new Date().toISOString() }

  if (key === 'rcm-drift') {
    const loads = must(await c.supabase.from('imports').select('created_at, file_name, summary, changes').eq('org_id', c.org.id).eq('kind', 'rcm').is('undone_at', null)
      .order('created_at', { ascending: false }).limit(10))
    return ok({ ...base, loads: rcmDrift((loads ?? []) as any) })
  }
  const data = await loadOrgData(c, fy)
  if (key === 'coverage-gaps') {
    if (!c.centres.includes('scope_risk')) throw new HttpError(404, 'Coverage gaps need the Scope and risk centre switched on.')
    return ok({ ...base, ...coverageGaps(data) })
  }
  if (key === 'owner-accountability') return ok({ ...base, ...ownerAccountability(data) })
  if (key === 'status-by-centre') return ok({ ...base, centres: statusByCentre(data) })
  if (key === 'system-impact') return ok({ ...base, systems: systemImpact(data) })
  // Data health: the exceptions and the loads are read side by side.
  const [open, loads] = await Promise.all([
    allRows(c, 'integrity_exceptions', 'severity, domain', q => q.eq('status', 'open')),
    c.supabase.from('imports').select('kind, created_at').eq('org_id', c.org.id).is('undone_at', null).order('created_at', { ascending: false }).limit(200).then(must)
  ])
  return ok({ ...base, domains: dataHealth(data, open, (loads ?? []) as any) })
})
