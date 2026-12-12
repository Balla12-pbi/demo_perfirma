// Load a company's data for the checks and reports, under the user's
// row-level security. One round of parallel reads, shared by everything in one render.
import { cache } from 'react'
import type { OrgData } from '@/lib/domain/types'
import type { Ctx } from './context'
import { allRows } from './queries'

const PREP = 'id, status, approved_at, sod_waived'

/**
 * Every table the checks, reports and dashboards read, for one company and year.
 * light: leaves out each flowchart's drawing, each workflow's content and each control's
 * suggestions, the large fields only the checks, reports and analytics read. Dashboards use it.
 * Cached for one server render, so a layout and its page (or two parts of a page) read once.
 */
export const loadOrgData = cache(async (c: Ctx, fiscalYear: number, light = false): Promise<OrgData> => {
  const q = <T>(table: string, cols: string, narrow?: (b: any) => any) => allRows<T>(c, table, cols, narrow)
  const [entities, fslis, accounts, processes, fsliProcess, people, controls, controlScope, dependencies, scope, scopeAccounts,
    riskAssessments, flowcharts, flowchartControls, workflows, systems, reports, interfaces, serviceOrgs, cuecs, aiUses, datasets,
    filedFslis, signoffs, controlPeople, automatedControls, bots] = await Promise.all([
    q<any>('entities', 'id, code, name, segment, business_unit, region, country, parent_code'),
    q<any>('fslis', 'id, name, statement'),
    q<any>('accounts', 'id, number, name, fsli_id'),
    q<any>('processes', 'id, code, name'),
    q<any>('fsli_process', 'fsli_id, process_id, relation'),
    q<any>('people', 'id, employee_id, email, full_name, active, team'),
    q<any>('rcm_controls', 'data_sensitivity, ownership_disputed_at, id, control_ref, name, description, process_id, owner_person_id, owner_ref, frequency, nature, key_control, uses_threshold, system_id, status, confirmed_at, uses_reports, uses_bot, uses_it, interface_control' + (light ? '' : ', suggestions')),
    q<any>('control_scope', 'control_id, entity_id, fsli_id, account_id'),
    q<any>('control_dependencies', 'control_id, kind, target_id'),
    q<any>('scope_cells', 'entity_id, fsli_id', b => b.eq('fiscal_year', fiscalYear)),
    q<any>('scope_accounts', 'account_id', b => b.eq('fiscal_year', fiscalYear)),
    q<any>('risk_assessments', `${PREP}, ref, name, document_url, trigger_control_id`),
    q<any>('flowcharts', `${PREP}, ref, title, process_id, version${light ? '' : ', graph'}`),
    q<any>('flowchart_controls', 'flowchart_id, control_id'),
    q<any>('control_workflows', `${PREP}, control_id${light ? '' : ', content'}`),
    q<any>('it_systems', `${PREP}, ref, name, owner_person_id, itgc_in_scope, category`),
    q<any>('reports', `${PREP}, ref, name, system_id, key_report, ca_procedure, itgc_in_scope, report_type`),
    q<any>('interfaces', `${PREP}, ref, name, source_system_id, target_system_id, control_id`),
    q<any>('service_orgs', `${PREP}, ref, name, soc_report, soc_period_end, bridge_letter_until`),
    q<any>('cuecs', `${PREP}, ref, service_org_id, control_id`),
    q<any>('ai_uses', `${PREP}, ref, name, owner_person_id, documentation_url, system_id`),
    q<any>('input_datasets', `${PREP}, ref, name, kind, source_id, owner_person_id`),
    q<any>('filed_fslis', 'name, filing'),
    q<any>('flowchart_signoffs', 'flowchart_id, lane_id, team, version'),
    q<any>('control_people', 'control_id, role, person_id, person_ref'),
    q<any>('automated_controls', `${PREP}, ref, control_id, system_id`),
    q<any>('bots', `${PREP}, ref, name, system_id`)
  ])
  return { controlPeople, automatedControls, bots, centres: c.centres, fiscalYear, filedFslis, signoffs, entities, fslis, accounts, processes, fsliProcess, people, controls, controlScope, dependencies,
    scope, scopeAccounts: scopeAccounts.map((x: { account_id: string }) => x.account_id),
    riskAssessments, flowcharts, flowchartControls, workflows, systems, reports, interfaces, serviceOrgs, cuecs, aiUses, datasets }
})
