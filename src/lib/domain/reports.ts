// The pilot reports from the data governance strategy. Pure functions over
// the company's data; the API adds the open integrity exceptions and the
// import history they also need.
import type { OrgData, Prepared } from './types'
import { CENTRES } from './centres'

export const REPORTS = {
  'coverage-gaps': 'What in scope has no control',
  'data-health': 'Is the master data complete, unique and current',
  'rcm-drift': 'What changed in the GRC since the last load',
  'owner-accountability': 'Who owns what; owners who left; overloaded owners',
  'status-by-centre': 'How far each centre has got',
  'system-impact': 'If a system changes, which reports, controls, processes and flowcharts are affected'
} as const

/** Cross-centre insight: everything that rests on each IT system. */
export function systemImpact (d: OrgData) {
  const active = d.controls.filter(c => c.status === 'active')
  const procName = new Map(d.processes.map(p => [p.id, p.name]))
  return d.systems.filter(s => s.status !== 'archived').map(s => {
    const reports = d.reports.filter(r => r.system_id === s.id)
    const interfaces = d.interfaces.filter(i => i.source_system_id === s.id || i.target_system_id === s.id)
    const via = new Set([s.id, ...reports.map(r => r.id), ...interfaces.map(i => i.id)])
    const controls = active.filter(c => c.system_id === s.id || d.dependencies.some(x => x.control_id === c.id && via.has(x.target_id))
      || interfaces.some(i => i.control_id === c.id))
    const processes = [...new Set(controls.map(c => c.process_id).filter(Boolean) as string[])]
    const flowcharts = d.flowcharts.filter(f => (f.process_id && processes.includes(f.process_id))
      || (f.graph?.nodes ?? []).some(n => n.kind === 'system' && (n.ref?.toLowerCase() === s.ref.toLowerCase() || n.label.toLowerCase() === s.name.toLowerCase())))
    return { system: s.name, ref: s.ref, itgc_in_scope: s.itgc_in_scope, validated: s.status === 'approved',
      reports: reports.map(r => r.ref), interfaces: interfaces.map(i => i.ref), controls: controls.map(c => c.control_ref).sort(),
      key_controls: controls.filter(c => c.key_control).length, processes: processes.map(p => procName.get(p) ?? '?'), flowcharts: flowcharts.map(f => f.ref) }
  }).sort((a, b) => b.key_controls - a.key_controls || b.controls.length - a.controls.length)
}
export type ReportKey = keyof typeof REPORTS

/** Entity × FSLI in scope, with the controls covering each cell. */
export function coverageGaps (d: OrgData) {
  const ents = new Map(d.entities.map(e => [e.id, e])); const fslis = new Map(d.fslis.map(f => [f.id, f]))
  const active = new Set(d.controls.filter(c => c.status === 'active').map(c => c.id))
  const cells = d.scope.map(s => {
    const controls = d.controlScope.filter(x => active.has(x.control_id) && (x.entity_id === null || x.entity_id === s.entity_id) && x.fsli_id === s.fsli_id)
      .map(x => d.controls.find(c => c.id === x.control_id)!.control_ref)
    const e = ents.get(s.entity_id); const f = fslis.get(s.fsli_id)
    return { entity: e?.name ?? '?', entity_code: e?.code ?? '?', segment: e?.segment ?? null, fsli: f?.name ?? '?', controls: [...new Set(controls)].sort() }
  })
  const gaps = cells.filter(c => !c.controls.length)
  return { fiscal_year: d.fiscalYear, in_scope: cells.length, covered: cells.length - gaps.length,
    coverage_pct: cells.length ? Math.round((cells.length - gaps.length) / cells.length * 100) : null, gaps, cells }
}

