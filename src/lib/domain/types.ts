// The company's data as the checks and reports read it. Loaded once per run
// (src/lib/api/data.ts); the functions that use it are pure, so they are
// tested without a database.

export type Entity = { id: string, code: string, name: string, segment: string | null, business_unit?: string | null, region: string | null, country: string | null, parent_code: string | null }
export type Fsli = { id: string, name: string, statement: string | null }
export type Account = { id: string, number: string, name: string, fsli_id: string | null }
export type Process = { id: string, code: string | null, name: string }
export type FsliProcess = { fsli_id: string, process_id: string, relation: 'P' | 'S' | 'Pv' }
export type Person = { id: string, employee_id: string, email: string | null, full_name: string, active: boolean }
export type Control = {
  id: string, control_ref: string, name: string, description: string | null, process_id: string | null, owner_person_id: string | null, owner_ref?: string | null,
  frequency: string | null, nature: 'manual' | 'it_dependent' | 'automated', key_control: boolean, uses_threshold: boolean,
  system_id: string | null, status: 'active' | 'removed', confirmed_at?: string | null, uses_reports?: boolean, uses_bot?: boolean, uses_it?: boolean, interface_control?: boolean,
  suggestions?: { unlinked?: string[] } | null, data_sensitivity?: string | null, ownership_disputed_at?: string | null
}
export type ControlPerson = { control_id: string, role: 'preparer' | 'reviewer', person_id: string | null, person_ref: string }
export type AutomatedControl = Prepared & { ref: string, control_id: string | null, system_id: string | null }
export type Bot = Prepared & { ref: string, name: string, system_id: string | null }
export type ControlScope = { control_id: string, entity_id: string | null, fsli_id: string | null, account_id: string | null }
export type Prepared = { id: string, status: 'draft' | 'in_review' | 'approved' | 'archived', approved_at: string | null, sod_waived: boolean }
export type System = Prepared & { ref: string, name: string, owner_person_id: string | null, itgc_in_scope: boolean, category?: string | null }
export type Report = Prepared & { ref: string, name: string, system_id: string | null, key_report: boolean, ca_procedure: string | null, itgc_in_scope?: boolean, report_type?: string | null }
export type Interface = Prepared & { ref: string, name: string, source_system_id: string | null, target_system_id: string | null, control_id: string | null }
export type ServiceOrg = Prepared & { ref: string, name: string, soc_report: string | null, soc_period_end: string | null, bridge_letter_until: string | null }
export type Cuec = Prepared & { ref: string, service_org_id: string, control_id: string | null }
export type AiUse = Prepared & { ref: string, name: string, owner_person_id: string | null, documentation_url: string | null, system_id?: string | null }
export type Dataset = Prepared & { ref: string, name: string, kind: string, source_id: string | null, owner_person_id: string | null }
export type Flowchart = Prepared & { ref: string, title: string, process_id: string | null, version?: number, graph?: FlowGraph }
export type RiskAssessment = Prepared & { ref: string, name: string, document_url: string | null, trigger_control_id: string | null }
export type Workflow = Prepared & { control_id: string, content?: { example?: boolean, steps?: { title: string, report_id?: string | null }[] } | null }
export type Dependency = { control_id: string, kind: 'system' | 'report' | 'interface' | 'automated_control' | 'bot' | 'service_org' | 'ai_use' | 'dataset', target_id: string }
export type ScopeCell = { entity_id: string, fsli_id: string }

export type Lane = { id: string, team: string, /** Drawn layout: the lane's height, and where its name sits. */ h?: number, ly?: number }
export type FlowNode = { id: string, label: string, lane?: string, kind?: 'start' | 'step' | 'decision' | 'control' | 'risk' | 'assessment' | 'system' | 'report' | 'interface' | 'ai' | 'vendor' | 'end', ref?: string,
  /** Who does the step and when; who in full, for the step table. */ who?: string, when?: string, who_full?: string,
  /** The label as drawn, line by line; and what the step table says about it. */ lines?: string[], note?: string, system?: string,
  /** Drawn layout: the step's top-left corner. */ at?: [number, number] }
export type FlowGraph = { lanes: Lane[], nodes: FlowNode[], edges: { from: string, to: string, label?: string, /** Drawn layout: the arrow's path and its label's place. */ path?: string, at?: [number, number] }[],
  /** Drawn layout: laid out by hand, at this size, rather than step by step. */ size?: [number, number] }
export type Signoff = { flowchart_id: string, lane_id: string, team: string, version: number }

export type OrgData = {
  centres: string[]
  fiscalYear: number
  filedFslis?: { name: string, filing: string | null }[]
  signoffs?: Signoff[]
  entities: Entity[], fslis: Fsli[], accounts: Account[], processes: Process[], fsliProcess: FsliProcess[], people: Person[]
  controls: Control[], controlScope: ControlScope[], dependencies: Dependency[]
  scope: ScopeCell[], scopeAccounts: string[]
  riskAssessments: RiskAssessment[], flowcharts: Flowchart[], flowchartControls: { flowchart_id: string, control_id: string }[], workflows: Workflow[]
  controlPeople?: ControlPerson[], automatedControls?: AutomatedControl[], bots?: Bot[]
  systems: System[], reports: Report[], interfaces: Interface[], serviceOrgs: ServiceOrg[], cuecs: Cuec[], aiUses: AiUse[], datasets: Dataset[]
}
