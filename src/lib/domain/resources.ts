// Every kind of record the platform keeps, described once. The API, the
// validation and the screens are all built from this list, so a new centre
// is a new entry here and a table in a migration — not new routes or pages.
import { z } from 'zod'
import type { CentreKey } from './centres'
import { AI_PROVIDERS, COUNTRIES, FREQUENCIES, INTERFACE_DIRECTIONS, REGIONS, REPORTING_TOOLS } from './lists'

export type FieldType = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'url' | 'ref' | 'json' | 'uuid' | 'datafields'

export type Field = {
  name: string
  label: string
  type: FieldType
  required?: boolean
  options?: readonly string[]
  // For a 'ref': the resource it points at, shown by that resource's label field.
  ref?: string
  // Shown as a column in the list.
  list?: boolean
  max?: number
  // A heading the field sits under in the form.
  section?: string
  // Greyed out in the form unless this other field has this value.
  when?: { field: string, is: unknown }
  // Who fills it in, for records reviewed in three parts: the control (business) owner, IT, or compliance.
  by?: FieldBy
  // A text field offered as a dropdown: a fixed list, or a list from the company's master data.
  // A value already held that is not on it stays, marked as such.
  choices?: readonly string[] | ListSource
  // A text field that is the source of a list: typed, with what is already used offered as you type.
  suggest?: ListSource
}
export type ListSource = 'segments' | 'teams'
export type FieldBy = 'owner' | 'it' | 'compliance'
export const BY_LABEL: Record<FieldBy, { title: string, what: string }> = {
  owner: { title: 'Control owner', what: 'What it is for and how it is checked when the control runs' },
  it: { title: 'IT', what: 'The technical details: where it comes from and how it is built and changed' },
  compliance: { title: 'Compliance', what: 'Whether it is key and in scope, and the assurance relied on' }
}

export type Resource = {
  key: string
  table: string
  centre: CentreKey
  label: string
  singular: string
  // The business key, unique within a company.
  keyField: string
  // The field a reference to this resource shows.
  labelField: string
  // Prepared records go draft → review → approved; master data does not.
  workflow: boolean
  // Who may write: the second line ('steward') or anyone who prepares ('editor').
  write: 'steward' | 'editor'
  fields: Field[]
  order: string
  // Kept and used, but not a page of its own (edited from the record it belongs to).
  hidden?: boolean
  // Links from controls use this kind.
  dependencyKind?: string
  // A sentence under the page title.
  note?: string
  // Where the records come from, and what to call several, for the card in its centre.
  origin?: string
  plural?: string
}

const FREQ = ['continuous', 'daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual', 'event_driven'] as const

