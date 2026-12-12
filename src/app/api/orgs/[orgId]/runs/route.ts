// GET   Control Execution: the controls confirmed each period (and the rest, for compliance to choose),
//       every run with how it went, who is in the viewer's team, and the reminder set-up
// POST  { period, frequencies? }   compliance opens a period: a run for each control confirmed each period
//                                  and due that period, with its own due date
// POST  { remind: period }          compliance emails reminders for runs due within the reminder days, or late
// POST  { remind_days }             compliance sets how many days before the due date reminders go
import { z } from 'zod'
import { canEdit, isSteward, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows, displayNames } from '@/lib/api/queries'
import { remindRuns } from '@/lib/server/notify'
import { confirmedEachPeriod, dueIn, teamOf } from '@/lib/domain/execution'

type P = { params: Promise<{ orgId: string }> }
const FREQ = ['continuous', 'daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual', 'event_driven'] as const

async function remindDays (c: Awaited<ReturnType<typeof orgContext>>) {
  const r = await c.supabase.from('organisations').select('remind_days').eq('id', c.org.id).maybeSingle()
  return Number((r.data as any)?.remind_days ?? 3)
}

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'rcm')
  const [controls, runs, people, roles, wfs, evid, scope, entities, changes, days] = await Promise.all([
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, description, nature, frequency, due_by, confirm_each_period, due_working_day, owner_person_id, owner_ref, key_control, evidence_retained, status, sub_process', q => q.eq('status', 'active')),
    allRows<any>(c, 'control_runs', 'id, control_id, period, due_on, status, prepared_at, reviewed_at, prepared_by, reviewed_by, evidence_url, no_change, took, took_minutes, review_note, sod_waived, created_at'),
    allRows<any>(c, 'people', 'id, full_name, email, employee_id, manager_employee_id, title'),
    allRows<any>(c, 'control_people', 'control_id, role, person_id, person_ref'),
    allRows<any>(c, 'control_workflows', 'control_id, status, content'),
    allRows<any>(c, 'run_evidence', 'run_id'),
    allRows<any>(c, 'control_scope', 'control_id, entity_id').catch(() => [] as any[]),
    allRows<any>(c, 'entities', 'id, code, name').catch(() => [] as any[]),
    allRows<any>(c, 'threads', 'id, ref, about_kind, about_id, subject, kind, created_at', q => q.eq('kind', 'change')).catch(() => [] as any[]),
    remindDays(c)])
  const names = await displayNames(c, runs.flatMap(r => [r.prepared_by, r.reviewed_by]))
  const person = new Map(people.map(p => [p.id, p]))
  const me = people.find(p => p.email && c.user.email && p.email.toLowerCase() === c.user.email.toLowerCase())?.id ?? null
  const team = teamOf(me, people)
  const ent = new Map(entities.map(e => [e.id, e.code || e.name]))
  const files = new Set(evid.map(e => e.run_id))
  const out = controls.map(x => {
    const prep = roles.filter(r => r.control_id === x.id && r.role === 'preparer'); const rev = roles.filter(r => r.control_id === x.id && r.role === 'reviewer')
    const ids = [x.owner_person_id, ...prep.map(r => r.person_id), ...rev.map(r => r.person_id)].filter(Boolean) as string[]
    const steps: any[] = wfs.find(w => w.control_id === x.id)?.content?.steps ?? []
    return { id: x.id, control_ref: x.control_ref, name: x.name, description: x.description, nature: x.nature, frequency: x.frequency, due_by: x.due_by, key: !!x.key_control,
      confirm_each_period: x.confirm_each_period, due_working_day: x.due_working_day, process: x.sub_process ?? null, evidence: x.evidence_retained ?? null,
      owner: x.owner_person_id ? person.get(x.owner_person_id)?.full_name ?? x.owner_ref : x.owner_ref ?? null,
      owner_title: x.owner_person_id ? person.get(x.owner_person_id)?.title ?? null : null,
      preparers: prep.map(r => r.person_id ? person.get(r.person_id)?.full_name ?? r.person_ref : r.person_ref),
      reviewers: rev.map(r => r.person_id ? person.get(r.person_id)?.full_name ?? r.person_ref : r.person_ref),
      entities: [...new Set(scope.filter(s => s.control_id === x.id && s.entity_id).map(s => ent.get(s.entity_id)).filter(Boolean))],
      estimate: steps.reduce((n, s) => n + (Number(s.minutes) || 0), 0),
      mine: !!me && ids.includes(me), team: ids.some(id => team.has(id)),
      confirmed: confirmedEachPeriod(x),
      changes: changes.filter(t => t.about_kind === 'control' && t.about_id === x.id).map(t => ({ ref: t.ref, subject: t.subject, at: t.created_at })) }
  })
  return ok({ fy_end: c.org.fiscal_year_end_month ?? 12, remind_days: days, can_open: isSteward(c), can_edit: canEdit(c), has_team: team.size > 0,
    controls: out,
    runs: runs.map(r => ({ id: r.id, control_id: r.control_id, period: r.period, due_on: r.due_on, status: r.status, prepared_at: r.prepared_at, reviewed_at: r.reviewed_at,
      preparer: names.get(r.prepared_by) ?? null, reviewer: names.get(r.reviewed_by) ?? null, evidence_url: r.evidence_url, files: files.has(r.id), no_change: r.no_change,
      took: r.took, took_minutes: r.took_minutes, review_note: r.review_note, sod_waived: r.sod_waived })) })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'rcm')
  require_(isSteward(c), 'Opening a period and reminders are for compliance.')
  const body = await jsonBody(req)
  const remind = z.object({ remind: z.string().trim().min(1).max(40) }).safeParse(body)
  if (remind.success) {
    const r = await remindRuns(c, remind.data.remind, await remindDays(c))
    if (!r.configured) throw new HttpError(503, 'Email is not set up on the server yet, so no reminders were sent. Everyone still sees their runs in My tasks.')
    return ok(r)
  }
  const days = z.object({ remind_days: z.number().int().min(0).max(30) }).safeParse(body)
  if (days.success) { must(await c.supabase.rpc('set_remind_days', { p_org: c.org.id, p_days: days.data.remind_days })); return ok({ remind_days: days.data.remind_days }) }
  const b = z.object({ period: z.string().trim().regex(/^\d{4}-\d{2}$/, 'Name the period by its last month, for example 2026-11.'), frequencies: z.array(z.enum(FREQ)).max(8).default([]) }).parse(body)
  // Each control confirmed each period that falls due this period, with its own due date.
  const controls = await allRows<any>(c, 'rcm_controls', 'id, nature, frequency, due_by, confirm_each_period, due_working_day', q => q.eq('status', 'active'))
  const fy = c.org.fiscal_year_end_month ?? 12
  const rows = controls.filter(x => confirmedEachPeriod(x) && (!b.frequencies.length || b.frequencies.includes(x.frequency)))
    .map(x => ({ control_id: x.id, due_on: dueIn(x, b.period, fy) })).filter(x => x.due_on)
  if (!rows.length) throw new HttpError(400, `No control confirmed each period falls due for ${b.period}.`)
  const opened = must(await c.supabase.rpc('open_runs_due', { p_org: c.org.id, p_period: b.period, p_rows: rows }))
  return ok({ opened, period: b.period, due: rows.length }, 201)
})
