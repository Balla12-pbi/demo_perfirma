// The AI interview of a control owner: what the workflow still lacks, asked one
// question at a time; the answers become proposed changes the owner ticks before
// anything is saved. Pure parts here: the fields it may change, and applying them.
import type { Content } from './controlWorkflow'

export const INTERVIEW_FIELDS = ['summary', 'todo', 'if_fails', 'why', 'mistake', 'evidence_needed', 'problem', 'evidence'] as const
export type InterviewField = typeof INTERVIEW_FIELDS[number]
export type Proposal = { step: number, field: InterviewField, value: string, reason: string }

export const FIELD_LABEL: Record<InterviewField, string> = {
  summary: 'What to do', todo: 'Add to the to-do list', if_fails: 'If a check fails', why: 'Why it matters', mistake: 'Common mistake',
  evidence_needed: 'Evidence this step needs', problem: 'Found a problem: what to do', evidence: 'Evidence to keep'
}
export const MAX_QUESTIONS = 8

const cut = (v: string, n: number) => v.trim().length > n ? v.trim().slice(0, n - 1).trimEnd() + '…' : v.trim()
const add = (list: string[], v: string, n: number) => list.some(x => x.trim().toLowerCase() === v.trim().toLowerCase()) || list.length >= 20 ? list : [...list, cut(v, n)]

/** The workflow with the chosen proposals applied. Steps are numbered from 1; 0 means the whole workflow. Unknown steps are skipped. */
export function applyProposals (content: Content, chosen: Proposal[]): Content {
  const next = structuredClone(content)
  for (const p of chosen) {
    if (!p.value.trim()) continue
    if (p.field === 'problem') { next.problem.what_to_do = add(next.problem.what_to_do, p.value, 400); continue }
    if (p.field === 'evidence') { if (!next.evidence.some(e => e.title.toLowerCase() === p.value.trim().toLowerCase()) && next.evidence.length < 20) next.evidence.push({ title: cut(p.value, 120), note: '' }); continue }
    const s = next.steps.at(p.step - 1)
    if (p.step < 1 || !s) continue
    if (p.field === 'todo' || p.field === 'if_fails') s[p.field] = add(s[p.field], p.value, 400)
    else if (p.field === 'evidence_needed') s.evidence_needed = cut(p.value, 400)
    else s[p.field] = cut(p.value, 400)
  }
  return { ...next, example: false }
}
