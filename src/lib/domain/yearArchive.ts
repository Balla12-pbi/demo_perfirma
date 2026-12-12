// Year-end archive: when a fiscal year can be archived, and how an archive reads.
import { tableLabel } from './logs'

/** The fiscal year's dates, for a year named after the calendar year it ends in. */
export function yearPeriod (year: number, endMonth: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const end = new Date(Date.UTC(year, endMonth, 0))
  const s = new Date(Date.UTC(year, endMonth - 12, 1))
  return { start: `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-01`, end: end.toISOString().slice(0, 10), opens: `${year}-${pad(endMonth)}-01` }
}
/** Whether a year can be archived today: from the first day of its last month. */
export const canArchive = (year: number, endMonth: number, today: string) => today >= yearPeriod(year, endMonth).opens

/** An archive's sheets, in a set order: what each holds and how many rows. */
const ORDER = ['rcm_controls', 'control_workflows', 'control_dependencies', 'control_people', 'control_scope', 'control_runs', 'run_evidence', 'control_documents',
  'it_systems', 'reports', 'interfaces', 'automated_controls', 'bots', 'ai_uses', 'service_orgs', 'cuecs', 'it_reviews', 'input_datasets', 'flowcharts', 'flowchart_signoffs',
  'risk_assessments', 'scope_years', 'scope_cells', 'scope_accounts', 'integrity_exceptions', 'entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people']
export function archiveSheets (snapshot: Record<string, unknown[]>) {
  const keys = [...ORDER.filter(k => k in snapshot), ...Object.keys(snapshot).filter(k => !ORDER.includes(k)).sort()]
  return keys.map(k => ({ key: k, name: tableLabel(k).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), rows: (snapshot[k] ?? []) as Record<string, unknown>[] }))
}
/** A row for a spreadsheet: lists and objects as text. */
export const flatRow = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v !== null && typeof v === 'object' ? JSON.stringify(v).slice(0, 32000) : v]))
