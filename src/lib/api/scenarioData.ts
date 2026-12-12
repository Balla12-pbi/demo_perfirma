// The company's records the scenario analysis traces through, read once per request.
import { cache } from 'react'
import type { Ctx } from './context'
import { allRows } from './queries'
import type { ScenData } from '@/lib/domain/scenario'

export const scenarioData = cache(async (c: Ctx): Promise<ScenData> => {
  const live = (q: any) => q.neq('status', 'archived')
  const [controls, systems, reports, ai, bots, automated, interfaces, vendors, cuecs, deps, people, roles, processes] = await Promise.all([
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, key_control, owner_person_id, risk_ref, process_id, system_id', q => q.eq('status', 'active')),
    allRows<any>(c, 'it_systems', 'id, ref, name, itgc_in_scope, service_org_id', live), allRows<any>(c, 'reports', 'id, ref, name, system_id', live),
    allRows<any>(c, 'ai_uses', 'id, ref, name, system_id', live), allRows<any>(c, 'bots', 'id, ref, name, system_id', live),
    allRows<any>(c, 'automated_controls', 'id, ref, technical_name, system_id, control_id', live), allRows<any>(c, 'interfaces', 'id, ref, name, source_system_id, target_system_id, control_id', live),
    allRows<any>(c, 'service_orgs', 'id, ref, name, soc_report, soc_period_end', live), allRows<any>(c, 'cuecs', 'ref, service_org_id, control_id', live),
    allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id'), allRows<any>(c, 'people', 'id, full_name, active'),
    allRows<any>(c, 'control_people', 'control_id, role, person_id'), allRows<any>(c, 'processes', 'id, name')
  ])
  const name = new Map(people.map(p => [p.id, p.full_name as string])); const proc = new Map(processes.map(p => [p.id, p.name as string]))
  return {
    controls: controls.map(x => ({ id: x.id, ref: x.control_ref, name: x.name, key: !!x.key_control, ownerId: x.owner_person_id, owner: x.owner_person_id ? name.get(x.owner_person_id) ?? null : null,
      risk: x.risk_ref, process: x.process_id ? proc.get(x.process_id) ?? null : null, systemId: x.system_id })),
    systems: systems.map(x => ({ id: x.id, ref: x.ref, name: x.name, itgc: !!x.itgc_in_scope, serviceOrgId: x.service_org_id ?? null })),
    reports: reports.map(x => ({ id: x.id, ref: x.ref, name: x.name, systemId: x.system_id })), ai: ai.map(x => ({ id: x.id, ref: x.ref, name: x.name, systemId: x.system_id ?? null })),
    bots: bots.map(x => ({ id: x.id, ref: x.ref, name: x.name, systemId: x.system_id })),
    automated: automated.map(x => ({ id: x.id, ref: x.ref, name: x.technical_name ?? x.ref, systemId: x.system_id, controlId: x.control_id })),
    interfaces: interfaces.map(x => ({ id: x.id, ref: x.ref, name: x.name, from: x.source_system_id, to: x.target_system_id, controlId: x.control_id })),
    serviceOrgs: vendors.map(x => ({ id: x.id, ref: x.ref, name: x.name, soc: x.soc_report, socEnd: x.soc_period_end })),
    cuecs: cuecs.map(x => ({ ref: x.ref, serviceOrgId: x.service_org_id, controlId: x.control_id })),
    deps, people: people.filter(p => p.active !== false).map(p => ({ id: p.id, ref: '', name: p.full_name })), roles
  }
})
