// The integrity checks the platform runs across every centre. Pure: given the
// company's data, the findings. A blocking finding stops the record being
// approved or published until it is fixed or accepted with a reason; a
// warning is reported and tracked. Checks of a centre that is switched off
// are not run, so they never read as passed.
import type { OrgData, Report } from './types'
import { splitSystemNames } from './lists'
import { groupBy, k } from './lookup'

export type Finding = {
  check_code: string
  domain: string
  severity: 'blocking' | 'warning'
  record_type: string | null
  record_id: string | null
  record_label: string
  message: string
  fingerprint: string
}

type Check = { code: string, domain: string, severity: 'blocking' | 'warning', centres: string[], title: string, run: (d: OrgData) => Omit<Finding, 'check_code' | 'domain' | 'severity' | 'fingerprint'>[] }

const by = <T extends { id: string }>(list: T[]) => new Map(list.map(x => [x.id, x]))
const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const dupes = <T>(list: T[], key: (x: T) => string) => {
  const seen = new Map<string, T[]>()
  list.forEach(x => { const k = key(x); if (!k) return; seen.set(k, [...(seen.get(k) ?? []), x]) })
  return [...seen.entries()].filter(([, xs]) => xs.length > 1)
}
const live = <T extends { status: string }>(list: T[]) => list.filter(x => x.status !== 'archived')
/** The records of a kind that at least one control relies on. */
const linkedTo = (d: OrgData, kind: string) => new Set(d.dependencies.filter(x => x.kind === kind).map(x => x.target_id))
/** The IT system an input dataset's data lives in: the system of the record it comes from. */
export function datasetSystem (d: Pick<OrgData, 'reports' | 'interfaces' | 'aiUses' | 'automatedControls'>, x: { kind: string, source_id: string | null }): string | null {
  if (!x.source_id) return null
  if (x.kind === 'ipe') return d.reports.find(r => r.id === x.source_id)?.system_id ?? null
  if (x.kind === 'interface') { const i = d.interfaces.find(r => r.id === x.source_id); return i?.source_system_id ?? i?.target_system_id ?? null }
  if (x.kind === 'automated_control') return (d.automatedControls ?? []).find(r => r.id === x.source_id)?.system_id ?? null
  if (x.kind === 'ai_input') return d.aiUses.find(r => r.id === x.source_id)?.system_id ?? null
  return null
}

