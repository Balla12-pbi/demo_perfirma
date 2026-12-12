// GuideMate · Ask a question: answers drawn only from approved guidance (the Basics, the person's
// control workflows and the company's policies), quoted with where each part comes from. No model
// writes the answer, so it says what the guidance says. When the question is a decision (changing
// a control, an exception) or the guidance has no answer, it suggests consulting the second line.
import { TOPICS, topicText, type Topic } from './guideBasics'
import type { Content } from './controlWorkflow'

export type Source = { id: string, kind: 'basics' | 'workflow' | 'policy', title: string, label: string, href: string, passages: string[] }
export type Answer = { parts: { text: string, source: Source }[], sources: Source[], followUps: string[], consult: boolean, why: 'decision' | 'nothing' | null }

const STOP = new Set(('a an and are as at be been but by can could do does for from have how i if in into is it its me my of on or our should so that the their them then there these this to was we what when where which who why will with would you your about any need needs use used using get tell').split(' '))
const SYN: Record<string, string[]> = { ipe: ['report'], report: ['ipe'], proof: ['evidence'], evidence: ['proof'], rec: ['reconcil'], reconcil: ['rec'], sox: ['sarbane'], md: ['materi'], mw: ['materi', 'weak'], sd: ['signific'], cd: ['deficien'], soc: ['servic'], itgc: ['general'] }
// A word's stem, roughly: enough for "reports" to find "report" and "reconciliation" to find "reconcile".
const stem = (w: string) => w.replace(/(ations?|ing|ies|ied|ed|es|s)$/, '').replace(/(e)$/, '').slice(0, 9)
export const terms = (q: string) => [...new Set(q.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9-]+/).filter(w => w.length > 1 && !STOP.has(w)).flatMap(w => [stem(w), ...(SYN[stem(w)] ?? [])]))]
const hits = (t: string[], text: string) => { const words = new Set(text.toLowerCase().split(/[^a-z0-9-]+/).map(stem)); return t.filter(x => words.has(x) || [...words].some(w => w.length >= 5 && w.startsWith(x) && x.length >= 4)).length }

// Questions that are decisions, not information: the second line should advise.
const DECISION = /\b(can (i|we) (change|stop|skip|remove|replace|drop|merge|reduce|not)|should (i|we)|is it ok|am i allowed|allowed to|exception|instead of|waive|new control|change (the|my|a|this|our) control|deficien|threshold (change|increase)|no longer)\b/i

const QUESTION: Record<string, string> = { sox: 'What is SOX compliance?', controls: 'What is an IT-dependent control?', ipe: 'What is a report, or IPE?', evidence: 'What does good evidence look like?',
  audits: 'What is a SOC report?', phases: 'What happens at the interim audit?', deficiencies: 'What is a material weakness?', itgc: 'What are IT general controls?', ai: 'Can I use AI in my control?', design: 'What is the difference between design and operation?', lines: 'Who does what in the three lines?' }

/** The Basics as sources: each paragraph, bullet and table row a passage. */
export function basicsSources (base: string, topics: Topic[] = TOPICS): Source[] {
  return topics.map(t => ({ id: 'basics-' + t.id, kind: 'basics' as const, title: t.title, label: 'The basics', href: `${base}/guide/basics#${t.id}`,
    passages: [t.short, ...t.body.flatMap(b => typeof b === 'string' ? [b] : 'h' in b ? [] : 'list' in b ? b.list : b.table.map(r => `${r[0]}: ${r[1]} ${r[2]}`))] }))
}

