// What the first-line view shows a control owner beyond their controls: the flowcharts
// they or their team are part of, the IT landscape they own or rely on, and everything
// waiting on them or their team to sign. Pure, so it can be tested without a database.
import { stageOf } from './review'

export type Who = { me: string, team: string[], myTeams: string[], teamTeams: string[] }
type Ctl = { id: string, ref: string, ownerId: string | null }
type Rec = { id: string, ref: string, name: string, status: string, owner_person_id?: string | null, business_owner_person_id?: string | null, it_owner_person_id?: string | null }
type Dep = { control_id: string, kind: string, target_id: string, owner_status?: string }
type Review = { kind: string, target_id: string, it_owner_person_id: string | null, it_confirmed_at: string | null, compliance_confirmed_at: string | null, business_owner_person_id: string | null, business_confirmed_at: string | null }

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

// ── flowcharts ──
export type MyFlowchart = { id: string, ref: string, title: string, status: string, version: number, controls: string[],
  lanes: { id: string, team: string, signed: boolean, whose: 'mine' | 'team' | null }[], why: string }

export function myFlowcharts (who: Who, controls: Ctl[], flowcharts: { id: string, ref: string, title: string, status: string, version?: number, graph?: { lanes?: { id: string, team: string }[] } | null }[],
  links: { flowchart_id: string, control_id: string }[], signoffs: { flowchart_id: string, lane_id: string, version: number }[]): MyFlowchart[] {
  const mineC = new Map(controls.map(c => [c.id, c.ref]))
  const myT = new Set(who.myTeams.map(norm)); const teamT = new Set(who.teamTeams.map(norm))
  const signed = new Set(signoffs.map(s => `${s.flowchart_id}|${s.lane_id}|${s.version}`))
  const out: MyFlowchart[] = []
  for (const f of flowcharts) {
    if (f.status === 'archived') continue
    const v = f.version ?? 1
    const refs = links.filter(l => l.flowchart_id === f.id && mineC.has(l.control_id)).map(l => mineC.get(l.control_id)!).sort()
    const lanes = (f.graph?.lanes ?? []).map(l => ({ id: l.id, team: l.team, signed: signed.has(`${f.id}|${l.id}|${v}`),
      whose: myT.has(norm(l.team)) ? 'mine' as const : teamT.has(norm(l.team)) ? 'team' as const : null }))
    const ours = lanes.filter(l => l.whose)
    if (!refs.length && !ours.length) continue
    out.push({ id: f.id, ref: f.ref, title: f.title, status: f.status, version: v, controls: [...new Set(refs)], lanes,
      why: [refs.length ? `${refs.length === 1 ? 'Control' : 'Controls'} ${[...new Set(refs)].join(', ')}` : '', ours.length ? `${ours.map(l => l.team).join(', ')} ${ours.length === 1 ? 'lane' : 'lanes'}` : ''].filter(Boolean).join(' · ') })
  }
  return out.sort((a, b) => a.ref.localeCompare(b.ref))
}

// ── the IT landscape ──
export type LandKind = 'system' | 'report' | 'ai_use'
export type LandItem = { kind: LandKind, id: string, ref: string, name: string, status: string, relation: string, rank: number, controls: string[] }

/** The systems, reports and AI agents someone or their team owns, or that their controls rely on. */
export function myLandscape (who: Who, controls: Ctl[], recs: Record<LandKind, Rec[]>, deps: Dep[]): Record<LandKind, LandItem[]> {
  const ctl = new Map(controls.map(c => [c.id, c.ref]))
  const team = new Set(who.team)
  const out = {} as Record<LandKind, LandItem[]>
  for (const kind of ['system', 'report', 'ai_use'] as LandKind[]) {
    out[kind] = recs[kind].filter(r => r.status !== 'archived').flatMap(r => {
      const used = [...new Set(deps.filter(d => d.kind === kind && d.target_id === r.id && ctl.has(d.control_id)).map(d => ctl.get(d.control_id)!))].sort()
      const owners = [r.owner_person_id, r.it_owner_person_id].filter(Boolean) as string[]
      const relation = owners.includes(who.me) ? [0, 'You own it'] as const : r.business_owner_person_id === who.me ? [1, 'You are its business owner'] as const
        : owners.some(o => team.has(o)) || (r.business_owner_person_id && team.has(r.business_owner_person_id)) ? [2, 'Your team owns it'] as const
        : used.length ? [3, `Used in ${used.length === 1 ? 'your control' : 'your controls'}`] as const : null
      return relation ? [{ kind, id: r.id, ref: r.ref, name: r.name, status: r.status, relation: relation[1], rank: relation[0], controls: used }] : []
    }).sort((a, b) => a.rank - b.rank || a.ref.localeCompare(b.ref))
  }
  return out
}

