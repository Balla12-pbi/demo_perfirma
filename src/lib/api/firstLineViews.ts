// The first-line view's other pages: flowcharts, the IT landscape and tasks, for the
// person the view is for (the user, or whoever compliance is seeing it as) and their team.
import { cache } from 'react'
import type { Ctx } from './context'
import { allRows } from './queries'
import { firstLine } from './firstLine'
import { teamOf } from './view'
import { recordPath } from '@/lib/domain/navigation'
import { myFlowcharts, myLandscape, myTasks, type LandKind, type Who } from '@/lib/domain/firstLineViews'

export const firstLineViews = cache(async (c: Ctx) => {
  const f = await firstLine(c)
  const d = f.data
  if (!f.me) return { f, who: null, flowcharts: [], landscape: { system: [], report: [], ai_use: [] }, tasks: [], names: new Map<string, string>() }
  const team = teamOf(f.people, f.me.id)
  const P = new Map(f.people.map(p => [p.id, p]))
  const teams = (ids: string[]) => [...new Set(ids.map(id => P.get(id)?.team?.trim()).filter(Boolean) as string[])]
  const myTeams = teams([f.me.id])
  const who: Who = { me: f.me.id, team, myTeams, teamTeams: teams(team).filter(t => !myTeams.includes(t)) }

  // What the shared load leaves out: business owners, run states, who confirmed what, workflow reviewers.
  const [bizSys, bizRep, bizAi, deps, runs, reviews, workflows] = await Promise.all([
    allRows<any>(c, 'it_systems', 'id, business_owner_person_id'), allRows<any>(c, 'reports', 'id, owner_person_id, business_owner_person_id'), allRows<any>(c, 'ai_uses', 'id, business_owner_person_id'),
    allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id, owner_status'),
    allRows<any>(c, 'control_runs', 'id, control_id, period, due_on, status', q => q.in('status', ['open', 'prepared'])),
    allRows<any>(c, 'it_reviews', 'kind, target_id, it_owner_person_id, it_confirmed_at, compliance_confirmed_at, business_owner_person_id, business_confirmed_at'),
    allRows<any>(c, 'control_workflows', 'control_id, status, reviewer_person_id')
  ])
  const extra = (rows: any[]) => new Map(rows.map(r => [r.id, r]))
  const bs = extra(bizSys), br = extra(bizRep), ba = extra(bizAi)
  const recs: Record<LandKind, any[]> = {
    system: d.systems.map(s => ({ ...s, business_owner_person_id: bs.get(s.id)?.business_owner_person_id ?? null })),
    report: d.reports.map(r => ({ ...r, owner_person_id: br.get(r.id)?.owner_person_id ?? null, business_owner_person_id: br.get(r.id)?.business_owner_person_id ?? null })),
    ai_use: d.aiUses.map(a => ({ ...a, business_owner_person_id: ba.get(a.id)?.business_owner_person_id ?? null }))
  }
  // Every control of the person and their team, for the landscape and the tasks (not only those they own).
  const teamSet = new Set([f.me.id, ...team])
  const active = d.controls.filter(x => x.status === 'active')
  const named = new Set((d.controlPeople ?? []).filter(p => p.person_id && teamSet.has(p.person_id)).map(p => p.control_id))
  const ours = active.filter(x => (x.owner_person_id && teamSet.has(x.owner_person_id)) || named.has(x.id))
    .map(x => ({ id: x.id, ref: x.control_ref, name: x.name, ownerId: x.owner_person_id, state: x.ownership_disputed_at ? 'disputed' : x.confirmed_at ? 'confirmed' : 'waiting' }))

  const flowcharts = myFlowcharts(who, ours, d.flowcharts as any[], d.flowchartControls, d.signoffs ?? [])
  const landscape = myLandscape(who, ours, recs, deps)
  const pathOf = { system: 'systems', report: 'reports', ai_use: 'ai-uses' } as const
  const records = (Object.keys(recs) as LandKind[]).flatMap(k => recs[k].map(rec => ({ kind: k, path: recordPath(pathOf[k], rec.id), rec })))
  const tasks = myTasks(who, { controls: ours, runs, controlPeople: (d.controlPeople ?? []) as any[], flowcharts, records, reviews, deps, workflows }, `/app/${c.org.id}`)
  const names = new Map(f.people.map(p => [p.id, p.name]))
  return { f, who, flowcharts, landscape, tasks, names }
})
