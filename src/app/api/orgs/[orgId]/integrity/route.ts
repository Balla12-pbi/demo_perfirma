// GET   ?status=open|accepted|resolved   the exceptions, most serious first
// POST  run every check now (second line): new findings open, gone ones resolve,
//       accepted ones stay accepted
import { fiscalYear, isSteward, orgContext, require_ } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { runChecks, skippedChecks } from '@/lib/domain/integrity'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const status = new URL(req.url).searchParams.get('status') ?? 'open'
  let q = c.supabase.from('integrity_exceptions').select('*').eq('org_id', c.org.id)
  if (['open', 'accepted', 'resolved'].includes(status)) q = q.eq('status', status)
  const rows = must(await q.order('severity').order('domain').order('last_seen', { ascending: false }).limit(1000))
  return ok({ exceptions: rows })
})

export const POST = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Running the checks is for the second line or an administrator.')
  const [data, existing] = await Promise.all([
    loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)),
    allRows<{ id: string, fingerprint: string, status: string }>(c, 'integrity_exceptions', 'id, fingerprint, status')
  ])
  const findings = runChecks(data)
  const now = new Date().toISOString()
  const known = new Map(existing.map(x => [x.fingerprint, x]))

  // Upsert what was found: an accepted exception stays accepted.
  const rows = findings.map(f => {
    const was = known.get(f.fingerprint)
    return { org_id: c.org.id, ...f, last_seen: now, status: was?.status === 'accepted' ? 'accepted' : 'open', resolved_at: null }
  })
  for (let i = 0; i < rows.length; i += 500) must(await c.supabase.from('integrity_exceptions').upsert(rows.slice(i, i + 500), { onConflict: 'org_id,fingerprint' }))

  // What is no longer found is resolved.
  const found = new Set(findings.map(f => f.fingerprint))
  const gone = existing.filter(x => x.status !== 'resolved' && !found.has(x.fingerprint)).map(x => x.id)
  for (let i = 0; i < gone.length; i += 500) must(await c.supabase.from('integrity_exceptions').update({ status: 'resolved', resolved_at: now }).in('id', gone.slice(i, i + 500)))

  return ok({
    ran_at: now, findings: findings.length,
    blocking: findings.filter(f => f.severity === 'blocking').length, warnings: findings.filter(f => f.severity === 'warning').length,
    resolved: gone.length, not_run: skippedChecks(data)
  })
})
