// GET  what sits behind each step of a flowchart, by the reference the step names:
//      controls (status, workflow, people, risk, what they rely on, last run), reports,
//      AI uses, IT systems, and risks with the controls that address them.
import { fiscalYear, orgContext, requireCentre } from '@/lib/api/context'
import { HttpError, must, ok, param, route } from '@/lib/api/http'
import { loadOrgData } from '@/lib/api/data'
import type { FlowGraph } from '@/lib/domain/types'

type P = { params: Promise<{ orgId: string, id: string }> }
const k = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()

export const GET = route(async (_req: Request, p: P) => {
  const { orgId, id } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'flowcharts')
  // "new": a draft being reviewed before it is created, so there is no flowchart (and no owner) yet.
  const fresh = id === 'new'
  if (!fresh) {
    param(id, 'flowchart')
    const chart = must(await c.supabase.from('flowcharts').select('id, graph').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as { id: string, graph: FlowGraph } | null
    if (!chart) throw new HttpError(404, 'No such flowchart.')
  }
  const d = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month))
  const [risks, reportExtra, aiExtra, runs] = await Promise.all([
    c.supabase.from('rcm_controls').select('id, risk_ref, risk_description').eq('org_id', c.org.id).limit(50000).then(r => (r.data ?? []) as any[]),
    c.supabase.from('reports').select('id, last_modified, purpose').eq('org_id', c.org.id).limit(5000).then(r => (r.data ?? []) as any[]),
    // Columns from 0015; an older database simply returns none.
    c.supabase.from('ai_uses').select('id, autonomy, version').eq('org_id', c.org.id).limit(5000).then(r => (r.data ?? []) as any[]),
    c.supabase.from('control_runs').select('control_id, period, status, created_at').eq('org_id', c.org.id).order('created_at', { ascending: false }).limit(5000).then(r => (r.data ?? []) as any[])
  ])
  const person = new Map(d.people.map(x => [x.id, x.full_name]))
  const riskOf = new Map(risks.map(x => [x.id, x]))
  const rep = new Map(d.reports.map(x => [x.id, x])); const ai = new Map(d.aiUses.map(x => [x.id, x])); const sys = new Map(d.systems.map(x => [x.id, x]))
  const repX = new Map(reportExtra.map(x => [x.id, x])); const aiX = new Map(aiExtra.map(x => [x.id, x]))
  const live = d.controls.filter(x => x.status === 'active')
  const ctlRef = new Map(live.map(x => [x.id, x.control_ref]))
  const usedBy = (kind: string, target: string) => d.dependencies.filter(x => x.kind === kind && x.target_id === target).map(x => ({ id: x.control_id, ref: ctlRef.get(x.control_id) ?? '?' })).filter(x => x.ref !== '?')

  const controls: Record<string, any> = {}
  for (const x of live) {
    const wf = d.workflows.find(w => w.control_id === x.id)
    const r = riskOf.get(x.id)
    const deps = d.dependencies.filter(y => y.control_id === x.id)
    const relies = deps.flatMap(y => {
      if (y.kind === 'report') { const t = rep.get(y.target_id); return t ? [{ kind: 'report', id: t.id, ref: t.ref, name: t.name, status: t.status, key: !!t.key_report }] : [] }
      if (y.kind === 'ai_use') { const t = ai.get(y.target_id); return t ? [{ kind: 'ai', id: t.id, ref: t.ref, name: t.name, status: t.status, key: false }] : [] }
      if (y.kind === 'system') { const t = sys.get(y.target_id); return t ? [{ kind: 'system', id: t.id, ref: t.ref, name: t.name, status: t.status, key: false }] : [] }
      return []
    })
    if (x.system_id && !relies.some(y => y.id === x.system_id)) { const t = sys.get(x.system_id); if (t) relies.push({ kind: 'system', id: t.id, ref: t.ref, name: t.name, status: t.status, key: false }) }
    const run = runs.find(y => y.control_id === x.id)
    const people = (d.controlPeople ?? []).filter(y => y.control_id === x.id)
    controls[k(x.control_ref)] = { id: x.id, ref: x.control_ref, name: x.name, owner: x.owner_person_id ? person.get(x.owner_person_id) ?? null : null, owner_id: x.owner_person_id ?? null,
      frequency: x.frequency ?? null, key: !!x.key_control, state: x.ownership_disputed_at ? 'disputed' : x.confirmed_at ? 'confirmed' : 'waiting',
      workflow: wf ? wf.status : 'none', steps: (wf?.content?.steps ?? []).filter(() => !wf?.content?.example).map(s => s.title).slice(0, 8),
      preparers: people.filter(y => y.role === 'preparer').map(y => y.person_id ? person.get(y.person_id) ?? y.person_ref : y.person_ref),
      reviewers: people.filter(y => y.role === 'reviewer').map(y => y.person_id ? person.get(y.person_id) ?? y.person_ref : y.person_ref),
      risk: r?.risk_ref ? { ref: r.risk_ref, desc: r.risk_description } : null, relies, lastRun: run ? { period: run.period, status: run.status } : null }
  }
  const reports: Record<string, any> = {}
  for (const x of d.reports.filter(y => y.status !== 'archived')) {
    const e = repX.get(x.id)
    reports[k(x.ref)] = reports[k(x.name)] = { id: x.id, ref: x.ref, name: x.name, status: x.status, key: !!x.key_report, itgc: !!x.itgc_in_scope, lastModified: e?.last_modified ?? null,
      purpose: e?.purpose ?? null, system: x.system_id ? sys.get(x.system_id)?.name ?? null : null, usedIn: usedBy('report', x.id) }
  }
  const ais: Record<string, any> = {}
  for (const x of d.aiUses.filter(y => y.status !== 'archived')) {
    const e = aiX.get(x.id)
    ais[k(x.ref)] = ais[k(x.name)] = { id: x.id, ref: x.ref, name: x.name, status: x.status, autonomy: e?.autonomy ?? null, version: e?.version ?? null, usedIn: usedBy('ai_use', x.id) }
  }
  const systems: Record<string, any> = {}
  for (const x of d.systems.filter(y => y.status !== 'archived')) {
    const feedsReports = d.reports.filter(r => r.system_id === x.id).map(r => ({ id: r.id, ref: r.ref, name: r.name }))
    const direct = live.filter(y => y.system_id === x.id).map(y => ({ id: y.id, ref: y.control_ref }))
    const viaDeps = usedBy('system', x.id)
    const ctl = [...new Map([...direct, ...viaDeps].map(y => [y.id, y])).values()]
    systems[k(x.ref)] = systems[k(x.name)] = { id: x.id, ref: x.ref, name: x.name, status: x.status, itgc: !!x.itgc_in_scope, reports: feedsReports, controls: ctl }
  }
  const riskMap: Record<string, any> = {}
  for (const x of live) {
    const r = riskOf.get(x.id); if (!r?.risk_ref) continue
    const v = riskMap[k(r.risk_ref)] ?? (riskMap[k(r.risk_ref)] = { ref: r.risk_ref, desc: r.risk_description, controls: [] as any[] })
    v.controls.push({ id: x.id, ref: x.control_ref, name: x.name, key: !!x.key_control })
  }
  // Interfaces with the control that relies on them; service organisations with the controls their CUECs reach.
  const interfaces: Record<string, any> = {}
  for (const x of (d.interfaces ?? []) as any[]) {
    if (x.status === 'archived') continue
    interfaces[k(x.ref)] = interfaces[k(x.name)] = { id: x.id, ref: x.ref, name: x.name, control: x.control_id && ctlRef.has(x.control_id) ? ctlRef.get(x.control_id) : null }
  }
  const vendors: Record<string, any> = {}
  for (const x of (d.serviceOrgs ?? []) as any[]) {
    if (x.status === 'archived') continue
    const ctl = (d.cuecs ?? []).filter((y: any) => y.service_org_id === x.id && y.control_id && ctlRef.has(y.control_id)).map((y: any) => ({ id: y.control_id, ref: ctlRef.get(y.control_id) }))
    vendors[k(x.ref)] = vendors[k(x.name)] = { id: x.id, ref: x.ref, name: x.name, controls: ctl }
  }
  // The flowchart's owner, if one is named (0024); an older database simply has none.
  const own = fresh ? { data: null } : await c.supabase.from('flowchart_owners').select('person_id').eq('org_id', c.org.id).eq('flowchart_id', id).maybeSingle()
  const ownerId = (own.data as any)?.person_id ?? null
  const owner = ownerId ? { id: ownerId, name: person.get(ownerId) ?? null } : null
  // The company's teams, from the Team field of its people, for naming the lanes.
  const teams = [...new Set(d.people.map(x => String((x as any).team ?? '').trim()).filter(Boolean))].sort()
  return ok({ controls, reports, ai: ais, systems, risks: riskMap, interfaces, vendors, owner, teams })
})