// ── what is waiting to be signed ──
export type TaskKind = 'confirm_control' | 'prepare_run' | 'review_run' | 'sign_lane' | 'it_record' | 'business_record' | 'review_workflow'
export const TASK_LABEL: Record<TaskKind, string> = { confirm_control: 'Confirm you own it', prepare_run: 'Prepare this period', review_run: 'Review and sign', sign_lane: 'Sign off your team’s lane',
  it_record: 'Confirm it as IT owner', business_record: 'Confirm it as business owner', review_workflow: 'Review the workflow' }
export type Task = { kind: TaskKind, whose: 'mine' | 'team', person: string | null, ref: string, title: string, note: string, href: string, due: string | null, area: 'Controls' | 'Flowcharts' | 'IT landscape' }

export function myTasks (who: Who, input: {
  controls: { id: string, ref: string, name: string, ownerId: string | null, state: string }[],
  runs: { id: string, control_id: string, period: string, due_on: string | null, status: string }[],
  controlPeople: { control_id: string, role: string, person_id: string | null }[],
  flowcharts: MyFlowchart[],
  records: { kind: string, path: string, rec: Rec }[], reviews: Review[], deps: Dep[],
  workflows: { control_id: string, status: string, reviewer_person_id: string | null }[]
}, base: string): Task[] {
  const team = new Set(who.team)
  const whose = (p: string | null | undefined) => p === who.me ? 'mine' as const : p && team.has(p) ? 'team' as const : null
  const ctl = new Map(input.controls.map(c => [c.id, c]))
  const tasks: Task[] = []
  for (const c of input.controls) {
    const w = whose(c.ownerId); if (w && c.state === 'waiting') tasks.push({ kind: 'confirm_control', whose: w, person: c.ownerId, ref: c.ref, title: c.name, note: 'Owner to confirm the RCM line', href: `${base}/control/${c.id}/confirm`, due: null, area: 'Controls' })
  }
  for (const r of input.runs) {
    const c = ctl.get(r.control_id); if (!c || (r.status !== 'open' && r.status !== 'prepared')) continue
    const role = r.status === 'open' ? 'preparer' : 'reviewer'
    for (const p of input.controlPeople.filter(x => x.control_id === r.control_id && x.role === role)) {
      const w = whose(p.person_id); if (!w) continue
      tasks.push({ kind: role === 'preparer' ? 'prepare_run' : 'review_run', whose: w, person: p.person_id, ref: c.ref, title: c.name, note: `Period ${r.period}`, href: `${base}/controls/runs/${r.id}`, due: r.due_on, area: 'Controls' })
    }
  }
  for (const f of input.flowcharts) if (f.status === 'in_review' || f.status === 'approved') for (const l of f.lanes) if (l.whose && !l.signed)
    tasks.push({ kind: 'sign_lane', whose: l.whose, person: null, ref: f.ref, title: f.title, note: `${l.team} lane, version ${f.version}`, href: `${base}/chart/${f.id}`, due: null, area: 'Flowcharts' })
  for (const { kind, path, rec } of input.records) {
    const review = input.reviews.find(x => x.kind === kind && x.target_id === rec.id) ?? null
    const links = input.deps.filter(d => d.kind === kind && d.target_id === rec.id)
    const stage = stageOf(rec.status, { confirmed: links.filter(d => d.owner_status === 'confirmed').length, total: links.length }, review)
    if (stage === 'waiting_it') { const w = whose(review?.it_owner_person_id); if (w) tasks.push({ kind: 'it_record', whose: w, person: review!.it_owner_person_id, ref: rec.ref, title: rec.name, note: 'Technical details to confirm', href: `${base}${path}`, due: null, area: 'IT landscape' }) }
    if (stage === 'waiting_business') { const w = whose(review?.business_owner_person_id); if (w) tasks.push({ kind: 'business_record', whose: w, person: review!.business_owner_person_id, ref: rec.ref, title: rec.name, note: 'How the business uses it, to confirm', href: `${base}${path}`, due: null, area: 'IT landscape' }) }
  }
  for (const wf of input.workflows) {
    const c = ctl.get(wf.control_id); const w = whose(wf.reviewer_person_id)
    if (c && w && wf.status === 'in_review') tasks.push({ kind: 'review_workflow', whose: w, person: wf.reviewer_person_id, ref: c.ref, title: c.name, note: 'Workflow sent for review', href: `${base}/workflow/${c.id}`, due: null, area: 'Controls' })
  }
  return tasks.sort((a, b) => (a.whose === b.whose ? 0 : a.whose === 'mine' ? -1 : 1) || (a.due ?? '9').localeCompare(b.due ?? '9') || a.ref.localeCompare(b.ref))
}
