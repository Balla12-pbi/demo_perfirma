// The audit log as people read it: what changed, on which record, by whom. Every change to every
// record is logged by the database (audit_row) and the log can only be added to.
import { RESOURCES } from './resources'

const EXTRA: Record<string, string> = {
  control_dependencies: 'Link between a control and what it relies on', it_reviews: 'IT and compliance review', control_people: 'Control preparers and reviewers',
  control_runs: 'Control run', threads: 'Question from the 1st line', integrity_exceptions: 'Accepted integrity exception', operator_views: 'Operator view',
  flowchart_signoffs: 'Flowchart sign-off', flowchart_owners: 'Flowchart owner', memberships: 'User access', organisations: 'Company settings', year_archives: 'Year-end archive',
  fsli_process: 'FSLI and process', control_scope: 'Control scope', scope_years: 'Scope for the year', rcm_controls: 'Control', control_workflows: 'Control workflow', guide_topics: 'GuideMate training guide'
}
/** A table's name in plain words. */
export function tableLabel (t: string): string {
  if (EXTRA[t]) return EXTRA[t]
  const r = RESOURCES.find(x => x.table === t)
  if (r) return r.singular.charAt(0).toUpperCase() + r.singular.slice(1)
  return t.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
}
/** The tables that appear in the log, for its filter. */
export const LOG_TABLES = [...new Set([...RESOURCES.map(r => r.table), ...Object.keys(EXTRA)])].sort((a, b) => tableLabel(a).localeCompare(tableLabel(b)))

const SKIP = new Set(['updated_at', 'created_at', 'id', 'org_id', 'search'])
const short = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '–'
  const s = typeof v === 'string' ? v : JSON.stringify(v)
  return s.length > 80 ? s.slice(0, 77) + '…' : s
}
export type Change = { field: string, from: string, to: string }
/** The fields a change touched, with their old and new values. */
export function changes (before: Record<string, unknown> | null, after: Record<string, unknown> | null): Change[] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].filter(k => !SKIP.has(k))
  return keys.filter(k => JSON.stringify(before?.[k] ?? null) !== JSON.stringify(after?.[k] ?? null))
    .map(k => ({ field: k.replace(/_/g, ' '), from: short(before?.[k]), to: short(after?.[k]) }))
}
/** A one-line summary: created, deleted, or the fields changed. */
export function summary (action: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null): string {
  const a = action.toLowerCase()
  const label = (after ?? before)?.['ref'] ?? (after ?? before)?.['control_ref'] ?? (after ?? before)?.['name'] ?? null
  if (a.includes('insert')) return `Created${label ? ' ' + label : ''}`
  if (a.includes('delete')) return `Deleted${label ? ' ' + label : ''}`
  const ch = changes(before, after)
  const st = ch.find(c => c.field === 'status')
  if (st) return `Status ${st.from} → ${st.to}${ch.length > 1 ? `, and ${ch.length - 1} other field${ch.length === 2 ? '' : 's'}` : ''}`
  return ch.length ? `Changed ${ch.slice(0, 3).map(c => c.field).join(', ')}${ch.length > 3 ? ` and ${ch.length - 3} more` : ''}` : 'Saved, nothing changed'
}
