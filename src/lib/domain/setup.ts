// Setting a company up: the order of work depends on the centres it chose.
// Each step says what to do, where, and whether it is done yet; a step that
// waits on another names it.
import type { OrgData } from './types'

export type Step = { key: string, title: string, why: string, href: string, done: boolean, after: string[], centre: string, count?: { done: number, of: number } }

// A step over many records is done only when every one is, not the first.
const all = (done: number, of: number) => ({ done: of > 0 && done === of, count: { done, of } })

export function setupPlan (d: OrgData, base: string, approvedScope: boolean): Step[] {
  const on = new Set(d.centres)
  const active = d.controls.filter(c => c.status === 'active')
  const approvedWf = new Set(d.workflows.filter(w => w.status === 'approved').map(w => w.control_id))
  const steps: Step[] = [
    { key: 'structure', centre: 'master_data', title: 'Load the group structure', why: 'Segments and entities, with a unique code each. No financial data.',
      href: `${base}/master_data?tab=entities`, done: d.entities.length > 0, after: [] },
    { key: 'matrix', centre: 'master_data', title: 'Load the FSLI matrix and GL accounts', why: 'Your GL accounts (number and name), each mapped to its FSLI and business process. No balances or financial data. The accounts are kept under Master data › Chart of accounts.',
      href: `${base}/master_data?tab=accounts`, done: d.fsliProcess.length > 0, after: [] },
    { key: 'filed', centre: 'master_data', title: 'Add the FSLIs as filed', why: 'So the matrix is checked against the 10-K / 10-Q / 20-F. Upload the filing and they are read from it.',
      href: `${base}/master_data?tab=filed-fslis`, done: (d.filedFslis ?? []).length > 0, after: ['matrix'] },
    { key: 'directory', centre: 'master_data', title: 'Load Active Directory', why: 'Optional for a documentation-only pilot, but it is how owners are held accountable.',
      href: `${base}/master_data?tab=people`, done: d.people.length > 0, after: [] },
    { key: 'rcm', centre: 'rcm', title: 'Load the RCM extract', why: 'The GRC stays the source of truth; differences are flagged at each refresh.',
      href: `${base}/master_data`, done: d.controls.length > 0, after: ['structure', 'matrix'] },
    { key: 'confirm', centre: 'rcm', title: 'Control owners confirm their controls', why: 'Each owner confirms they own the control, its fields, the IT dependencies it uses, and how sensitive the data is. IT systems are created from what they confirm.',
      href: `${base}/controls/inventory`, ...all(active.filter(c => c.confirmed_at).length, active.length), after: ['rcm'] },
    { key: 'scope', centre: 'scope_risk', title: 'Choose and approve the year’s scope', why: 'Segments, entities, FSLIs and accounts in scope; gaps against the RCM are flagged.',
      href: `${base}/scope_risk`, done: approvedScope, after: ['structure', 'matrix'] },
    { key: 'systems', centre: 'it_landscape', title: 'Validate the IT systems', why: 'Compliance allocates an IT owner, IT confirms the system, and compliance confirms the ITGC scope. Systems come first.',
      href: `${base}/tasks`, ...all(d.systems.filter(s => s.status === 'approved').length, d.systems.length), after: ['confirm'] },
    { key: 'flowcharts', centre: 'flowcharts', title: 'Create and sign off the flowcharts', why: 'Each team signs its part; the flowchart then fills the IT, AI and service organisation inventories.',
      href: `${base}/flowcharts`, ...all(d.flowcharts.filter(f => f.status === 'approved').length, d.flowcharts.length), after: ['rcm'] },
    { key: 'dependencies', centre: 'it_landscape', title: 'Sign off the IT dependencies', why: 'Reports (IPE), automated controls, BOTs, interfaces, AI in controls and service organisations: the owner says how it is used, IT the technical details, compliance the scope and procedures.',
      href: `${base}/tasks`, ...all(d.reports.filter(r => r.status === 'approved').length, d.reports.length), after: ['systems'] },
    { key: 'workflows', centre: 'control_workflows', title: 'Document the control workflows', why: 'How each control is done, from the company’s documentation.',
      href: `${base}/controls/inventory?show=workflow`, ...all(active.filter(c => approvedWf.has(c.id)).length, active.length), after: ['confirm'] },
    { key: 'ai', centre: 'ai_controls', title: 'Record AI used in controls', why: 'Agents, models and AI-assisted steps, with an owner and documentation. Can stay empty if none is used.',
      href: `${base}/ai_controls`, done: d.aiUses.length > 0, after: ['rcm'] },
    { key: 'vendors', centre: 'service_orgs', title: 'Record the service organisations', why: 'SOC reports, bridge letters, and CUECs mapped to the RCM.',
      href: `${base}/service_orgs`, done: d.serviceOrgs.length > 0, after: ['rcm'] },
    { key: 'data', centre: 'input_data', title: 'Record the input data', why: 'The data behind IT dependencies and AI in controls.',
      href: `${base}/input_data`, done: d.datasets.length > 0, after: ['dependencies'] },
    { key: 'checks', centre: 'governance', title: 'Run the integrity checks', why: 'Across every centre switched on; blocking findings stop publishing.',
      href: `${base}/monitoring`, done: false, after: ['rcm'] }
  ]
  const kept = steps.filter(s => on.has(s.centre))
  const keys = new Set(kept.map(s => s.key))
  // A step waits only on steps that are part of this company's plan.
  return kept.map(s => ({ ...s, after: s.after.filter(a => keys.has(a)) }))
}

/** Steps whose prerequisites are done and which are not done themselves. */
export const nextSteps = (plan: Step[]) => plan.filter(s => !s.done && s.after.every(a => plan.find(x => x.key === a)?.done))
