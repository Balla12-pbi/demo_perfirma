// The data integrity analysis: every check's findings grouped into the six things that go
// wrong in an RCM, with where each record is put right. Pure, so it can be tested.
import type { Finding } from './integrity'
import { recordPath } from './navigation'

export const CATEGORIES = [
  { key: 'people', name: 'Owners and people', why: 'Controls owned by someone who left, or not found in the directory, have nobody accountable for them.' },
  { key: 'inventory', name: 'Reports, AI and systems missing from the inventories', why: 'A control relying on a report, AI use or system the inventory does not hold cannot be tested or protected by ITGCs.' },
  { key: 'policy', name: 'Not in line with company policy', why: 'Controls and IT dependencies that break the programme’s own rules: segregation of duties, thresholds, procedures, sign-offs.' },
  { key: 'scope', name: 'Scope and coverage', why: 'In-scope accounts with no control, and in-scope controls relying on systems outside ITGC scope.' },
  { key: 'itgc', name: 'ITGC and SOC report gaps', why: 'Systems and service organisations relied on without the assurance behind them.' },
  { key: 'master', name: 'Structure and mapping', why: 'The entity structure, FSLIs and accounts every other analysis is built on.' }
] as const
export type CategoryKey = typeof CATEGORIES[number]['key']

const MAP: Record<string, CategoryKey> = {
  'rcm.owner_left': 'people', 'rcm.owner_not_in_directory': 'people', 'rcm.not_confirmed': 'people', 'directory.duplicate_email': 'people',
  'rcm.dependency_missing': 'inventory', 'rcm.it_dependency_without_system': 'inventory', 'rcm.automated_without_system': 'inventory', 'it.automated_without_system': 'inventory',
  'it.report_without_system': 'inventory', 'it.report_without_name': 'inventory', 'ai.undocumented': 'inventory', 'data.no_source': 'inventory', 'flowchart.control_not_in_rcm': 'inventory',
  'it.report_same_name': 'inventory', 'it.system_looks_combined': 'inventory',
  'rcm.incomplete': 'policy', 'rcm.preparer_is_reviewer': 'policy', 'risk.threshold_unjustified': 'policy', 'it.key_report_without_procedure': 'policy', 'workflow.report_not_on_control': 'policy',
  'workflow.dependency_not_in_workflow': 'policy', 'flowchart.key_control_missing': 'policy', 'flowchart.lane_unsigned': 'policy', 'rcm.no_process': 'policy', 'rcm.unlinked_value': 'policy',
  'it.interface_without_control': 'policy', 'it.dependency_before_system': 'policy',
  'scope.uncovered': 'scope', 'scope.account_uncovered': 'scope', 'it.system_without_control': 'scope',
  'it.system_outside_itgc': 'itgc', 'vendor.soc_out_of_date': 'itgc', 'vendor.cuec_unmapped': 'itgc'
}
export const categoryOf = (code: string): CategoryKey => MAP[code] ?? 'master'

const RESOURCE: Record<string, string> = { controls: 'controls', reports: 'reports', 'ai-uses': 'ai-uses', 'automated-controls': 'automated-controls', interfaces: 'interfaces', systems: 'systems', 'service-orgs': 'service-orgs' }
/** Where a finding's record is put right. */
export function findingHref (f: Pick<Finding, 'record_type' | 'record_id'>): string | null {
  if (!f.record_type) return null
  if (f.record_type === 'control-workflows' && f.record_id) return `/workflow/${f.record_id}`
  if (f.record_type === 'flowcharts' && f.record_id) return `/chart/${f.record_id}`
  if (f.record_type === 'scope') return '/scope_risk'
  if (['people', 'entities', 'accounts', 'fslis', 'filed-fslis'].includes(f.record_type)) return '/master_data'
  const r = RESOURCE[f.record_type]; return r ? recordPath(r, f.record_id ?? undefined) : null
}

export type CheckRow = { code: string, title: string, category: CategoryKey, severity: 'blocking' | 'warning', n: number, examples: { label: string, href: string | null, message: string }[] }

export function integrityView (findings: Finding[], checks: { code: string, title: string, severity: 'blocking' | 'warning' }[], skipped: number) {
  const rows: CheckRow[] = checks.map(c => {
    const fs = findings.filter(f => f.check_code === c.code)
    return { code: c.code, title: c.title, category: categoryOf(c.code), severity: c.severity, n: fs.length,
      examples: fs.slice(0, 50).map(f => ({ label: f.record_label, href: findingHref(f), message: f.message })) }
  })
  const categories = CATEGORIES.map(k => {
    const rs = rows.filter(r => r.category === k.key)
    return { ...k, n: rs.reduce((a, r) => a + r.n, 0), blocking: rs.filter(r => r.severity === 'blocking').reduce((a, r) => a + r.n, 0), failing: rs.filter(r => r.n).length, checks: rs.length }
  })
  const records = new Set(findings.map(f => `${f.record_type}:${f.record_id ?? f.record_label}`)).size
  return { rows: rows.sort((a, b) => b.n - a.n || a.title.localeCompare(b.title)), categories, total: findings.length,
    blocking: findings.filter(f => f.severity === 'blocking').length, failing: rows.filter(r => r.n).length, checks: rows.length, skipped, records }
}
