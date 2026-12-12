// A long workflow (one step per action, as a pasted procedure or an older draft gives) grouped
// into the steps a workflow guide has: get the data and check it, compare or check, investigate
// the exceptions, attach the evidence and submit, review and approve. Nothing is lost: each
// original step becomes a line of the grouped step's to-do list. Pure: any company, any control.
import type { Content } from './controlWorkflow'

type Step = Content['steps'][number]
export type Phase = 'get' | 'check' | 'exceptions' | 'submit' | 'review'
export const GUIDE_STEPS = { min: 4, max: 8 }

const BY_CATEGORY: Record<string, Phase> = {
  'Report extraction': 'get', 'Data request': 'get', 'Completeness and accuracy check': 'get', 'Parameter check': 'get', 'Data preparation': 'get',
  Recalculation: 'check', Reconciliation: 'check', Matching: 'check', 'Threshold or variance analysis': 'check', 'Transaction review': 'check',
  'Access or configuration check': 'check', 'Management judgement': 'check',
  'Exception investigation': 'exceptions', Escalation: 'exceptions',
  'Evidence retention': 'submit', Documentation: 'submit', 'Preparer sign-off': 'submit',
  'Independent review and approval': 'review'
}
const TITLE: Record<Phase, string> = { get: 'Get the data and check it', check: 'Perform the check', exceptions: 'Investigate and resolve the exceptions', submit: 'Attach the evidence and submit', review: 'Review and approve' }
const CATEGORY: Record<Phase, string> = { get: 'Report extraction', check: 'Reconciliation', exceptions: 'Exception investigation', submit: 'Preparer sign-off', review: 'Independent review and approval' }

/** Which part of the guide a step belongs to: its category, or failing that its words and role. */
export function phaseOf (s: Pick<Step, 'role' | 'category' | 'title'>): Phase {
  if (s.role === 'reviewer') return 'review'
  const byCat = BY_CATEGORY[s.category]; if (byCat) return byCat
  const t = s.title.toLowerCase()
  if (/investigat|exception|escalat|resolve|correct|journal|follow up/.test(t)) return 'exceptions'
  if (/attach|save|upload|submit|sign|evidence|document|file/.test(t)) return 'submit'
  if (/extract|run |download|export|obtain|get |request|pull|parameter|complete|accura|ipe/.test(t)) return 'get'
  return 'check'
}

const cap = (v: string, n: number) => v.length > n ? v.slice(0, n - 1).trimEnd() + '…' : v
const uniq = (xs: string[]) => [...new Set(xs.map(x => x.trim()).filter(Boolean))]

function merge (group: Step[], phase: Phase): Step {
  if (group.length === 1) return group[0]
  const first = group[0]
  const report = group.find(s => s.report)?.report ?? null
  // The extraction keeps its own title ("Run the AR report"), saying the checks are part of it.
  const lead = group.find(s => s.report) ?? group.find(s => s.category === 'Report extraction')
  const title = phase === 'get' && lead ? cap(lead.title + (group.some(s => s.category === 'Completeness and accuracy check') && !/check/i.test(lead.title) ? ' and check it' : ''), 120) : TITLE[phase]
  const todo = uniq(group.flatMap(s => [s.title, ...s.todo])).slice(0, 20).map(x => cap(x, 400))
  const minutes = group.reduce((a, s) => a + s.minutes, 0)
  return {
    ...first, title, minutes: Math.min(minutes, 1440), category: CATEGORY[phase], kind: CATEGORY[phase],
    where: group.some(s => s.where === 'system') ? 'system' : group.find(s => s.where)?.where ?? null,
    summary: cap(uniq(group.map(s => s.summary))[0] ?? '', 400), todo,
    details: cap(uniq(group.map(s => s.details)).join('\n\n'), 4000),
    if_fails: uniq(group.flatMap(s => s.if_fails)).slice(0, 20),
    evidence_needed: cap(uniq(group.map(s => s.evidence_needed)).join('; '), 400),
    annotation: cap(uniq(group.map(s => s.annotation)).join(' '), 1000),
    report, report_id: group.find(s => s.report_id)?.report_id ?? null,
    example: group.find(s => s.example.link?.url || s.example.caption)?.example ?? first.example,
    why: group.find(s => s.why)?.why ?? '', mistake: group.find(s => s.mistake)?.mistake ?? '',
    estimate_note: '', actual_minutes: group.every(s => s.actual_minutes !== null) ? group.reduce((a, s) => a + (s.actual_minutes ?? 0), 0) : null
  }
}

/** Consecutive steps in the same part of the guide, by the same role, become one; each report extracted keeps its own step. */
export function groupSteps (steps: Step[]): Step[] {
  const groups: { phase: Phase, role: Step['role'], report: string | null, steps: Step[] }[] = []
  for (const s of steps) {
    const phase = phaseOf(s)
    const rep = s.report?.technical_name || null
    const last = groups.at(-1)
    // A second report extracted starts its own step, as in the guide (sub-ledger, then GL).
    const newReport = phase === 'get' && last?.phase === 'get' && !!rep && !!last.report && rep !== last.report
    if (last && last.phase === phase && last.role === s.role && !newReport) { last.steps.push(s); if (!last.report && rep) last.report = rep }
    else groups.push({ phase, role: s.role, report: rep, steps: [s] })
  }
  return groups.map(g => merge(g.steps, g.phase))
}

/** Whether a workflow is long enough to offer grouping, and what grouping would give. */
export function groupingOffer (steps: Step[]) {
  if (steps.length <= GUIDE_STEPS.max) return null
  const grouped = groupSteps(steps)
  return grouped.length < steps.length ? { from: steps.length, to: grouped.length, steps: grouped } : null
}
