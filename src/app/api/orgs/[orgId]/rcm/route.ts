// GET  the RCM inventory as people read it: names rather than IDs, with whether
//      each control is confirmed, its links, and its workflow.
import { orgContext } from '@/lib/api/context'
import { ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const [controls, people, processes, deps, roles, workflows, scope, entities, fslis, accounts, systems, automated] = await Promise.all([
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, description, objective, risk_ref, risk_description, process_id, owner_person_id, owner_ref, frequency, nature, control_kind, key_control, uses_threshold, threshold_note, interface_control, uses_reports, uses_ai, uses_bot, uses_it, system_id, status, sub_process, segment, assertions, due_by, regulations, team, business_unit, confirmed_at, ownership_disputed_at'),
    allRows<any>(c, 'people', 'id, full_name'), allRows<any>(c, 'processes', 'id, name'), allRows<any>(c, 'control_dependencies', 'control_id, kind'),
    allRows<any>(c, 'control_people', 'control_id, role, person_ref'), allRows<any>(c, 'control_workflows', 'control_id, status, content'),
    allRows<any>(c, 'control_scope', 'control_id, entity_id, fsli_id, account_id'), allRows<any>(c, 'entities', 'id, name'), allRows<any>(c, 'fslis', 'id, name'), allRows<any>(c, 'accounts', 'id, number'), allRows<any>(c, 'it_systems', 'id, name'),
    allRows<any>(c, 'automated_controls', 'id, ref, control_id').catch(() => [] as any[])])
  const name = (list: any[], id: string | null, k = 'name') => list.find(x => x.id === id)?.[k] ?? null
  const rows = controls.map(x => {
    const wf = workflows.find(w => w.control_id === x.id); const d = deps.filter(y => y.control_id === x.id); const s = scope.filter(y => y.control_id === x.id)
    const uniq = (a: (string | null)[]) => [...new Set(a.filter(Boolean))].join(', ')
    const minutes = (wf?.content?.steps ?? []).reduce((a: number, t: any) => a + (Number(t.minutes) || 0), 0)
    return { ...x, owner: name(people, x.owner_person_id, 'full_name') ?? x.owner_ref, process: name(processes, x.process_id), system: name(systems, x.system_id),
      preparers: roles.filter(r => r.control_id === x.id && r.role === 'preparer').map(r => r.person_ref).join(', '), reviewers: roles.filter(r => r.control_id === x.id && r.role === 'reviewer').map(r => r.person_ref).join(', '),
      entities: uniq(s.map(y => name(entities, y.entity_id))), fslis: uniq(s.map(y => name(fslis, y.fsli_id))), accounts: uniq(s.map(y => name(accounts, y.account_id, 'number'))),
      reports: d.filter(y => y.kind === 'report').length, it_links: d.length, workflow: wf?.status ?? null, workflow_minutes: minutes || null, workflow_real: wf?.content?.example === false,
      automated: automated.filter(a => a.control_id === x.id).map(a => ({ id: a.id, ref: a.ref })) }
  }).sort((a, b) => a.control_ref.localeCompare(b.control_ref))
  return ok({ controls: rows })
})
