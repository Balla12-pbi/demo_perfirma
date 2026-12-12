// What each centre's dashboard shows. Pure, over the company's data and where each
// IT record stands, so the numbers can be tested without a database.
import type { OrgData } from './types'
import { REVIEW_KINDS, STAGE_LABEL, STAGES, type ReviewKind, type Stage } from './review'
import { systemImpact } from './reports'

export type Slice = { label: string, value: number }
export type StageItem = { kind: string, stage: Stage, it_owner_person_id: string | null }

const tally = (labels: (string | null | undefined)[], blank: string): Slice[] => {
  const m = new Map<string, number>()
  labels.forEach(l => { const k = l || blank; m.set(k, (m.get(k) ?? 0) + 1) })
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}
const pretty = (s: string | null | undefined) => s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : null
/** The most common, the rest folded into "Other", so a long list stays readable. */
export const top = (list: Slice[], n: number): Slice[] => {
  if (list.length <= n) return list
  return [...list.slice(0, n), { label: `Other (${list.length - n})`, value: list.slice(n).reduce((a, x) => a + x.value, 0) }]
}
/** Every stage, in the order of the flow. */
export const stages = (items: { stage: Stage }[]): (Slice & { stage: Stage })[] => STAGES.map(stage => ({ stage, label: STAGE_LABEL[stage], value: items.filter(x => x.stage === stage).length }))

export function controlsDashboard (d: OrgData) {
  const live = d.controls.filter(c => c.status === 'active')
  const ids = new Set(live.map(c => c.id))
  const wf = d.workflows.filter(w => ids.has(w.control_id))
  const procs = new Map(d.processes.map(p => [p.id, p.name]))
  return {
    total: live.length, key: live.filter(c => c.key_control).length,
    confirmed: live.filter(c => c.confirmed_at).length, disputed: live.filter(c => c.ownership_disputed_at).length,
    sensitive: live.filter(c => c.data_sensitivity && c.data_sensitivity !== 'not_sensitive').length,
    workflows: { none: live.length - wf.length, draft: wf.filter(w => w.status === 'draft').length, in_review: wf.filter(w => w.status === 'in_review').length, approved: wf.filter(w => w.status === 'approved').length },
    byNature: tally(live.map(c => pretty(c.nature)), 'Not stated'),
    byProcess: top(tally(live.map(c => c.process_id ? procs.get(c.process_id) : null), 'No process'), 8)
  }
}

export function systemsDashboard (d: OrgData, items: StageItem[]) {
  const live = d.systems.filter(s => s.status !== 'archived')
  const mine = items.filter(x => x.kind === 'system')
  return {
    total: live.length, validated: live.filter(s => s.status === 'approved').length, inScope: live.filter(s => s.itgc_in_scope).length, unallocated: mine.filter(x => !x.it_owner_person_id && x.stage !== 'validated').length,
    stages: stages(mine), byCategory: tally(live.map(s => pretty(s.category)), 'Not categorised'),
    mostRelied: systemImpact(d).filter(x => x.controls.length).slice(0, 8).map(x => ({ label: x.system, value: x.controls.length }))
  }
}

export function reportsDashboard (d: OrgData, items: StageItem[]) {
  const live = d.reports.filter(r => r.status !== 'archived')
  const names = new Map(d.systems.map(s => [s.id, s.name]))
  return {
    total: live.length, key: live.filter(r => r.key_report).length, inScope: live.filter(r => r.itgc_in_scope).length,
    noProcedure: live.filter(r => r.key_report && !r.ca_procedure).length,
    stages: stages(items.filter(x => x.kind === 'report')),
    bySystem: top(tally(live.map(r => r.system_id ? names.get(r.system_id) : null), 'No system yet'), 8),
    byType: tally(live.map(r => pretty(r.report_type)), 'Not stated')
  }
}

/** Each type of IT dependency: how many, and where they stand. */
export function dependenciesHome (items: StageItem[]) {
  const kinds = (Object.keys(REVIEW_KINDS) as ReviewKind[]).filter(k => k !== 'system')
  const all = items.filter(x => x.kind !== 'system')
  return { total: all.length, stages: stages(all), types: kinds.map(k => { const list = all.filter(x => x.kind === k)
    return { kind: k, resource: REVIEW_KINDS[k].resource, total: list.length, validated: list.filter(x => x.stage === 'validated').length } }) }
}