/** Master data: counts, duplicates refused at the door, and the checks still open. */
export function dataHealth (d: OrgData, open: { severity: string, domain: string }[], lastLoads: { kind: string, created_at: string }[]) {
  const last = (k: string) => lastLoads.filter(x => x.kind === k).map(x => x.created_at).sort().at(-1) ?? null
  const days = (iso: string | null) => iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : null
  const domains = [
    { domain: 'Group structure', kind: 'structure', records: d.entities.length, complete: d.entities.filter(e => e.segment && e.country).length },
    { domain: 'FSLI matrix', kind: 'fsli_matrix', records: d.accounts.length, complete: d.accounts.filter(a => a.fsli_id).length },
    { domain: 'Directory', kind: 'directory', records: d.people.length, complete: d.people.filter(p => p.email).length },
    { domain: 'RCM', kind: 'rcm', records: d.controls.filter(c => c.status === 'active').length,
      complete: d.controls.filter(c => c.status === 'active' && c.owner_person_id && c.frequency && c.description).length }
  ]
  return domains.map(x => ({ ...x,
    complete_pct: x.records ? Math.round(x.complete / x.records * 100) : null,
    last_loaded: last(x.kind), days_since_load: days(last(x.kind)),
    open_blocking: open.filter(o => o.domain === x.domain && o.severity === 'blocking').length,
    open_warnings: open.filter(o => o.domain === x.domain && o.severity === 'warning').length }))
}

/** The changes the last RCM loads brought, newest first. */
export function rcmDrift (loads: { created_at: string, file_name: string | null, summary: Record<string, unknown>, changes: { type: string, key: string, fields?: string[] }[] }[]) {
  return loads.map(l => ({ loaded: l.created_at, file: l.file_name, summary: l.summary,
    added: l.changes.filter(c => c.type === 'added').map(c => c.key),
    changed: l.changes.filter(c => c.type === 'changed').map(c => ({ key: c.key, fields: c.fields ?? [] })),
    removed: l.changes.filter(c => c.type === 'removed').map(c => c.key) }))
}

/** Each owner's controls; owners who left; owners carrying many key controls. */
export function ownerAccountability (d: OrgData, overload = 10) {
  const active = d.controls.filter(c => c.status === 'active')
  const owners = d.people.map(p => {
    const mine = active.filter(c => c.owner_person_id === p.id)
    return { person: p.full_name, employee_id: p.employee_id, active: p.active, controls: mine.length, key_controls: mine.filter(c => c.key_control).length }
  }).filter(o => o.controls > 0).sort((a, b) => b.key_controls - a.key_controls || b.controls - a.controls)
  return { owners, left: owners.filter(o => !o.active), overloaded: owners.filter(o => o.key_controls >= overload),
    unowned: active.filter(c => !c.owner_person_id).map(c => c.control_ref) }
}

/** For each centre switched on: how many records, and how far through approval. */
export function statusByCentre (d: OrgData) {
  const tally = (list: Prepared[]) => ({ total: list.length, draft: list.filter(x => x.status === 'draft').length, in_review: list.filter(x => x.status === 'in_review').length,
    approved: list.filter(x => x.status === 'approved').length, waived: list.filter(x => x.sod_waived).length })
  const rows: Record<string, { label: string, total: number, draft?: number, in_review?: number, approved?: number, waived?: number }> = {
    master_data: { label: 'Master data', total: d.entities.length + d.fslis.length + d.accounts.length + d.processes.length + d.people.length },
    rcm: { label: 'RCM', total: d.controls.filter(c => c.status === 'active').length },
    control_workflows: { label: 'Control workflows', ...tally(d.workflows) },
    scope_risk: { label: 'Scope and risk', ...tally(d.riskAssessments), total: d.scope.length + d.riskAssessments.length },
    flowcharts: { label: 'Flowcharts', ...tally(d.flowcharts) },
    it_landscape: { label: 'IT landscape', ...tally([...d.systems, ...d.reports, ...d.interfaces]) },
    service_orgs: { label: 'Service organisations', ...tally([...d.serviceOrgs, ...d.cuecs]) },
    ai_controls: { label: 'AI in controls', ...tally(d.aiUses) },
    input_data: { label: 'Input data', ...tally(d.datasets) }
  }
  const on = new Set(d.centres)
  return CENTRES.filter(c => rows[c.key] && on.has(c.key)).map(c => ({ centre: c.key, kind: c.kind, ...rows[c.key],
    approved_pct: rows[c.key].approved !== undefined && rows[c.key].total ? Math.round(rows[c.key].approved! / rows[c.key].total * 100) : null }))
}