/** A control's workflow as a source: why it exists, each step, what to watch out for, and the evidence. */
export function workflowSource (base: string, ctl: { id: string, ref: string, name: string }, c: Content, status: string): Source {
  const p: string[] = []
  if (c.objective) p.push(`${ctl.ref} exists to ${c.objective.replace(/^./, x => x.toLowerCase())}`)
  if (c.control) p.push(`${ctl.ref} in plain terms: ${c.control}`)
  if (c.risk) p.push(`The risk ${ctl.ref} covers: ${c.risk}`)
  if (c.before) p.push(`Before ${ctl.ref} in the process: ${c.before}`)
  if (c.after) p.push(`After ${ctl.ref}, or relying on it: ${c.after}`)
  c.steps.forEach((s, i) => {
    p.push(`${ctl.ref} step ${i + 1}, ${s.title} (${s.role === 'reviewer' ? 'reviewer' : 'preparer'}, about ${s.minutes} min)${s.summary ? `: ${s.summary}` : ''}${s.todo.length ? ` ${s.todo.join('; ')}.` : ''}`)
    if (s.mistake) p.push(`Watch out at ${ctl.ref} step ${i + 1}: ${s.mistake}`)
    if (s.if_fails.length) p.push(`At ${ctl.ref} step ${i + 1}, it is an exception if: ${s.if_fails.join('; ')}.`)
    if (s.report?.parameters) p.push(`The report for ${ctl.ref} step ${i + 1} is run with: ${s.report.parameters}`)
  })
  if (c.problem.summary || c.problem.what_to_do.length) p.push(`If something is wrong in ${ctl.ref}: ${[c.problem.summary, ...c.problem.what_to_do].filter(Boolean).join(' ')}`)
  if (c.evidence.length) p.push(`Evidence to keep for ${ctl.ref}: ${c.evidence.map(e => e.title + (e.note ? ` (${e.note})` : '')).join('; ')}.`)
  if (c.good.items.length) p.push(`A good, complete period of ${ctl.ref}: ${c.good.items.join('; ')}.`)
  return { id: 'wf-' + ctl.id, kind: 'workflow', title: `${ctl.ref} ${ctl.name}`, label: status === 'approved' ? `${ctl.ref} workflow` : `${ctl.ref} workflow (not approved yet)`, href: `${base}/workflow/${ctl.id}`, passages: p }
}

/** The answer to a question, from the sources, with where each part comes from. */
export function answerQuestion (q: string, sources: Source[]): Answer {
  const t = terms(q)
  const decision = DECISION.test(q)
  // A control named in the question puts its own workflow first.
  const named = sources.filter(s => s.kind === 'workflow' && new RegExp(`\\b${s.title.split(' ')[0].replace(/[-]/g, '[- ]?')}\\b`, 'i').test(q))
  const scored = sources.flatMap(s => s.passages.map(text => ({ text, source: s, n: hits(t, text) + hits(t, text.slice(0, 40)) * 0.5 + (named.includes(s) ? 1.5 : 0) + (hits(t, s.title) ? 0.5 : 0) })))
    .filter(x => x.n >= 1).sort((a, b) => b.n - a.n || a.text.length - b.text.length)
  const need = Math.max(1, Math.ceil(t.length / 3))
  const best = scored[0]
  const parts = best && best.n >= need ? [best, ...scored.slice(1).filter(x => x.n >= best.n - 1 && x.text !== best.text).filter((x, i, all) => all.findIndex(y => y.source.id === x.source.id) === i && x.source.id !== best.source.id || (x.source.id === best.source.id && x.n >= best.n)).slice(0, 2)] : []
  const used = [...new Map(parts.map(p => [p.source.id, p.source])).values()]
  // Follow-ups: the Basics closest to the question, not already used.
  const topic = TOPICS.map(x => ({ x, n: hits(t, `${x.title} ${x.short} ${topicText(x)}`) })).filter(y => y.n && !used.some(u => u.id === 'basics-' + y.x.id)).sort((a, b) => b.n - a.n)
  const followUps = [...topic.map(y => QUESTION[y.x.id]), 'What does good evidence look like?', 'What is a report, or IPE?'].filter((v, i, a) => v && a.indexOf(v) === i && v.toLowerCase() !== q.trim().toLowerCase()).slice(0, 3)
  return { parts: parts.map(p => ({ text: p.text, source: p.source })), sources: used, followUps, consult: decision || !parts.length, why: decision ? 'decision' : !parts.length ? 'nothing' : null }
}
