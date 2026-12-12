// GET   one IT system, as its guided confirmation needs it: the record, its review, the controls,
//       reports and interfaces that depend on it, the directory, where it is, and who may answer which part
// POST  { part: 'allocate', it_owner, business_owner, due_by }   compliance allocates both owners
//       { part: 'it', values }                                  IT confirms the technical facts
//       { part: 'business', values }                            the business owner confirms
//       { part: 'scope', in_scope, reason }                     compliance confirms the scope; the system is validated
// The database functions decide who may; these give the answer in a sentence.
import { z } from 'zod'
import { isSteward, orgContext, requireCentre, type Ctx } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { mayActFor, stageOf } from '@/lib/domain/review'
import { PART_OF_STAGE, type SystemData } from '@/lib/domain/systemConfirm'

type P = { params: Promise<{ orgId: string, id: string }> }
const id = z.string().uuid()
const Body = z.discriminatedUnion('part', [
  z.object({ part: z.literal('allocate'), it_owner: id, business_owner: id.nullable(), due_by: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() }),
  z.object({ part: z.literal('it'), values: z.object({
    name: z.string().trim().min(1).max(200), technical_name: z.string().trim().max(200).nullable(), hosting: z.enum(['on_premise', 'cloud', 'saas', 'hybrid']).nullable(),
    vendor: z.string().trim().max(200).nullable(), is_service_org: z.boolean(), service_org_details: z.string().trim().max(2000).nullable(),
    reports: z.array(z.object({ id, report_type: z.enum(['standard', 'customised', 'query', 'spreadsheet']) })).max(50),
    second_name: z.string().trim().max(200).nullable(), note: z.string().trim().max(2000).nullable(), answers: z.record(z.string(), z.unknown())
  }) }),
  z.object({ part: z.literal('business'), values: z.object({ is_owner: z.boolean(), answers: z.record(z.string(), z.unknown()) }) }),
  z.object({ part: z.literal('scope'), in_scope: z.boolean(), reason: z.string().trim().max(2000).nullable() })
])

async function load (c: Ctx, sysId: string) {
  const system = must(await c.supabase.from('it_systems').select('id, ref, name, technical_name, hosting, vendor, is_service_org, status, owner_person_id, business_owner_person_id')
    .eq('org_id', c.org.id).eq('id', sysId).maybeSingle()) as any
  if (!system) throw new HttpError(404, 'No such IT system.')
  const [review, links, direct, people, processes, ifaces] = await Promise.all([
    c.supabase.from('it_reviews').select('*').eq('org_id', c.org.id).eq('kind', 'system').eq('target_id', sysId).maybeSingle().then(must) as Promise<any>,
    allRows<any>(c, 'control_dependencies', 'control_id, owner_status', q => q.eq('kind', 'system').eq('target_id', sysId)),
    allRows<any>(c, 'rcm_controls', 'id', q => q.eq('system_id', sysId)),
    allRows<any>(c, 'people', 'id, full_name, email, title, team, active'),
    allRows<any>(c, 'processes', 'id, name'),
    allRows<any>(c, 'interfaces', 'id, ref, name', q => q.or(`source_system_id.eq.${sysId},target_system_id.eq.${sysId}`))])
  const controlIds = [...new Set([...links.map(l => l.control_id), ...direct.map(x => x.id)])]
  const controls = controlIds.length ? (must(await c.supabase.from('rcm_controls').select('id, control_ref, name, key_control, process_id, owner_person_id').eq('org_id', c.org.id).in('id', controlIds)) ?? []) as any[] : []
  // Its reports: those on the system, and those the same controls use that have no system yet.
  const reportLinks = controlIds.length ? await allRows<any>(c, 'control_dependencies', 'target_id', q => q.eq('kind', 'report').in('control_id', controlIds)) : []
  const reports = await allRows<any>(c, 'reports', 'id, ref, name, technical_name, report_type, key_report, system_id, status',
    q => reportLinks.length ? q.or(`system_id.eq.${sysId},and(system_id.is.null,id.in.(${[...new Set(reportLinks.map(r => r.target_id))].join(',')}))`) : q.eq('system_id', sysId))
  const stage = stageOf(system.status, { confirmed: links.filter(l => l.owner_status === 'confirmed').length, total: links.length }, review)
  const person = (pid: string | null | undefined) => people.find(p => p.id === pid)
  const d: SystemData = {
    system, stage,
    review: review ? { ...review, answers: review.answers ?? {} } : null,
    controls: controls.map(x => ({ id: x.id, ref: x.control_ref, name: x.name, key: !!x.key_control, process: processes.find(p => p.id === x.process_id)?.name ?? null, owner_person_id: x.owner_person_id })),
    reports: reports.filter(r => r.status !== 'archived').map(r => ({ id: r.id, ref: r.ref, name: r.name, technical_name: r.technical_name, report_type: r.report_type, key_report: !!r.key_report })),
    interfaces: ifaces,
    people: people.filter(p => p.active).map(p => ({ id: p.id, name: p.full_name, title: p.title, team: p.team }))
  }
  const steward = isSteward(c)
  const it = person(review?.it_owner_person_id); const bo = person(review?.business_owner_person_id)
  const me = people.find(p => p.email && c.user.email && p.email.toLowerCase() === c.user.email.toLowerCase())
  return { ...d, part: PART_OF_STAGE[stage] ?? 'waiting', me: me ? { id: me.id, name: me.full_name } : null,
    names: { it: it?.full_name ?? null, business: bo?.full_name ?? null },
    can: { allocate: steward && system.status !== 'approved', it: !!it && mayActFor(c.role, c.user.email, it.email), business: !!bo && mayActFor(c.role, c.user.email, bo.email), scope: steward } }
}

export const GET = route(async (_req: Request, { params }: P) => {
  const { orgId, id: sysId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'it_landscape')
  param(sysId, 'IT system')
  return ok(await load(c, sysId))
})

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, id: sysId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'it_landscape')
  param(sysId, 'IT system')
  const b = Body.parse(await jsonBody(req, 128 * 1024))
  let second: string | null = null
  if (b.part === 'allocate') must(await c.supabase.rpc('allocate_system_owners', { p_target: sysId, p_it: b.it_owner, p_business: b.business_owner, p_due: b.due_by }))
  if (b.part === 'it') second = must(await c.supabase.rpc('confirm_system_it', { p_target: sysId, p_values: b.values })) as string | null
  if (b.part === 'business') must(await c.supabase.rpc('confirm_system_business', { p_target: sysId, p_values: b.values }))
  if (b.part === 'scope') must(await c.supabase.rpc('confirm_compliance_part', { p_kind: 'system', p_target: sysId, p_in_scope: b.in_scope, p_reason: b.reason, p_procedures: null, p_good_evidence: null }))
  return ok({ ...(await load(c, sysId)), second_system_id: second })
})