export const RESOURCES: Resource[] = [
  // ── master data ──
  { key: 'entities', table: 'entities', centre: 'master_data', label: 'Entities', singular: 'entity', keyField: 'code', labelField: 'name',
    workflow: false, write: 'steward', order: 'code', fields: [
      { name: 'code', label: 'Entity code', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Name', type: 'text', required: true, list: true },
      { name: 'segment', label: 'Segment', type: 'text', list: true },
      { name: 'business_unit', label: 'Business unit', type: 'text', list: true },
      { name: 'region', label: 'Region', type: 'text', list: true },
      { name: 'country', label: 'Country', type: 'text', list: true },
      { name: 'parent_code', label: 'Parent entity code', type: 'text' }] },
  { key: 'fslis', table: 'fslis', centre: 'master_data', label: 'FSLIs', singular: 'FSLI', keyField: 'name', labelField: 'name',
    workflow: false, write: 'steward', order: 'name', fields: [
      { name: 'name', label: 'FSLI', type: 'text', required: true, list: true },
      { name: 'statement', label: 'Statement', type: 'select', options: ['balance_sheet', 'income_statement', 'disclosure'], list: true }] },
  { key: 'accounts', table: 'accounts', centre: 'master_data', label: 'Chart of accounts', singular: 'account', keyField: 'number', labelField: 'name',
    workflow: false, write: 'steward', order: 'number', fields: [
      { name: 'number', label: 'Account number', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Account name', type: 'text', required: true, list: true },
      { name: 'fsli_id', label: 'FSLI', type: 'ref', ref: 'fslis', list: true }] },
  { key: 'processes', table: 'processes', centre: 'master_data', label: 'Business processes', singular: 'process', keyField: 'name', labelField: 'name',
    workflow: false, write: 'steward', order: 'name', fields: [
      { name: 'code', label: 'Code', type: 'text', list: true, max: 20 },
      { name: 'name', label: 'Process', type: 'text', required: true, list: true }] },
  { key: 'filed-fslis', table: 'filed_fslis', centre: 'master_data', label: 'FSLIs as filed', singular: 'filed FSLI', keyField: 'name', labelField: 'name',
    workflow: false, write: 'steward', order: 'name', fields: [
      { name: 'name', label: 'FSLI as it appears in the filing', type: 'text', required: true, list: true },
      { name: 'filing', label: 'Filing', type: 'select', options: ['10-K', '10-Q', '20-F', 'annual_report'], list: true }] },
  { key: 'people', table: 'people', centre: 'master_data', label: 'Directory', singular: 'person', keyField: 'employee_id', labelField: 'full_name',
    workflow: false, write: 'steward', order: 'full_name', fields: [
      { name: 'employee_id', label: 'Employee ID', type: 'text', required: true, list: true, max: 50 },
      { name: 'full_name', label: 'Name', type: 'text', required: true, list: true },
      { name: 'email', label: 'Email', type: 'text', list: true },
      { name: 'title', label: 'Title', type: 'text' },
      { name: 'team', label: 'Team', type: 'text', list: true },
      { name: 'manager_employee_id', label: 'Manager employee ID', type: 'text' },
      { name: 'active', label: 'Still with the company', type: 'boolean', list: true }] },
  // The company's own regulations, added to Perfirma's standard list (which needs no upkeep here).
  { key: 'regulations', table: 'regulations', centre: 'master_data', label: 'Regulations', singular: 'regulation', keyField: 'code', labelField: 'short_name',
    workflow: false, write: 'steward', order: 'short_name', fields: [
      { name: 'code', label: 'Code (capitals, for example FRAUD)', type: 'text', required: true, list: true, max: 40 },
      { name: 'short_name', label: 'Short name', type: 'text', required: true, list: true, max: 60 },
      { name: 'name', label: 'Full name', type: 'text', required: true, list: true, max: 200 },
      { name: 'country', label: 'Country', type: 'select', required: true, options: ['UK', 'US', 'CA', 'IE', 'EU', 'other'], list: true },
      { name: 'kind', label: 'Kind', type: 'select', required: true, options: ['internal_control', 'record_keeping', 'data_protection', 'data_transfer', 'cyber_ai', 'other'] },
      { name: 'regulator', label: 'Regulator', type: 'text', max: 200 },
      { name: 'summary', label: 'What it asks for', type: 'textarea', max: 2000 },
      { name: 'active', label: 'In use', type: 'boolean', list: true }] },

  // ── RCM (core) ──
  { key: 'controls', origin: 'From the GRC extract', plural: 'controls', table: 'rcm_controls', centre: 'rcm', label: 'RCM inventory', singular: 'control', keyField: 'control_ref', labelField: 'control_ref',
    workflow: false, write: 'steward', order: 'control_ref', fields: [
      { name: 'control_ref', label: 'Control ID', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Control', type: 'text', required: true, list: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'objective', label: 'Control objective', type: 'textarea' },
      { name: 'risk_ref', label: 'Risk ID', type: 'text' },
      { name: 'risk_description', label: 'Risk', type: 'textarea' },
      { name: 'process_id', label: 'Process', type: 'ref', ref: 'processes', list: true },
      { name: 'owner_person_id', label: 'Owner', type: 'ref', ref: 'people', list: true },
      { name: 'owner_ref', label: 'Owner as named in the RCM', type: 'text' },
      { name: 'frequency', label: 'Frequency', type: 'select', options: FREQ, list: true },
      { name: 'nature', label: 'Nature', type: 'select', options: ['manual', 'it_dependent', 'automated'], list: true },
      { name: 'key_control', label: 'Key control', type: 'boolean', list: true },
      { name: 'uses_threshold', label: 'Uses a threshold', type: 'boolean' },
      { name: 'threshold_note', label: 'Threshold', type: 'text' },
      { name: 'system_id', label: 'System (automated)', type: 'ref', ref: 'systems' },
      { name: 'status', label: 'Status', type: 'select', options: ['active', 'removed'], list: true }] },
  { key: 'dependencies', table: 'control_dependencies', centre: 'rcm', label: 'Control dependencies', singular: 'dependency', keyField: 'id', labelField: 'kind',
    workflow: false, write: 'editor', order: 'created_at', hidden: true, fields: [
      { name: 'control_id', label: 'Control', type: 'ref', ref: 'controls', required: true, list: true },
      { name: 'kind', label: 'Relies on', type: 'select', options: ['system', 'report', 'interface', 'automated_control', 'bot', 'service_org', 'ai_use', 'dataset'], required: true, list: true },
      { name: 'target_id', label: 'Record', type: 'uuid', required: true, list: true }] },
  { key: 'control-workflows', origin: 'Drafted from the RCM', plural: 'workflows', table: 'control_workflows', centre: 'control_workflows', label: 'Control workflows', singular: 'control workflow', keyField: 'control_id', labelField: 'control_id',
    workflow: true, write: 'editor', order: 'created_at', fields: [
      { name: 'control_id', label: 'Control', type: 'ref', ref: 'controls', required: true, list: true },
      { name: 'steps', label: 'Steps', type: 'json' },
      { name: 'evidence', label: 'Evidence the control produces', type: 'json' }] },

  // ── Scope and risk ──
  { key: 'risk-assessments', origin: 'From thresholds in the RCM', plural: 'assessments', table: 'risk_assessments', centre: 'rcm', label: 'Risk assessment repository', singular: 'risk assessment', keyField: 'ref', labelField: 'name',
    workflow: true, write: 'editor', order: 'ref', fields: [
      { name: 'ref', label: 'Ref', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Name', type: 'text', required: true, list: true },
      { name: 'fiscal_year', label: 'Fiscal year', type: 'number', list: true },
      { name: 'entity_id', label: 'Entity', type: 'ref', ref: 'entities', list: true },
      { name: 'fsli_id', label: 'FSLI (blank = entity-wide)', type: 'ref', ref: 'fslis', list: true },
      { name: 'document_url', label: 'Document link', type: 'url' }] },

  // ── Flowcharts ──
  { key: 'flowcharts', table: 'flowcharts', centre: 'flowcharts', label: 'Flowchart repository', singular: 'flowchart', keyField: 'ref', labelField: 'title',
    workflow: true, write: 'editor', order: 'ref', fields: [
      { name: 'ref', label: 'Ref', type: 'text', required: true, list: true, max: 50 },
      { name: 'title', label: 'Title', type: 'text', required: true, list: true },
      { name: 'process_id', label: 'Process', type: 'ref', ref: 'processes', list: true },
      { name: 'graph', label: 'Flowchart (nodes, edges, lanes)', type: 'json' },
      { name: 'source_docs', label: 'Source documents', type: 'json' }] },

  // ── IT landscape (core) ──
  { key: 'systems', origin: 'From confirmed IT dependencies', plural: 'systems', table: 'it_systems', centre: 'it_landscape', label: 'IT systems inventory', singular: 'IT system', keyField: 'ref', labelField: 'name', dependencyKind: 'system',
    workflow: true, write: 'editor', order: 'ref', note: 'Created from the IT dependencies each control owner confirms. Compliance allocates an IT owner, IT confirms the system, compliance confirms the scope. Systems are validated before their dependencies.', fields: [
      { name: 'ref', label: 'IT system ID', type: 'text', required: true, list: true, max: 50, section: 'The system' },
      { name: 'name', label: 'System', type: 'text', required: true, list: true, section: 'The system' },
      { name: 'technical_name', label: 'Technical name', type: 'text', section: 'The system' },
      { name: 'description', label: 'Description of the system', type: 'textarea', section: 'The system' },
      { name: 'category', label: 'Category', type: 'select', options: ['it_system', 'cloud_application', 'middleware', 'ticketing_system', 'other'], list: true, section: 'The system' },
      { name: 'system_type', label: 'Type', type: 'select', options: ['in_house', 'packaged', 'third_party', 'outsourced_service_org', 'iaas_paas'], section: 'The system' },
      { name: 'vendor', label: 'Vendor', type: 'text', section: 'The system' },
      { name: 'hosting', label: 'Hosting', type: 'select', options: ['on_premise', 'cloud', 'saas', 'hybrid'], section: 'The system' },
      { name: 'version', label: 'Version or release', type: 'text', section: 'The system' },
      { name: 'database_note', label: 'Database', type: 'text', section: 'The system' },
      { name: 'sign_in', label: 'How people sign in', type: 'text', section: 'The system' },
      { name: 'environments', label: 'Environments, separated by commas', type: 'text', section: 'The system' },
      { name: 'user_count', label: 'Users', type: 'text', section: 'The system' },
      { name: 'live_since', label: 'Live since', type: 'date', section: 'The system' },
      { name: 'owner_person_id', label: 'IT owner', type: 'ref', ref: 'people', list: true, section: 'Owners' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'Owners' },
      { name: 'segment', label: 'Segment', type: 'text', section: 'Where it is used' },
      { name: 'region', label: 'Region', type: 'text', section: 'Where it is used' },
      { name: 'entity_id', label: 'Entity', type: 'ref', ref: 'entities', section: 'Where it is used' },
      { name: 'country', label: 'Country', type: 'text', section: 'Where it is used' },
      { name: 'itgc_in_scope', label: 'In scope for ITGCs (compliance confirms)', type: 'boolean', list: true, section: 'Scope' },
      { name: 'scope_reason', label: 'Why it is in scope', type: 'textarea', section: 'Scope', when: { field: 'itgc_in_scope', is: true } },
      { name: 'itgc_access', label: 'ITGCs over access', type: 'boolean', section: 'Scope', when: { field: 'itgc_in_scope', is: true } },
      { name: 'itgc_change', label: 'ITGCs over change management', type: 'boolean', section: 'Scope', when: { field: 'itgc_in_scope', is: true } },
      { name: 'itgc_operations', label: 'ITGCs over operations', type: 'boolean', section: 'Scope', when: { field: 'itgc_in_scope', is: true } },
      { name: 'is_service_org', label: 'Run by a service organisation', type: 'boolean', section: 'Scope' },
      { name: 'service_org_id', label: 'Service organisation', type: 'ref', ref: 'service-orgs', section: 'Scope', when: { field: 'is_service_org', is: true } },
      { name: 'service_org_details', label: 'Service organisation details', type: 'textarea', section: 'Scope', when: { field: 'is_service_org', is: true } }] },
  { key: 'reports', origin: 'From the RCM', plural: 'reports', table: 'reports', centre: 'it_landscape', label: 'Report (IPE) inventory', singular: 'report', keyField: 'ref', labelField: 'name', dependencyKind: 'report',
    workflow: true, write: 'editor', order: 'ref', note: 'Filled from the RCM, including any reports tab in the extract.', fields: [
      { name: 'ref', label: 'Report ID', type: 'text', required: true, list: true, max: 50, section: 'General information and ownership' },
      { name: 'name', label: 'Report', type: 'text', required: true, list: true, section: 'General information and ownership' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'owner_person_id', label: 'IT owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'key_report', label: 'Key report', type: 'boolean', list: true, section: 'General information and ownership' },
      { name: 'purpose', label: 'What it is for', type: 'textarea', section: 'General information and ownership' },
      { name: 'technical_name', label: 'Technical name', type: 'text', section: 'Technical attributes' },
      { name: 'nature', label: 'Nature', type: 'select', options: ['it_system_generated', 'manual_spreadsheet'], section: 'Technical attributes' },
      { name: 'system_id', label: 'Source system', type: 'ref', ref: 'systems', list: true, section: 'Technical attributes', when: { field: 'nature', is: 'it_system_generated' } },
      { name: 'uses_reporting_tool', label: 'Uses a reporting tool', type: 'boolean', section: 'Technical attributes', when: { field: 'nature', is: 'it_system_generated' } },
      { name: 'reporting_tool', label: 'Name of the reporting tool', type: 'text', section: 'Technical attributes', when: { field: 'uses_reporting_tool', is: true } },
      { name: 'parameters', label: 'Key parameters', type: 'textarea', section: 'Technical attributes' },
      { name: 'itgc_in_scope', label: 'In scope for ITGCs', type: 'boolean', section: 'Technical attributes' },
      { name: 'is_service_org', label: 'Service organisation', type: 'boolean', section: 'Technical attributes' },
      { name: 'report_type', label: 'Type of report', type: 'select', options: ['standard', 'customised', 'query', 'spreadsheet'], list: true, section: 'If in scope for ITGCs', when: { field: 'itgc_in_scope', is: true } },
      { name: 'last_modified', label: 'Last modification date', type: 'date', section: 'If in scope for ITGCs', when: { field: 'itgc_in_scope', is: true } },
      { name: 'baselined', label: 'Baselined report', type: 'boolean', section: 'If in scope for ITGCs', when: { field: 'itgc_in_scope', is: true } },
      { name: 'baseline_url', label: 'Link to baselining documentation', type: 'url', section: 'If in scope for ITGCs', when: { field: 'baselined', is: true } },
      { name: 'soc_reviewed', label: 'A SOC report is reviewed', type: 'boolean', section: 'If run by a service organisation', when: { field: 'is_service_org', is: true } },
      { name: 'soc_tested', label: 'The report is tested in the SOC report', type: 'boolean', section: 'If run by a service organisation', when: { field: 'soc_reviewed', is: true } },
      { name: 'soc_url', label: 'Link to the SOC report', type: 'url', section: 'If run by a service organisation', when: { field: 'soc_reviewed', is: true } },
      { name: 'extract_pdf', label: 'Can be extracted to PDF', type: 'boolean', section: 'Extraction' },
      { name: 'total_visible', label: 'Total amount visible on screen when extracting', type: 'boolean', section: 'Extraction' },
      { name: 'row_count_visible', label: 'Total row count visible on screen when extracting', type: 'boolean', section: 'Extraction' },
      { name: 'ca_procedure', label: 'Completeness and accuracy procedure', type: 'textarea', section: 'Extraction' },
      { name: 'data_fields', label: 'Key fields', type: 'datafields', section: 'Data' },
      { name: 'data_tables', label: 'Data tables', type: 'textarea', section: 'Data' }] },
  { key: 'automated-controls', origin: 'From the RCM', plural: 'automated controls', table: 'automated_controls', centre: 'it_landscape', label: 'Automated controls inventory', singular: 'automated control', keyField: 'ref', labelField: 'ref', dependencyKind: 'automated_control',
    workflow: true, write: 'editor', order: 'ref', note: 'One for each control the RCM marks as automated.', fields: [
      { name: 'ref', label: 'Control ID', type: 'text', required: true, list: true, max: 50, section: 'General information and ownership' },
      { name: 'control_id', label: 'Control in the RCM', type: 'ref', ref: 'controls', list: true, section: 'General information and ownership' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'it_owner_person_id', label: 'IT owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'technical_name', label: 'Technical name', type: 'text', section: 'Technical attributes' },
      { name: 'nature', label: 'Nature', type: 'select', options: ['standard', 'customised'], list: true, section: 'Technical attributes' },
      { name: 'system_id', label: 'Source system', type: 'ref', ref: 'systems', list: true, section: 'Technical attributes' },
      { name: 'itgc_in_scope', label: 'In scope for ITGCs', type: 'boolean', list: true, section: 'Technical attributes' },
      { name: 'is_service_org', label: 'Service organisation', type: 'boolean', section: 'Technical attributes' },
      { name: 'last_modified', label: 'Last modification date', type: 'date', section: 'If in scope for ITGCs', when: { field: 'itgc_in_scope', is: true } },
      { name: 'config_url', label: 'Link to configuration documentation', type: 'url', section: 'If in scope for ITGCs', when: { field: 'itgc_in_scope', is: true } },
      { name: 'soc_reviewed', label: 'A SOC report is reviewed', type: 'boolean', section: 'If run by a service organisation', when: { field: 'is_service_org', is: true } },
      { name: 'soc_tested', label: 'The control is tested in the SOC report', type: 'boolean', section: 'If run by a service organisation', when: { field: 'soc_reviewed', is: true } },
      { name: 'soc_url', label: 'Link to the SOC report', type: 'url', section: 'If run by a service organisation', when: { field: 'soc_reviewed', is: true } },
      { name: 'how_it_works', label: 'How it works', type: 'textarea', max: 4000, section: 'How the automation works' },
      { name: 'inputs_used', label: 'Inputs used', type: 'textarea', max: 2000, section: 'How the automation works' },
      { name: 'automation_type', label: 'Type of automation', type: 'text', max: 200, section: 'How the automation works' },
      { name: 'outputs', label: 'What it produces', type: 'textarea', max: 2000, section: 'How the automation works' },
      { name: 'exceptions_handling', label: 'What happens to exceptions', type: 'textarea', max: 2000, section: 'How the automation works' },
      { name: 'data_fields', label: 'Key fields', type: 'datafields', section: 'Data' },
      { name: 'data_tables', label: 'Data tables', type: 'textarea', section: 'Data' }] },
  { key: 'interfaces', origin: 'From the RCM and control owners', plural: 'interfaces', table: 'interfaces', centre: 'it_landscape', label: 'Interfaces inventory', singular: 'interface', keyField: 'ref', labelField: 'name', dependencyKind: 'interface',
    workflow: true, write: 'editor', order: 'ref', note: 'Filled from the RCM and from each control owner’s confirmation.', fields: [
      { name: 'ref', label: 'Interface ID', type: 'text', required: true, list: true, max: 50, section: 'General information and ownership' },
      { name: 'name', label: 'Interface', type: 'text', required: true, list: true, section: 'General information and ownership' },
      { name: 'control_id', label: 'Control over it', type: 'ref', ref: 'controls', list: true, section: 'General information and ownership' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'it_owner_person_id', label: 'IT owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'source_system_id', label: 'From system', type: 'ref', ref: 'systems', list: true, section: 'Technical attributes' },
      { name: 'target_system_id', label: 'To system', type: 'ref', ref: 'systems', list: true, section: 'Technical attributes' },
      { name: 'external_source', label: 'From outside the inventory (e.g. the bank)', type: 'text', max: 120, section: 'Technical attributes' },
      { name: 'external_target', label: 'To outside the inventory', type: 'text', max: 120, section: 'Technical attributes' },
      { name: 'nature', label: 'Nature of the interface', type: 'select', options: ['automated_batch', 'automated_real_time', 'semi_manual', 'manual'], section: 'Technical attributes' },
      { name: 'direction', label: 'Direction', type: 'text', section: 'Technical attributes' },
      { name: 'frequency', label: 'Frequency', type: 'text', section: 'Technical attributes' },
      { name: 'uses_middleware', label: 'Uses middleware', type: 'boolean', section: 'Technical attributes' },
      { name: 'middleware', label: 'Name of the middleware', type: 'text', section: 'Technical attributes', when: { field: 'uses_middleware', is: true } },
      { name: 'last_modified', label: 'Last modification date', type: 'date', section: 'If automated' },
      { name: 'config_url', label: 'Link to configuration or source code documentation', type: 'url', section: 'If automated' },
      { name: 'data_fields', label: 'Key fields', type: 'datafields', section: 'Data' },
      { name: 'data_tables', label: 'Data tables', type: 'textarea', section: 'Data' }] },
  { key: 'bots', origin: 'From the RCM and control owners', plural: 'BOTs', table: 'bots', centre: 'it_landscape', label: 'BOTs inventory', singular: 'BOT', keyField: 'ref', labelField: 'name', dependencyKind: 'bot',
    workflow: true, write: 'editor', order: 'ref', note: 'Filled from the RCM and from each control owner’s confirmation.', fields: [
      { name: 'ref', label: 'BOT ID', type: 'text', required: true, list: true, max: 50, section: 'General information and ownership' },
      { name: 'name', label: 'BOT', type: 'text', required: true, list: true, section: 'General information and ownership' },
      { name: 'description', label: 'What it does', type: 'textarea', section: 'General information and ownership' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'it_owner_person_id', label: 'IT owner', type: 'ref', ref: 'people', section: 'General information and ownership' },
      { name: 'system_id', label: 'System it runs against', type: 'ref', ref: 'systems', list: true, section: 'Technical attributes' },
      { name: 'itgc_in_scope', label: 'In scope for ITGCs', type: 'boolean', list: true, section: 'Technical attributes' },
      { name: 'last_modified', label: 'Last modification date', type: 'date', section: 'Technical attributes', when: { field: 'itgc_in_scope', is: true } }] },

  // ── Service organisations and AI in controls: IT dependencies too ──
  { key: 'service-orgs', origin: 'From control owners', plural: 'service organisations', table: 'service_orgs', centre: 'it_landscape', label: 'Service organisation inventory', singular: 'service organisation', keyField: 'ref', labelField: 'name', dependencyKind: 'service_org',
    workflow: true, write: 'editor', order: 'ref', note: 'From each control owner’s confirmation.', fields: [
      { name: 'ref', label: 'Vendor ID', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Service organisation', type: 'text', required: true, list: true },
      { name: 'services', label: 'Services provided', type: 'textarea' },
      { name: 'where_used', label: 'Where it is used (segments, entities)', type: 'text', list: true, max: 300 },
      { name: 'relationship_owner_person_id', label: 'Relationship owner (signs off first)', type: 'ref', ref: 'people', list: true },
      { name: 'soc_report', label: 'SOC report', type: 'select', options: ['soc1_type1', 'soc1_type2', 'soc2_type1', 'soc2_type2', 'none'], list: true },
      { name: 'soc_period_end', label: 'SOC period end', type: 'date', list: true },
      { name: 'bridge_letter_until', label: 'Bridge letter covers to', type: 'date' },
      { name: 'soc_period_start', label: 'SOC period start', type: 'date' },
      { name: 'opinion', label: 'Opinion', type: 'select', options: ['unqualified', 'qualified', 'adverse', 'disclaimer'] },
      { name: 'exceptions', label: 'Exceptions noted', type: 'textarea' },
      { name: 'subservice_orgs', label: 'Subservice organisations', type: 'textarea' },
      { name: 'soc_url', label: 'Link to the SOC report', type: 'url' },
      { name: 'controls_in_place', label: 'Controls in place, when there is no SOC 1 report', type: 'textarea' }] },
  { key: 'cuecs', table: 'cuecs', centre: 'service_orgs', label: 'CUEC mapping', singular: 'CUEC', keyField: 'ref', labelField: 'ref',
    workflow: true, write: 'editor', order: 'ref', fields: [
      { name: 'service_org_id', label: 'Service organisation', type: 'ref', ref: 'service-orgs', required: true, list: true },
      { name: 'ref', label: 'CUEC ref', type: 'text', required: true, list: true, max: 50 },
      { name: 'description', label: 'What the company must do', type: 'textarea', required: true, list: true },
      { name: 'control_id', label: 'RCM control that does it', type: 'ref', ref: 'controls', list: true }] },

  // ── AI in controls ──
  { key: 'ai-uses', origin: 'From control owners', plural: 'AI uses', table: 'ai_uses', centre: 'it_landscape', label: 'AI in controls inventory', singular: 'AI use', keyField: 'ref', labelField: 'name', dependencyKind: 'ai_use',
    workflow: true, write: 'editor', order: 'ref', note: 'From each control owner’s confirmation.', fields: [
      { name: 'ref', label: 'AI ID', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Name', type: 'text', required: true, list: true },
      { name: 'kind', label: 'Type of AI use', type: 'select', options: ['agent', 'model', 'assisted_step'], required: true, list: true },
      { name: 'model', label: 'Model', type: 'text', list: true },
      { name: 'provider', label: 'Provider', type: 'text' },
      { name: 'owner_person_id', label: 'Owner', type: 'ref', ref: 'people', list: true },
      { name: 'documentation_url', label: 'Documentation', type: 'url' },
      { name: 'purpose', label: 'What it is for', type: 'textarea', section: 'What it does' },
      { name: 'business_owner_person_id', label: 'Business owner', type: 'ref', ref: 'people', section: 'What it does' },
      { name: 'autonomy', label: 'How much it does on its own', type: 'select', options: ['suggest_only', 'acts_with_approval', 'acts_alone'], section: 'What it does' },
      { name: 'inputs', label: 'Inputs, one per line', type: 'textarea', section: 'What it does' },
      { name: 'outputs', label: 'Outputs, one per line', type: 'textarea', section: 'What it does' },
      { name: 'version', label: 'Version relied on (model, prompt or configuration)', type: 'text', section: 'Technical attributes and AI governance' },
      { name: 'hosting', label: 'Hosted', type: 'select', options: ['in_house', 'vendor'], section: 'Technical attributes and AI governance' },
      { name: 'itgc_in_scope', label: 'In scope for ITGCs', type: 'boolean', section: 'Technical attributes and AI governance' },
      { name: 'validated_on', label: 'Validated on', type: 'date', section: 'Technical attributes and AI governance' },
      { name: 'validation_note', label: 'How it was validated', type: 'textarea', section: 'Technical attributes and AI governance' },
      { name: 'monitoring', label: 'How it is monitored', type: 'textarea', section: 'Technical attributes and AI governance' },
      { name: 'logs_inputs', label: 'Inputs are logged', type: 'boolean', section: 'Technical attributes and AI governance' },
      { name: 'logs_outputs', label: 'Outputs are logged', type: 'boolean', section: 'Technical attributes and AI governance' },
      { name: 'logs_overrides', label: 'Overrides are logged', type: 'boolean', section: 'Technical attributes and AI governance' },
      { name: 'guardrails', label: 'Guardrails, one per line', type: 'textarea', section: 'Technical attributes and AI governance' },
      { name: 'system_id', label: 'System it reads from', type: 'ref', ref: 'systems', section: 'Technical attributes and AI governance' },
      { name: 'data_fields', label: 'Inputs, outputs and configuration', type: 'datafields', section: 'What it does' }] },

  // ── Input data ──
  { key: 'datasets', table: 'input_datasets', centre: 'input_data', label: 'Input data inventory', singular: 'dataset', keyField: 'ref', labelField: 'name',
    workflow: true, write: 'editor', order: 'ref', fields: [
      { name: 'ref', label: 'Dataset ID', type: 'text', required: true, list: true, max: 50 },
      { name: 'name', label: 'Dataset', type: 'text', required: true, list: true },
      { name: 'kind', label: 'Feeds', type: 'select', options: ['ipe', 'interface', 'automated_control', 'ai_input'], required: true, list: true },
      { name: 'source_id', label: 'Source record', type: 'uuid' },
      { name: 'parameters', label: 'Parameters', type: 'json' },
      { name: 'owner_person_id', label: 'Owner', type: 'ref', ref: 'people', list: true }] }
]

// Who fills in which field, for the records reviewed in three parts. Fields not named
// here stay where they are; a resource not named here is one form, as before.
const FIELD_BY: Record<string, Record<FieldBy, string[]>> = {
  reports: {
    owner: ['name', 'business_owner_person_id', 'purpose', 'parameters', 'extract_pdf', 'total_visible', 'row_count_visible', 'ca_procedure', 'data_fields'],
    it: ['owner_person_id', 'technical_name', 'nature', 'system_id', 'uses_reporting_tool', 'reporting_tool', 'is_service_org', 'report_type', 'last_modified', 'baselined', 'baseline_url', 'data_tables'],
    compliance: ['ref', 'key_report', 'itgc_in_scope', 'soc_reviewed', 'soc_tested', 'soc_url']
  },
  'automated-controls': {
    owner: ['control_id', 'business_owner_person_id', 'data_fields'],
    it: ['it_owner_person_id', 'technical_name', 'nature', 'system_id', 'is_service_org', 'last_modified', 'config_url', 'data_tables'],
    compliance: ['ref', 'itgc_in_scope', 'soc_reviewed', 'soc_tested', 'soc_url']
  }
}
for (const [key, parts] of Object.entries(FIELD_BY)) {
  const r = RESOURCES.find(x => x.key === key); if (!r) continue
  for (const [by, names] of Object.entries(parts) as [FieldBy, string[]][]) for (const n of names) { const f = r.fields.find(x => x.name === n); if (f) f.by = by }
}

// Text fields that are dropdowns, so values match: from fixed lists or from master data.
const FIELD_CHOICES: Record<string, Record<string, Pick<Field, 'choices' | 'suggest'>>> = {
  entities: { segment: { suggest: 'segments' }, region: { choices: REGIONS }, country: { choices: COUNTRIES } },
  people: { team: { suggest: 'teams' } },
  systems: { segment: { choices: 'segments' }, region: { choices: REGIONS }, country: { choices: COUNTRIES } },
  interfaces: { direction: { choices: INTERFACE_DIRECTIONS }, frequency: { choices: FREQUENCIES } },
  reports: { reporting_tool: { choices: REPORTING_TOOLS } },
  'ai-uses': { provider: { choices: AI_PROVIDERS } }
}
for (const [key, fields] of Object.entries(FIELD_CHOICES)) {
  const r = RESOURCES.find(x => x.key === key); if (!r) continue
  for (const [name, extra] of Object.entries(fields)) { const f = r.fields.find(x => x.name === name); if (f) Object.assign(f, extra) }
}

/**
 * The fields every company keeps on a kind of record, because the platform relies on them:
 * required ones, the record's ID and name, links to people and other records, and the
 * flags that decide scope and keyness. The rest a company can choose to hide.
 */
export function isLocked (r: Resource, f: Field) {
  return !!f.required || f.name === r.keyField || f.name === r.labelField || f.type === 'ref'
    || /^(key_|key$|itgc_in_scope$|is_service_org$|in_scope$|active$|status$|nature$|kind$)/.test(f.name)
}
/** Fields hidden for this company, keeping only what may be hidden. A field whose answer others depend on hides them too. */
export function hiddenFields (r: Resource, views: Record<string, { hidden?: string[] }> | null | undefined): Set<string> {
  const asked = new Set((views?.[r.key]?.hidden ?? []).filter(n => { const f = r.fields.find(x => x.name === n); return f && !isLocked(r, f) }))
  for (let changed = true; changed;) { changed = false
    for (const f of r.fields) if (f.when && asked.has(f.when.field) && !asked.has(f.name) && !isLocked(r, f)) { asked.add(f.name); changed = true } }
  return asked
}

export const resource = (key: string) => RESOURCES.find(r => r.key === key)
export const resourcesOf = (centre: CentreKey) => RESOURCES.filter(r => r.centre === centre && !r.hidden)

// ── validation, built from the fields ──
const UUID = z.string().uuid()

/** A link as people paste it: spaces trimmed, and https:// added to "www.…" or a bare domain. Empty is no link. */
export function normaliseUrl (v: string): string | null {
  const t = v.trim().replace(/^<|>$/g, '')
  if (!t) return null
  if (/^https?:\/\//i.test(t)) return t
  if (/^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$))/i.test(t) && !/\s/.test(t)) return `https://${t}`
  return t
}
function fieldSchema (f: Field): z.ZodTypeAny {
  const blank = (s: z.ZodTypeAny) => z.preprocess(v => (v === '' ? null : v), s.nullable())
  switch (f.type) {
    case 'number': return blank(z.coerce.number().int().min(-1e9).max(1e9))
    case 'boolean': return z.boolean()
    case 'select': return blank(z.enum(f.options as [string, ...string[]]))
    case 'date': return blank(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'))
    case 'url': return z.preprocess(v => typeof v === 'string' ? normaliseUrl(v) : v, z.string().max(2000)
      .regex(/^https?:\/\//i, `${f.label}: paste a web link, such as a SharePoint or Drive link starting https://. A network folder (\\\\server\\…) cannot be opened from Perfirma.`).nullable())
    case 'ref': case 'uuid': return blank(UUID)
    case 'json': case 'datafields': return z.union([z.array(z.unknown()).max(500), z.record(z.string(), z.unknown())])
    case 'textarea': return blank(z.string().trim().max(f.max ?? 5000))
    default: return blank(z.string().trim().max(f.max ?? 300))
  }
}

/** The schema for a create (required fields present) or an update (any subset). */
export function schemaFor (r: Resource, mode: 'create' | 'update') {
  const shape: Record<string, z.ZodTypeAny> = {}
  for (const f of r.fields) {
    let s = fieldSchema(f)
    if (f.required) s = s.refine(v => v !== null && v !== undefined && v !== '', `${f.label} is required`)
    shape[f.name] = mode === 'create' && f.required ? s : s.optional()
  }
  return z.object(shape).strict()
}

/** The columns a list shows, and the select that fetches them. */
export const listFields = (r: Resource) => r.fields.filter(f => f.list)
export const selectColumns = (r: Resource) =>
  ['id', ...r.fields.map(f => f.name), ...(r.workflow ? ['status', 'prepared_by', 'approved_by', 'approved_at', 'sod_waived', 'review_note'] : []), 'created_at']
    .filter((c, i, a) => a.indexOf(c) === i).join(',')