export const CHECKS: Check[] = [
  // ── master data ──
  { code: 'directory.duplicate_email', domain: 'Directory', severity: 'blocking', centres: ['master_data'], title: 'Two people share an email',
    run: d => dupes(d.people, p => lc(p.email)).map(([email, ps]) => ({ record_type: 'people', record_id: ps[0].id, record_label: email,
      message: `${ps.length} people share the email ${email}.` })) },
  { code: 'structure.unknown_parent', domain: 'Group structure', severity: 'warning', centres: ['master_data'], title: 'Parent entity not in the structure',
    run: d => { const codes = new Set(d.entities.map(e => lc(e.code)))
      return d.entities.filter(e => e.parent_code && !codes.has(lc(e.parent_code))).map(e => ({ record_type: 'entities', record_id: e.id, record_label: e.code,
        message: `${e.name}'s parent ${e.parent_code} is not in the group structure.` })) } },
  { code: 'structure.no_segment', domain: 'Group structure', severity: 'warning', centres: ['master_data'], title: 'Entity with no segment',
    run: d => d.entities.filter(e => !e.segment).map(e => ({ record_type: 'entities', record_id: e.id, record_label: e.code, message: `${e.name} has no segment.` })) },
  { code: 'fsli.account_without_fsli', domain: 'FSLI matrix', severity: 'warning', centres: ['master_data'], title: 'Account with no FSLI',
    run: d => d.accounts.filter(a => !a.fsli_id).map(a => ({ record_type: 'accounts', record_id: a.id, record_label: a.number, message: `Account ${a.number} ${a.name} is not mapped to an FSLI.` })) },
  { code: 'fsli.fsli_without_process', domain: 'FSLI matrix', severity: 'warning', centres: ['master_data'], title: 'FSLI with no business process',
    run: d => { const mapped = new Set(d.fsliProcess.map(x => x.fsli_id))
      return d.fslis.filter(f => !mapped.has(f.id)).map(f => ({ record_type: 'fslis', record_id: f.id, record_label: f.name, message: `${f.name} is not mapped to any business process.` })) } },
  { code: 'fsli.no_primary_process', domain: 'FSLI matrix', severity: 'warning', centres: ['master_data'], title: 'FSLI with no primary process',
    run: d => { const mapped = new Set(d.fsliProcess.map(x => x.fsli_id)); const primary = new Set(d.fsliProcess.filter(x => x.relation === 'P').map(x => x.fsli_id))
      return d.fslis.filter(f => mapped.has(f.id) && !primary.has(f.id)).map(f => ({ record_type: 'fslis', record_id: f.id, record_label: f.name,
        message: `${f.name} is mapped only to secondary or pervasive processes: check it is mapped to the right process.` })) } },
  { code: 'fsli.not_in_filing', domain: 'FSLI matrix', severity: 'warning', centres: ['master_data'], title: 'FSLI in the matrix but not in the filing',
    run: d => { const filed = new Set((d.filedFslis ?? []).map(f => lc(f.name))); if (!filed.size) return []
      return d.fslis.filter(f => !filed.has(lc(f.name))).map(f => ({ record_type: 'fslis', record_id: f.id, record_label: f.name, message: `${f.name} is in the FSLI matrix but not in the 10-K / 10-Q / 20-F.` })) } },
  { code: 'fsli.filing_not_in_matrix', domain: 'FSLI matrix', severity: 'warning', centres: ['master_data'], title: 'FSLI in the filing but not in the matrix',
    run: d => { const matrix = new Set(d.fslis.map(f => lc(f.name)))
      return (d.filedFslis ?? []).filter(f => !matrix.has(lc(f.name))).map(f => ({ record_type: 'filed-fslis', record_id: null, record_label: f.name,
        message: `${f.name} is in the ${f.filing ?? 'filing'} but not in the FSLI matrix.` })) } },

  // ── RCM ──
  { code: 'rcm.owner_not_in_directory', domain: 'RCM', severity: 'warning', centres: ['rcm', 'master_data'], title: 'Owner named in the RCM not found in the directory',
    run: d => d.people.length ? d.controls.filter(c => c.status === 'active' && c.owner_ref && !c.owner_person_id).map(c => ({ record_type: 'controls', record_id: c.id,
      record_label: c.control_ref, message: `${c.control_ref}'s owner "${c.owner_ref}" is not in the directory.` })) : [] },
  { code: 'rcm.incomplete', domain: 'RCM', severity: 'blocking', centres: ['rcm'], title: 'Control missing an owner, frequency or description',
    run: d => d.controls.filter(c => c.status === 'active').flatMap(c => {
      const missing = [!c.owner_person_id && 'an owner', !c.frequency && 'a frequency', !c.description && 'a description'].filter(Boolean)
      return missing.length ? [{ record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} has no ${missing.join(', ')}.` }] : []
    }) },
  { code: 'rcm.owner_left', domain: 'RCM', severity: 'warning', centres: ['rcm', 'master_data'], title: 'Control owned by someone who has left',
    run: d => { const people = by(d.people)
      return d.controls.filter(c => c.status === 'active' && c.owner_person_id && people.get(c.owner_person_id)?.active === false).map(c => ({
        record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref}'s owner ${people.get(c.owner_person_id!)!.full_name} is no longer with the company.` })) } },
  { code: 'rcm.not_confirmed', domain: 'RCM', severity: 'warning', centres: ['rcm'], title: 'Control not yet confirmed by its owner',
    run: d => d.controls.filter(c => c.status === 'active' && !c.confirmed_at).map(c => ({ record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} has not been confirmed by its control owner.` })) },
  { code: 'rcm.unlinked_value', domain: 'RCM', severity: 'warning', centres: ['rcm', 'master_data'], title: 'RCM value not found in master data',
    run: d => d.controls.filter(c => c.status === 'active' && c.suggestions?.unlinked?.length).map(c => ({ record_type: 'controls', record_id: c.id, record_label: c.control_ref,
      message: `${c.control_ref} names ${c.suggestions!.unlinked!.join(', ')}, not found in master data, so it is not linked.` })) },
  { code: 'rcm.preparer_is_reviewer', domain: 'RCM', severity: 'blocking', centres: ['rcm'], title: 'Same person prepares and reviews a control',
    run: d => { const controls = by(d.controls); const list = d.controlPeople ?? []
      const key = (p: { person_id: string | null, person_ref: string }) => p.person_id ?? lc(p.person_ref)
      const reviewers = new Set(list.filter(q => q.role === 'reviewer').map(q => k(q.control_id, key(q))))
      return [...new Set(list.filter(p => p.role === 'preparer' && !/^multiple$/i.test(p.person_ref) && reviewers.has(k(p.control_id, key(p)))).map(p => p.control_id))]
        .filter(id => controls.get(id)?.status === 'active').map(id => ({ record_type: 'controls', record_id: id, record_label: controls.get(id)!.control_ref, message: `${controls.get(id)!.control_ref} has the same person as preparer and reviewer.` })) } },
  { code: 'rcm.it_dependency_without_system', domain: 'RCM', severity: 'warning', centres: ['rcm', 'it_landscape'], title: 'Control relies on IT but names no system',
    run: d => { const it = new Set(['report', 'interface', 'automated_control', 'bot'])
      const hasSystem = new Set(d.dependencies.filter(x => x.kind === 'system').map(x => x.control_id))
      const usesIt = new Set(d.dependencies.filter(x => it.has(x.kind)).map(x => x.control_id))
      return d.controls.filter(c => c.status === 'active' && !c.system_id && !hasSystem.has(c.id)
        && (c.uses_reports || c.uses_bot || c.interface_control || usesIt.has(c.id)))
        .map(c => ({ record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} relies on a report, interface, automated control or BOT but names no IT system.` })) } },
  { code: 'rcm.no_process', domain: 'RCM', severity: 'warning', centres: ['rcm'], title: 'Control not linked to a business process',
    run: d => d.controls.filter(c => c.status === 'active' && !c.process_id).map(c => ({ record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} is not linked to a business process.` })) },
  { code: 'rcm.automated_without_system', domain: 'RCM', severity: 'warning', centres: ['rcm', 'it_landscape'], title: 'Automated control with no system',
    run: d => d.controls.filter(c => c.status === 'active' && c.nature === 'automated' && !c.system_id).map(c => ({ record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} is automated but names no IT system.` })) },
  { code: 'rcm.dependency_missing', domain: 'RCM', severity: 'blocking', centres: ['rcm'], title: 'Dependency on a record that does not exist',
    run: d => { const ids: Record<string, Set<string>> = { system: new Set(d.systems.map(x => x.id)), report: new Set(d.reports.map(x => x.id)), interface: new Set(d.interfaces.map(x => x.id)),
        service_org: new Set(d.serviceOrgs.map(x => x.id)), ai_use: new Set(d.aiUses.map(x => x.id)), dataset: new Set(d.datasets.map(x => x.id)) }
      const controls = by(d.controls)
      return d.dependencies.filter(x => !ids[x.kind].has(x.target_id)).map(x => ({ record_type: 'controls', record_id: x.control_id,
        record_label: controls.get(x.control_id)?.control_ref ?? 'control', message: `${controls.get(x.control_id)?.control_ref ?? 'A control'} relies on a ${x.kind.replace('_', ' ')} that is not in its inventory.` })) } },

  // ── scope and risk ──
  { code: 'scope.uncovered', domain: 'Scoping', severity: 'warning', centres: ['scope_risk', 'rcm'], title: 'In scope, with no control covering it',
    run: d => { const ents = by(d.entities); const fslis = by(d.fslis)
      // What active controls cover, worked out once: an FSLI at one entity, or at every entity.
      const controls = by(d.controls); const accounts = by(d.accounts)
      const atEntity = new Set<string>(); const everywhere = new Set<string>()
      for (const s of d.controlScope) {
        if (controls.get(s.control_id)?.status !== 'active') continue
        const fsli = s.fsli_id ?? (s.account_id !== null ? accounts.get(s.account_id)?.fsli_id ?? null : null)
        if (!fsli) continue
        if (s.entity_id === null) everywhere.add(fsli); else atEntity.add(k(s.entity_id, fsli))
      }
      const covered = (entity: string, fsli: string) => everywhere.has(fsli) || atEntity.has(k(entity, fsli))
      return d.scope.filter(s => !covered(s.entity_id, s.fsli_id)).map(s => ({ record_type: 'scope', record_id: null,
        record_label: `${ents.get(s.entity_id)?.code ?? '?'} · ${fslis.get(s.fsli_id)?.name ?? '?'}`,
        message: `${fslis.get(s.fsli_id)?.name} at ${ents.get(s.entity_id)?.name} is in scope for FY${d.fiscalYear} but no control covers it.` })) } },
  { code: 'scope.account_uncovered', domain: 'Scoping', severity: 'warning', centres: ['scope_risk', 'rcm'], title: 'Account in scope with no control',
    run: d => { const accounts = by(d.accounts)
      const coveredAccounts = new Set(d.controlScope.map(s => s.account_id).filter(Boolean))
      const coveredFslis = new Set(d.controlScope.filter(s => s.account_id === null && s.fsli_id !== null).map(s => s.fsli_id))
      return d.scopeAccounts.filter(id => !coveredAccounts.has(id) && !coveredFslis.has(accounts.get(id)?.fsli_id ?? null)).map(id => ({
        record_type: 'accounts', record_id: id, record_label: accounts.get(id)?.number ?? '?', message: `Account ${accounts.get(id)?.number} ${accounts.get(id)?.name} is in scope but no control covers it or its FSLI.` })) } },
  { code: 'risk.threshold_unjustified', domain: 'RCM', severity: 'warning', centres: ['rcm'], title: 'Threshold with no approved risk assessment',
    run: d => { const justified = new Set(d.riskAssessments.filter(r => r.status === 'approved' && r.document_url).map(r => r.trigger_control_id))
      return d.controls.filter(c => c.status === 'active' && c.uses_threshold && !justified.has(c.id)).map(c => ({
      record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `${c.control_ref} uses a threshold with no approved risk assessment linked to a document.` })) } },

  // ── flowcharts ──
  { code: 'flowchart.key_control_missing', domain: 'Flowcharts', severity: 'warning', centres: ['flowcharts', 'rcm'], title: 'Key control not on its process flowchart',
    run: d => { const onChart = new Set(d.flowchartControls.map(x => x.control_id))
      const charted = new Set(live(d.flowcharts).map(f => f.process_id).filter(Boolean))
      return d.controls.filter(c => c.status === 'active' && c.key_control && c.process_id && charted.has(c.process_id) && !onChart.has(c.id)).map(c => ({
        record_type: 'controls', record_id: c.id, record_label: c.control_ref, message: `Key control ${c.control_ref} is in a flowcharted process but on no flowchart.` })) } },
  { code: 'flowchart.lane_unsigned', domain: 'Flowcharts', severity: 'blocking', centres: ['flowcharts'], title: 'Flowchart sent on without every team’s sign-off',
    run: d => { const signed = new Set((d.signoffs ?? []).map(s => k(s.flowchart_id, s.lane_id, s.version)))
      return live(d.flowcharts).filter(f => f.status !== 'draft').flatMap(f => (f.graph?.lanes ?? [])
      .filter(l => !signed.has(k(f.id, l.id, f.version ?? 1)))
      .map(l => ({ record_type: 'flowcharts', record_id: f.id, record_label: `${f.ref} · ${l.team}`, message: `${l.team} has not signed off their part of ${f.ref} ${f.title}.` }))) } },
  { code: 'flowchart.control_not_in_rcm', domain: 'Flowcharts', severity: 'warning', centres: ['flowcharts', 'rcm'], title: 'Flowchart names a control that is not in the RCM',
    run: d => { const refs = new Set(d.controls.filter(c => c.status === 'active').map(c => lc(c.control_ref)))
      return live(d.flowcharts).flatMap(f => (f.graph?.nodes ?? []).filter(n => n.kind === 'control' && n.ref && !refs.has(lc(n.ref)))
        .map(n => ({ record_type: 'flowcharts', record_id: f.id, record_label: `${f.ref} · ${n.ref}`, message: `${f.ref} shows control ${n.ref}, which is not in the RCM.` }))) } },

  // ── IT landscape ──
  { code: 'it.system_without_control', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape', 'rcm'], title: 'IT system not linked to any control',
    run: d => { const used = new Set([...d.controls.map(c => c.system_id), ...d.dependencies.filter(x => x.kind === 'system').map(x => x.target_id)])
      return live(d.systems).filter(s => !used.has(s.id)).map(s => ({ record_type: 'systems', record_id: s.id, record_label: s.ref, message: `${s.ref} ${s.name} is not linked to any control in the RCM.` })) } },
  { code: 'it.automated_without_system', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Automated control with no source system',
    run: d => live(d.automatedControls ?? []).filter(a => !a.system_id).map(a => ({ record_type: 'automated-controls', record_id: a.id, record_label: a.ref, message: `${a.ref} is not linked to its source system.` })) },
  { code: 'workflow.report_not_on_control', domain: 'Control workflows', severity: 'warning', centres: ['control_workflows', 'it_landscape'], title: 'Workflow names a report the control does not rely on',
    run: d => { const controls = by(d.controls); const reports = by(d.reports)
      const linked = new Set(d.dependencies.filter(x => x.kind === 'report').map(x => k(x.control_id, x.target_id)))
      return live(d.workflows).flatMap(w => (w.content?.steps ?? []).filter(s => s.report_id && !linked.has(k(w.control_id, s.report_id)))
        .map(s => ({ record_type: 'control-workflows', record_id: w.id, record_label: controls.get(w.control_id)?.control_ref ?? 'workflow', message: `The workflow step "${s.title}" uses ${reports.get(s.report_id!)?.ref ?? 'a report'}, which is not linked to the control.` }))) } },
  { code: 'workflow.dependency_not_in_workflow', domain: 'Control workflows', severity: 'warning', centres: ['control_workflows', 'it_landscape'], title: 'Control relies on a report the workflow does not use',
    run: d => { const controls = by(d.controls); const reports = by(d.reports)
      const reportDeps = groupBy(d.dependencies.filter(x => x.kind === 'report'), x => x.control_id)
      return live(d.workflows).filter(w => w.content && w.content.example === false).flatMap(w => { const used = new Set((w.content!.steps ?? []).map(s => s.report_id))
        return (reportDeps.get(w.control_id) ?? []).filter(x => !used.has(x.target_id))
        .map(x => ({ record_type: 'control-workflows', record_id: w.id, record_label: `${controls.get(w.control_id)?.control_ref ?? 'workflow'} · ${reports.get(x.target_id)?.ref ?? 'report'}`, message: `${controls.get(w.control_id)?.control_ref ?? 'A control'} relies on ${reports.get(x.target_id)?.ref ?? 'a report'}, but no step of its workflow uses it.` })) }) } },
  { code: 'it.system_outside_itgc', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape', 'rcm'], title: 'Control relies on a system outside ITGC scope',
    run: d => { const systems = by(d.systems); const controls = by(d.controls)
      const pairs = [...d.dependencies.filter(x => x.kind === 'system').map(x => [x.control_id, x.target_id] as const),
        ...d.controls.filter(c => c.system_id).map(c => [c.id, c.system_id!] as const)]
      const seen = new Set<string>()
      return pairs.filter(([c, s]) => { const k = c + s; if (seen.has(k)) return false; seen.add(k); const sys = systems.get(s); return !!sys && !sys.itgc_in_scope && controls.get(c)?.status === 'active' })
        .map(([c, s]) => ({ record_type: 'systems', record_id: s, record_label: systems.get(s)!.ref,
          message: `${controls.get(c)!.control_ref} relies on ${systems.get(s)!.name}, which is not in ITGC scope.` })) } },
  { code: 'it.key_report_without_procedure', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Key report with no completeness and accuracy procedure',
    run: d => live(d.reports).filter(r => r.key_report && !r.ca_procedure).map(r => ({ record_type: 'reports', record_id: r.id, record_label: r.ref, message: `Key report ${r.ref} ${r.name} has no completeness and accuracy procedure.` })) },
  { code: 'it.report_without_system', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Report with no parent system',
    run: d => live(d.reports).filter(r => !r.system_id).map(r => ({ record_type: 'reports', record_id: r.id, record_label: r.ref, message: `${r.ref} ${r.name} is not linked to its parent system.` })) },
  { code: 'it.report_without_name', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Report with an ID but no name',
    run: d => live(d.reports).filter(r => !r.name?.trim() || r.name.trim().toLowerCase() === r.ref.trim().toLowerCase()).map(r => ({ record_type: 'reports', record_id: r.id, record_label: r.ref, message: `${r.ref} has no name, so owners cannot recognise it. Add its name from the RCM.` })) },
  { code: 'it.report_same_name', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Two report IDs with the same name',
    run: d => { const by = new Map<string, Report[]>(); live(d.reports).forEach(r => { const k = r.name.trim().toLowerCase(); if (k && k !== r.ref.trim().toLowerCase()) by.set(k, [...(by.get(k) ?? []), r]) })
      return [...by.values()].filter(x => x.length > 1).map(x => ({ record_type: 'reports', record_id: x[0].id, record_label: x.map(r => r.ref).join(', '), message: `${x.map(r => r.ref).join(' and ')} are both called “${x[0].name}”. Check whether they are the same report.` })) } },
  { code: 'it.system_looks_combined', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'One system record that names several systems',
    run: d => live(d.systems).filter(x => splitSystemNames(x.name).length > 1).map(x => ({ record_type: 'systems', record_id: x.id, record_label: x.ref, message: `${x.ref} “${x.name}” looks like ${splitSystemNames(x.name).length} systems: ${splitSystemNames(x.name).join(', ')}. Each needs its own record, IT owner and ITGC scope.` })) },
  { code: 'it.dependency_before_system', domain: 'IT landscape', severity: 'blocking', centres: ['it_landscape'], title: 'Dependency approved before its system was validated',
    run: d => { const systems = by(d.systems)
      return live(d.reports).filter(r => r.status === 'approved' && r.system_id && systems.get(r.system_id)?.status !== 'approved').map(r => ({
        record_type: 'reports', record_id: r.id, record_label: r.ref, message: `${r.ref} is approved but its system ${systems.get(r.system_id!)?.name ?? ''} is not validated yet.` })) } },
  { code: 'it.interface_without_control', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Interface with no control over it',
    run: d => live(d.interfaces).filter(i => !i.control_id).map(i => ({ record_type: 'interfaces', record_id: i.id, record_label: i.ref, message: `Interface ${i.ref} ${i.name} has no control over it.` })) },

  // ── service organisations ──
  { code: 'vendor.soc_out_of_date', domain: 'Service organisations', severity: 'warning', centres: ['it_landscape'], title: 'Relied-on vendor without a current SOC report',
    run: d => { const relied = new Set(d.dependencies.filter(x => x.kind === 'service_org').map(x => x.target_id)); const limit = new Date(); limit.setFullYear(limit.getFullYear() - 1)
      return live(d.serviceOrgs).filter(s => relied.has(s.id)).filter(s => s.soc_report === 'none' || !s.soc_period_end || new Date(s.soc_period_end) < limit).map(s => ({
        record_type: 'service-orgs', record_id: s.id, record_label: s.ref, message: `${s.name} is relied on but has no SOC report covering the last twelve months.` })) } },
  { code: 'vendor.cuec_unmapped', domain: 'Service organisations', severity: 'warning', centres: ['service_orgs'], title: 'CUEC not mapped to a control',
    run: d => live(d.cuecs).filter(c => !c.control_id).map(c => ({ record_type: 'cuecs', record_id: c.id, record_label: c.ref, message: `CUEC ${c.ref} is not mapped to an RCM control.` })) },

  // ── AI in controls ──
  { code: 'ai.undocumented', domain: 'AI in controls', severity: 'warning', centres: ['it_landscape'], title: 'AI use with no owner or documentation',
    run: d => live(d.aiUses).flatMap(a => { const missing = [!a.owner_person_id && 'an owner', !a.documentation_url && 'documentation'].filter(Boolean)
      return missing.length ? [{ record_type: 'ai-uses', record_id: a.id, record_label: a.ref, message: `${a.name} has no ${missing.join(' or ')}.` }] : [] }) },

  // ── input data ──
  // The platform map: each IT dependency and AI use links to at least one control and one IT system;
  // each input dataset to at least one IT system, through the record it comes from.
  { code: 'it.report_without_control', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape', 'rcm'], title: 'Report no control relies on',
    run: d => { const used = linkedTo(d, 'report')
      return live(d.reports).filter(r => !used.has(r.id)).map(r => ({ record_type: 'reports', record_id: r.id, record_label: r.ref, message: `${r.ref} ${r.name} is not linked to any control.` })) } },
  { code: 'it.automated_without_control', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape', 'rcm'], title: 'Automated control not linked to its control',
    run: d => { const used = linkedTo(d, 'automated_control')
      return live(d.automatedControls ?? []).filter(a => !a.control_id && !used.has(a.id)).map(a => ({ record_type: 'automated-controls', record_id: a.id, record_label: a.ref, message: `${a.ref} is not linked to a control in the RCM.` })) } },
  { code: 'it.bot_unlinked', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'BOT without a control or an IT system',
    run: d => { const used = linkedTo(d, 'bot')
      return live(d.bots ?? []).flatMap(b => { const missing = [!used.has(b.id) && 'a control', !b.system_id && 'an IT system'].filter(Boolean)
        return missing.length ? [{ record_type: 'bots', record_id: b.id, record_label: b.ref, message: `${b.ref} ${b.name} is not linked to ${missing.join(' or ')}.` }] : [] }) } },
  { code: 'ai.unlinked', domain: 'AI in controls', severity: 'warning', centres: ['it_landscape'], title: 'AI use without a control or an IT system',
    run: d => { const used = linkedTo(d, 'ai_use')
      return live(d.aiUses).flatMap(a => { const missing = [!used.has(a.id) && 'a control', !a.system_id && 'an IT system'].filter(Boolean)
        return missing.length ? [{ record_type: 'ai-uses', record_id: a.id, record_label: a.ref, message: `${a.ref} ${a.name} is not linked to ${missing.join(' or ')}.` }] : [] }) } },
  { code: 'it.interface_without_system', domain: 'IT landscape', severity: 'warning', centres: ['it_landscape'], title: 'Interface without its systems',
    run: d => live(d.interfaces).flatMap(i => { const missing = [!i.source_system_id && 'the system it comes from', !i.target_system_id && 'the system it goes to'].filter(Boolean)
      return missing.length ? [{ record_type: 'interfaces', record_id: i.id, record_label: i.ref, message: `${i.ref} ${i.name} does not name ${missing.join(' or ')}.` }] : [] }) },
  { code: 'data.no_system', domain: 'Input data', severity: 'warning', centres: ['input_data'], title: 'Dataset not linked to an IT system',
    run: d => live(d.datasets).filter(x => x.source_id && !datasetSystem(d, x)).map(x => ({ record_type: 'datasets', record_id: x.id, record_label: x.ref,
      message: `${x.name} comes from a record with no IT system, so where the data lives is not known.` })) },
  { code: 'data.no_source', domain: 'Input data', severity: 'warning', centres: ['input_data'], title: 'Dataset with no source or owner',
    run: d => live(d.datasets).flatMap(x => { const missing = [!x.source_id && 'a source record', !x.owner_person_id && 'an owner'].filter(Boolean)
      return missing.length ? [{ record_type: 'datasets', record_id: x.id, record_label: x.ref, message: `${x.name} has no ${missing.join(' or ')}.` }] : [] }) }
]

/** Every finding for the company, from the checks of the centres it has on. */
export function runChecks (d: OrgData): Finding[] {
  const on = new Set(d.centres)
  // One check failing on unexpected data is logged and skipped: the rest still run, and the page still opens.
  const safe = (c: Check) => { try { return c.run(d) } catch (e) { console.error('integrity check failed', c.code, (e as Error)?.message); return [] } }
  return CHECKS.filter(c => c.centres.every(x => on.has(x))).flatMap(c => safe(c).map(f => ({
    ...f, check_code: c.code, domain: c.domain, severity: c.severity,
    fingerprint: [c.code, f.record_type ?? '', f.record_id ?? '', f.record_label].join(':')
  })))
}

/** Which checks could not run because a centre they need is off. */
export const skippedChecks = (d: OrgData) => { const on = new Set(d.centres); return CHECKS.filter(c => !c.centres.every(x => on.has(x))).map(c => ({ code: c.code, title: c.title })) }
