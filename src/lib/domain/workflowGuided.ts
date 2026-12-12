// Building a control's workflow as a conversation with whoever prepares it: drafted from the
// company's documents, the RCM, the owner's confirmation and Perfirma's library, then
// checked one part at a time. Each step gets its own time and kind, a report gets its
// completeness check, and a threshold that does not match what the owner confirmed is
// raised. Pure, so it can be tested without a page.
import { has, val, type GAnswers, type GQ, type GSrc } from './guided'
import { CHECKED_KINDS, newStep, suggestWhy, TASK_CATEGORIES, type Content } from './controlWorkflow'

type Step = Content['steps'][number]
export type WfData = {
  control: { control_ref: string, name: string, description: string | null, objective: string | null, risk_description: string | null, sub_process: string | null,
    threshold_note: string | null, uses_threshold: boolean | null, uses_reports: boolean | null, confirmed_at: string | null, owner: string | null, owner_person_id: string | null, key_control: boolean }
  content: Content
  documents: { id: string, title: string, kind: string }[]
  people: { id: string, name: string, title?: string | null }[]
  me: { id: string, name: string } | null
  reviewer_person_id: string | null
  /** Guides GuideMate suggests for this control, as links. */
  guides?: { url: string, title: string, why: string }[]
  /** The reports in the inventory, for the report the steps run. */
  reports?: { id: string, ref: string, name: string }[]
  /** What the control relies on (from its links): the AI uses, interfaces and BOTs are checked one by one. */
  dependencies?: { kind: string, target_id: string, ref: string, name: string, label: string, how_used: string | null, owner_status: string }[]
  /** Where a flowchart shows the control: its step, and the steps before and after. */
  place?: { chart: string, at: string, team: string, before: string[], after: string[] } | null
}

// What a report answer holds: the report, how it is run and extracted. It updates the step and the report's record.
export type ReportAnswer = { report_id: string | null, technical_name: string, parameters: string, fields: string[], pdf: boolean | null, total: boolean | null, count: boolean | null }
// What the workflow says about one AI use, interface or BOT the control relies on.
export type DepAnswer = { step: number | null, how_used: string, fields: string[], check: string, version: string, validation: string }
export type Checked = Content['checked'][number]
type Dep = NonNullable<WfData['dependencies']>[number]
/** The dependencies the workflow checks one by one, each with its question id. */
export const checkedDeps = (d: Pick<WfData, 'dependencies'>) => (d.dependencies ?? []).filter(x => (CHECKED_KINDS as readonly string[]).includes(x.kind)).slice(0, 30)
  .map(x => ({ ...x, q: `dep:${x.kind}:${x.target_id}` }))
/** What each kind asks beyond how it is used and its key fields. */
export const DEP_ASK: Record<string, { check: string, checkHint: string, why: string }> = {
  ai_use: { check: 'How is its output checked before it is relied on?', checkHint: 'For example: the reviewer re-performs a sample of its suggestions each month', why: 'auditors ask which version of the AI the control relied on, how it was validated, and what a person checks.' },
  interface: { check: 'How do you know all the data arrived?', checkHint: 'For example: the interface log total is agreed to the source before the step starts', why: 'a control that relies on an interface relies on it moving all the data, unchanged.' },
  bot: { check: 'How do you know the BOT ran fully?', checkHint: 'For example: its run report shows every item processed, and the exceptions queue is cleared', why: 'a control that relies on a BOT relies on it running every time, on all the items.' }
}
/** What a preparer can add from the workflow when the control relies on something not listed. */
export const RELIES_ON = {
  ai_use: { label: 'An AI tool or model', resource: 'ai-uses' },
  interface: { label: 'An interface between systems', resource: 'interfaces' },
  bot: { label: 'A BOT', resource: 'bots' },
  service_org: { label: 'A service organisation', resource: 'service-orgs' }
} as const
export type ReliesKind = keyof typeof RELIES_ON
export const depLabel = (x: Pick<Dep, 'label' | 'ref' | 'name'>) => `${x.label} ${x.ref} ${x.name}`.replace(/\s+/g, ' ').trim()
export const extractLine = (r: Pick<ReportAnswer, 'pdf' | 'total' | 'count'>) => [r.pdf === true ? 'Extracted to PDF' : r.pdf === false ? 'Not extracted to PDF' : '',
  r.total === true ? 'total amount visible' : r.total === false ? 'no total on screen' : '', r.count === true ? 'row count visible' : r.count === false ? 'no row count on screen' : ''].filter(Boolean).join(' · ')

/**
 * The guides GuideMate has for a control: the basics every preparer needs, and, for each report
 * and AI agent the control relies on, its page saying whether it can be relied on and what to keep.
 */
export function suggestGuides (ctl: { nature?: string | null, uses_reports?: boolean | null }, deps: { kind: string, target_id: string, ref: string, name: string }[], steps: Step[]) {
  const out: { path: string, title: string, why: string }[] = []
  const usesReport = !!ctl.uses_reports || deps.some(d => d.kind === 'report') || steps.some(s => !!s.report || !!s.report_id || s.category === 'Report extraction')
  for (const d of deps.filter(x => x.kind === 'report')) out.push({ path: `/guide/report/${d.target_id}`, title: `Using ${d.ref} ${d.name}`, why: 'GuideMate: whether it can be relied on, and what to keep when you run it' })
  for (const d of deps.filter(x => x.kind === 'ai_use')) out.push({ path: `/guide/ai/${d.target_id}`, title: `Using ${d.ref} ${d.name}`, why: 'GuideMate: what to check and keep when the AI agent helps' })
  if (usesReport) out.push({ path: '/guide/basics#ipe', title: 'What is a report / IPE?', why: 'GuideMate basics: checking a report is complete and accurate' })
  out.push({ path: '/guide/basics#evidence', title: 'Control evidence', why: 'GuideMate basics: what good evidence looks like' })
  if (deps.some(x => x.kind === 'ai_use')) out.push({ path: '/guide/basics#ai', title: 'Using AI in a control', why: 'GuideMate basics: your review of what the AI suggests' })
  if (ctl.nature === 'automated' || ctl.nature === 'it_dependent') out.push({ path: '/guide/basics#itgc', title: 'IT general controls (ITGCs)', why: 'GuideMate basics: why the system behind the control must be controlled too' })
  return out
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const STOP = new Set('about after against before being between check checks control controls confirm during each every from have into make monthly other period perform performed review reviewed reviewer that their there these this those through under using where which while with within would'.split(' '))
/**
 * Whether a document is about this control, before any question is asked from it: it names the
 * control, or it names other controls and not this one, or it hardly mentions what this one is about.
 */
export function docMatches (text: string, ctl: { control_ref: string, name: string, description: string | null }, refs: string[]): { ok: true } | { ok: false, why: string } {
  const named = (r: string) => new RegExp(`(^|[^A-Za-z0-9])${esc(r.trim())}(?![0-9A-Za-z])`, 'i').test(text)
  if (named(ctl.control_ref)) return { ok: true }
  const others = [...new Set(refs.filter(r => r.trim() && r.trim().toLowerCase() !== ctl.control_ref.trim().toLowerCase() && named(r)))]
  if (others.length) return { ok: false, why: `It names ${others.slice(0, 3).join(', ')}${others.length > 3 ? '…' : ''}, not ${ctl.control_ref}.` }
  const words = [...new Set(`${ctl.name} ${ctl.description ?? ''}`.toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 5 && !STOP.has(w)))]
  const t = text.toLowerCase(); const hit = words.filter(w => t.includes(w.slice(0, Math.max(5, w.length - 2))))
  if (words.length >= 4 && hit.length / words.length < 0.25) return { ok: false, why: `It hardly mentions what ${ctl.control_ref} is about (${words.slice(0, 4).join(', ')}).` }
  return { ok: true }
}

export const PARTS = ['Your documents', 'Why it exists', 'Before you start', 'The steps', 'If something’s wrong', 'Evidence'] as const
const SRC = {
  doc: { label: 'From your documents', tone: 'doc' } as GSrc, rcm: { label: 'From the RCM', tone: 'rcm' } as GSrc, lib: { label: 'Perfirma’s library', tone: 'lib' } as GSrc,
  owner: { label: 'From the owner’s confirmation', tone: 'owner' } as GSrc, flow: { label: 'From the flowchart', tone: 'doc' } as GSrc, guide: { label: 'From GuideMate', tone: 'lib' } as GSrc, guess: { label: 'Perfirma’s draft', tone: 'guess' } as GSrc, before: { label: 'Already in the workflow', tone: 'before' } as GSrc
}
export const IPE_NOTE = 'Added by Perfirma: the step before runs a system report, so auditors expect its completeness to be checked.'
export const isAddedIpe = (s: Step) => s.details.startsWith('Added by Perfirma')

/** A completeness check after each report a step runs, when the steps have none. Marked, so the person can see it was added. */
export function withIpe (steps: Step[]): Step[] {
  const runsReport = (s: Step) => s.category === 'Report extraction' || !!s.report || !!s.report_id || /\b(run|extract|download)\b.*\breport\b|\breport\b.*\b(run|extract)/i.test(s.title)
  if (!steps.some(runsReport) || steps.some(s => s.category === 'Completeness and accuracy check')) return steps
  const at = steps.findIndex(runsReport)
  const check = newStep({ title: 'Check the report is complete: its parameters, and its total agreed to the system', category: 'Completeness and accuracy check', where: 'system', minutes: 5, details: IPE_NOTE,
    todo: ['Screenshot the parameters and the row count', 'Agree the report total to the general ledger or the system’s own total', 'Save both with the report'], evidence_needed: 'Parameters, row count and the agreed total' })
  return [...steps.slice(0, at + 1), check, ...steps.slice(at + 1)]
}

// Amounts written in a sentence: "£10,000", "XOF 15,000,000", "$5m". Normalised so they can be compared.
const AMOUNT = /(?:[£$€]|\b[A-Z]{3}\s?)\d(?:[\d,]*\d)?(?:\.\d+)?(?:\s?(?:k|m|bn)\b)?/g
const norm = (a: string) => { const m = a.replace(/,/g, '').match(/([£$€]|[A-Z]{3})?\s?(\d+(?:\.\d+)?)\s?(k|m|bn)?/i); if (!m) return a
  return `${(m[1] ?? '').toUpperCase()}${Number(m[2]) * ({ k: 1e3, m: 1e6, bn: 1e9 }[(m[3] ?? '').toLowerCase()] ?? 1)}` }
export const amountsIn = (text: string) => [...new Set(text.match(AMOUNT) ?? [])]
/** The owner's confirmed threshold, and a different amount the steps use, when there is one. */
export function thresholdClash (owner: string | null | undefined, steps: Step[]): { owner: string, steps: string, step: number } | null {
  const mine = amountsIn(owner ?? '')[0]; if (!mine) return null
  for (let i = 0; i < steps.length; i++) {
    const found = amountsIn(`${steps[i].title} ${steps[i].summary}`).find(x => norm(x) !== norm(mine) && x.replace(/[\d,.\s]|k|m|bn/gi, '') === mine.replace(/[\d,.\s]|k|m|bn/gi, ''))
    if (found) return { owner: mine, steps: found, step: i }
  }
  return null
}

/** The questions, from what the workflow, the RCM and the owner already say. */
export function questions (d: WfData, drafted?: Step[] | null): GQ[] {
  const c = d.content; const ctl = d.control
  const why = suggestWhy({ name: ctl.name, description: ctl.description, sub_process: ctl.sub_process })
  const objective = c.objective || ctl.objective || why?.objective || ''
  const steps = withIpe(drafted ?? c.steps)
  const clash = thresholdClash(ctl.threshold_note, steps)
  const access = [...new Set(c.access.items)]
  const evidence = c.evidence.map(e => e.title)
  const usesReport = steps.some(s => s.category === 'Report extraction' || !!s.report || !!s.report_id) || !!ctl.uses_reports
  const guideOpts = [...(d.guides ?? []).map(g => ({ v: g.url, l: g.title, sub: g.why })), ...c.guides.filter(g => g.url && !(d.guides ?? []).some(x => x.url === g.url)).map(g => ({ v: g.url!, l: g.label, sub: 'Already in the workflow' }))]
  const goodOpts = c.good.items.length ? c.good.items : [...(usesReport ? ['The report, dated, with its parameters and its total agreed (IPE)'] : []), 'Every difference or exception explained, with its support', 'Signed by the preparer and the reviewer, with dates']
  const reviewerGuess = d.reviewer_person_id ?? (ctl.owner_person_id && ctl.owner_person_id !== d.me?.id ? ctl.owner_person_id : null)
  return [
    { id: 'docs', part: 0, type: 'custom', short: 'Drafted from', ask: d.documents.length ? `There ${d.documents.length === 1 ? 'is 1 document' : `are ${d.documents.length} documents`} for ${ctl.control_ref}. Which should I draft the steps from?` : `There are no documents for ${ctl.control_ref} yet. Add one, or start from what the RCM says.`,
      why: 'each file is checked for sensitive data before it is kept, so nothing personal ends up in the workflow.',
      label: v => { const x = v as { ids: string[], steps: number } | null; return !x ? 'Kept the current steps' : x.ids.length ? `${x.ids.length} document${x.ids.length === 1 ? '' : 's'}, ${x.steps} steps drafted` : 'From the RCM' } },
    { id: 'why', part: 1, type: 'single', short: 'Why it exists', ask: `The RCM says what the control does, not why it exists. ${why && !c.objective ? `Here’s why ${/^[aeiou]/i.test(why.type) ? 'an' : 'a'} ${why.type.toLowerCase()} usually exists.` : 'Here’s why it exists.'} Is that right for yours?`,
      sub: objective || undefined, src: c.objective ? SRC.before : why ? SRC.lib : SRC.rcm, prefill: objective ? 'yes' : undefined,
      why: 'this is the first thing anyone reads on the workflow, and the first thing an auditor asks.',
      options: [{ v: 'yes', l: 'Yes, that’s why we do it' }, { v: 'reword', l: 'I’d put it differently' }] },
    { id: 'whyText', part: 1, type: 'text', short: 'In your words', show: a => has(a, 'why', 'reword') || !objective, ask: 'Why does it exist? A sentence, in your words.', draft: objective || undefined, placeholder: 'For example: each month we make sure every cost we owe is in the books.' },
    { id: 'plain', part: 1, type: 'text', long: true, short: 'In plain terms', ask: 'In plain terms, what does the control do, and why does it matter?', sub: 'This is the sentence under “How it works, in plain terms”, for someone who has never done it.',
      draft: c.control || why?.control || undefined, src: c.control ? SRC.before : why ? SRC.lib : undefined, placeholder: 'For example: we agree the customer ledger to the general ledger, so the receivables in the accounts are the ones we can actually collect.',
      why: 'the reader needs to see where the control stands in the process and why it is important, before the steps.' },
    { id: 'before', part: 1, type: 'text', short: 'Just before it', ask: d.place ? `The ${d.place.chart} flowchart shows ${ctl.control_ref} on “${d.place.at}”${d.place.team ? `, done by ${d.place.team}` : ''}. What happens just before it in the process?` : `Where does ${ctl.control_ref} sit in the process? What happens just before it?`,
      draft: c.before || d.place?.before.join('; ') || undefined, src: c.before ? SRC.before : d.place?.before.length ? SRC.flow : undefined, placeholder: 'For example: invoices and cash receipts are posted to the customer ledger' },
    { id: 'after', part: 1, type: 'text', short: 'What follows it', ask: 'And what happens after it, or relies on it being right?',
      draft: c.after || d.place?.after.join('; ') || c.relied_on_by.map(x => x.name).join('; ') || why?.relied_on_by.map(x => x.name).join('; ') || undefined,
      src: c.after ? SRC.before : d.place?.after.length ? SRC.flow : c.relied_on_by.length ? SRC.before : why ? SRC.lib : undefined, placeholder: 'For example: the month-end close and the bad debt provision' },
    ...(access.length ? [{ id: 'access', part: 2, type: 'multi' as const, short: 'Access', ask: 'What access does someone need to do it?', sub: 'Pick all that apply.', options: access.map(x => ({ v: x, l: x })), prefill: access, src: c.example ? SRC.guess : SRC.before,
      why: 'someone covering for you can request access before the deadline, not on the day.' }] : []),
    { id: 'accessMore', part: 2, type: 'text', short: 'Other access', ask: 'Any other access?', optional: true, placeholder: 'For example, Coupa: view purchase orders' },
    ...(guideOpts.length ? [{ id: 'guides', part: 2, type: 'multi' as const, short: 'Guides', ask: 'GuideMate has these guides for this control. Are they the right ones to point the preparer to?', sub: 'Untick any that don’t apply.',
      options: guideOpts, prefill: guideOpts.map(o => o.v), src: SRC.guide, why: 'whoever covers for you finds the right guidance from the workflow, not by asking around.' }] : []),
    { id: 'guideMore', part: 2, type: 'text', short: 'Other guide', optional: true, ask: 'Any other guide, such as a desk procedure? Paste its link.', placeholder: 'https://…' },
    { id: 'policy', part: 2, type: 'text', short: 'Company policy', optional: true, ask: 'Is there a company policy this control follows? Paste the link from your intranet.',
      sub: 'For a reconciliation, for example, the balance sheet reconciliation policy.', placeholder: 'https://…', prefill: c.policies.find(p => p.url)?.url ?? '', src: c.policies.some(p => p.url) ? SRC.before : undefined },
    { id: 'good', part: 2, type: 'multi', short: 'Good example', ask: 'What does a good, complete period look like?', sub: 'Pick all that apply. This is “Good example” in What you need.',
      options: [...goodOpts.map(x => ({ v: x, l: x })), { v: 'more', l: 'Something else', sub: 'Add it in your words' }], prefill: c.good.items.length ? c.good.items : goodOpts, src: c.good.items.length ? (c.example ? SRC.guess : SRC.before) : SRC.lib,
      why: 'the preparer and the reviewer know what finished looks like before they start.' },
    { id: 'goodMore', part: 2, type: 'text', short: 'Also in a good period', show: a => has(a, 'good', 'more'), ask: 'What else is in a good, complete period?', placeholder: 'For example, the reconciliation signed by both on the same day' },
    { id: 'goodLink', part: 2, type: 'text', short: 'Example of a good period', optional: true, ask: 'Do you have an example of a good, completed period? Paste its link.', sub: 'An earlier period that passed review is ideal. Screenshots for each step can be added with the steps.', placeholder: 'https://…', prefill: c.good.examples.find(x => x.url)?.url ?? '' },
    { id: 'template', part: 2, type: 'single', short: 'Template', ask: 'Is there a template for it?', options: [{ v: 'link', l: 'Yes: I’ll link to it', sub: 'So it opens straight from the workflow' }, { v: 'none', l: 'No, we use the report as it comes' }],
      prefill: c.templates.some(t => t.url) ? 'link' : undefined, src: c.templates.some(t => t.url) ? SRC.before : undefined },
    { id: 'templateLink', part: 2, type: 'text', short: 'Template link', show: a => has(a, 'template', 'link'), ask: 'Paste the link to the template.', placeholder: 'https://…', prefill: c.templates.find(t => t.url)?.url ?? '' },
    { id: 'steps', part: 3, type: 'custom', short: 'The steps', ask: 'Check each step: what it is, who does it, how long it takes, and what kind of step it is.', src: drafted ? SRC.doc : c.example ? SRC.guess : SRC.before,
      prefill: steps, keptLabel: steps.some(isAddedIpe) ? 'One step is added: a step runs a system report, so its completeness must be checked (IPE).' : undefined,
      why: 'time per step shows where the time goes and which steps could be automated. One total can’t tell us that.',
      label: v => { const s = v as Step[]; const p = s.filter(x => x.role !== 'reviewer').reduce((n, x) => n + x.minutes, 0); const r = s.filter(x => x.role === 'reviewer').reduce((n, x) => n + x.minutes, 0); return `${s.length} steps · preparer ${p} min · reviewer ${r} min` } },
    ...(usesReport ? [{ id: 'report', part: 3, type: 'custom' as const, short: 'The report', ask: 'Tell me about the report you run: which one it is, its parameters, its key fields and how you extract it.',
      sub: 'This also updates the report’s record in the inventory, so the key report record and the workflow say the same.', why: 'auditors re-run the report with the same parameters, and check the fields the control relies on.',
      label: (v: unknown) => { const r = v as ReportAnswer | null; if (!r) return 'Not given'; const rep = d.reports?.find(x => x.id === r.report_id); return [rep ? rep.ref : r.technical_name || 'Report', r.parameters && 'parameters given', r.fields.length ? `${r.fields.length} key fields` : '', extractLine(r)].filter(Boolean).join(' · ') } }] : []),
    ...checkedDeps(d).map(x => { const before = c.checked.find(k => k.kind === x.kind && k.target_id === x.target_id)
      return { id: x.q, part: 3, type: 'custom' as const, optional: true, short: `${x.ref}`, ask: `${ctl.control_ref} relies on ${depLabel(x)}. Which step uses it, how, and what are its key fields?`,
        sub: x.kind === 'ai_use' ? 'Also the version relied on and how it was validated. Blanks on its record are filled from your answer; when the workflow is approved, this stands as the owner\u2019s confirmation of how it is used.'
          : 'Blanks on its record are filled from your answer; when the workflow is approved, this stands as the owner\u2019s confirmation of how it is used.',
        why: DEP_ASK[x.kind].why, src: before ? SRC.before : x.how_used ? SRC.rcm : undefined,
        label: (v: unknown) => { const r = v as DepAnswer | null; if (!r) return 'Not given'; return [r.step !== null ? `step ${r.step + 1}` : '', r.how_used && 'how it is used', r.fields.length ? `${r.fields.length} key fields` : '', r.version && `version ${r.version}`, r.check && 'checked'].filter(Boolean).join(' · ') || 'Confirmed' } } }),
    { id: 'more', part: 3, type: 'custom' as const, optional: true, short: 'Anything else', ask: `Does ${ctl.control_ref} rely on anything not listed yet: an AI tool, an interface, a BOT or a service organisation?`,
      sub: 'Add it here. It is found by its ID, or added as a draft for its owner, IT and compliance to complete; the link is checked like any other.',
      why: 'a control is only as reliable as what it relies on, so each one needs to be on record.',
      label: (v: unknown) => { const n = Array.isArray(v) ? v.length : 0; return n ? `${n} added` : 'Nothing else' } },
    ...(clash ? [{ id: 'clash', part: 3, type: 'single' as const, short: 'Threshold', ask: `These don’t agree. Step ${clash.step + 1} uses ${clash.steps}, but ${ctl.owner ?? 'the owner'} confirmed ${clash.owner}. Which should it use?`,
      why: 'the steps must match what the control says, or the auditor will raise it.',
      options: [{ v: 'owner', l: clash.owner, sub: `What ${ctl.owner ?? 'the owner'} confirmed` }, { v: 'steps', l: clash.steps, sub: 'What the documents say' }, { v: 'other', l: 'Another amount' }, { v: 'ask', l: `I’m not sure: ask ${ctl.owner ?? 'the owner'}` }] }] : []),
    { id: 'clashOther', part: 3, type: 'text', short: 'Threshold', show: a => has(a, 'clash', 'other'), ask: 'What’s the amount? The owner is asked to confirm it.', placeholder: 'For example, £5,000' },
    { id: 'reviewer', part: 3, type: 'custom', short: 'Reviewer', ask: 'Who reviews and signs it off?', sub: 'Not you: the person who prepares a control can’t also review it.', prefill: reviewerGuess ?? undefined, src: d.reviewer_person_id ? SRC.before : reviewerGuess ? SRC.rcm : undefined,
      label: v => d.people.find(p => p.id === v)?.name ?? 'Someone' },
    { id: 'problem', part: 4, type: 'text', long: true, short: 'If something’s wrong', ask: 'What should someone do when a check fails?', sub: 'One step per line. This becomes “If something’s wrong” on the workflow.',
      draft: c.problem.what_to_do.length ? c.problem.what_to_do.map((x, i) => `${i + 1}. ${x}`).join('\n') : undefined, src: c.problem.what_to_do.length ? (c.example ? SRC.guess : SRC.before) : undefined },
    { id: 'evidence', part: 5, type: 'multi', short: 'Evidence', ask: 'What should be kept as evidence each time?', sub: 'Pick all that apply.', options: [...evidence.map(x => ({ v: x, l: x })), { v: 'more', l: 'Something else', sub: 'Add it in your words' }],
      prefill: evidence, src: c.example ? SRC.guess : SRC.before, why: 'auditors ask for this every quarter. Listing it here means the preparer knows before they start.' },
    { id: 'evidenceMore', part: 5, type: 'text', short: 'Other evidence', show: a => has(a, 'evidence', 'more'), ask: 'What else is kept?', placeholder: 'For example, the reversal journal and its approval' },
    ...(usesReport ? [{ id: 'ipe', part: 5, type: 'multi' as const, short: 'Report completeness', ask: 'A step runs a system report. How will you show it was complete and accurate?', sub: 'Pick all that apply.', src: SRC.guess, prefill: ['shot', 'tie'],
      keptLabel: 'Auditors usually want both for a key control.', why: 'auditors test reports a control relies on. They call this IPE.',
      options: [{ v: 'shot', l: 'A screenshot of the parameters and the row count' }, { v: 'tie', l: 'Tie the report total to the general ledger' }, { v: 'more', l: 'Another check' }, { v: 'unsure', l: 'I’m not sure' }] }] : []),
    { id: 'ipeMore', part: 5, type: 'text', short: 'Other check', show: a => has(a, 'ipe', 'more'), ask: 'What’s the other check?', placeholder: 'For example, agree the row count to a second report' },
    { id: 'folder', part: 5, type: 'text', short: 'Evidence folder', ask: 'Where is the evidence kept? Paste the link.', placeholder: 'https://…', prefill: c.evidence_folder ?? '', optional: true }
  ]
}

const IPE_EVIDENCE: Record<string, string> = { shot: 'Screenshot of the report parameters and row count', tie: 'Report total agreed to the general ledger' }
const lines = (t: string) => t.split('\n').map(x => x.replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim()).filter(Boolean)
const https = (v: string | undefined) => v && /^https?:\/\//i.test(v.trim()) ? v.trim() : null

/** The workflow's content from the answers: what is not asked stays as it was. */
export function toContent (d: WfData, qs: GQ[], a: GAnswers): { content: Content, reviewer: string | null, report: { id: string, values: Record<string, unknown> } | null, records: DepRecord[] } {
  const c = d.content
  const clash = qs.some(q => q.id === 'clash') ? thresholdClash(d.control.threshold_note, withIpe((a.steps?.v as Step[] | undefined) ?? c.steps)) : null
  const amount = has(a, 'clash', 'owner') ? clash?.owner : has(a, 'clash', 'other') ? val(a, 'clashOther') : null
  let steps = ((a.steps?.v as Step[] | undefined) ?? c.steps).map(s => ({ ...s }))
  if (clash && amount) steps = steps.map(s => ({ ...s, title: s.title.split(clash.steps).join(amount).slice(0, 120), summary: s.summary.split(clash.steps).join(amount).slice(0, 400) }))
  const evidence = [...(val<string[]>(a, 'evidence') ?? c.evidence.map(e => e.title)).filter(x => x !== 'more'), ...(a.evidenceMore && !a.evidenceMore.skipped ? [val(a, 'evidenceMore')!] : []),
    ...(val<string[]>(a, 'ipe') ?? []).filter(x => IPE_EVIDENCE[x]).map(x => IPE_EVIDENCE[x]), ...(a.ipeMore ? [val(a, 'ipeMore')!] : [])]
  const notes = new Map(c.evidence.map(e => [e.title, e.note]))
  const access = [...(val<string[]>(a, 'access') ?? c.access.items), ...(a.accessMore && !a.accessMore.skipped ? [val(a, 'accessMore')!] : [])]
  const link = https(val(a, 'templateLink'))
  const templates = has(a, 'template', 'link') && link ? [{ label: c.templates[0]?.label ?? 'Template', url: link }, ...c.templates.slice(1)] : has(a, 'template', 'none') ? c.templates.filter(t => t.url) : c.templates
  const linkOf = (id: string) => https(val(a, id))
  // The guides confirmed; names still waiting for a link stay only when none was confirmed.
  const picked = (val<string[]>(a, 'guides') ?? []).map(url => ({ label: qs.find(q => q.id === 'guides')?.options?.find(o => o.v === url)?.l ?? 'Guide', url }))
  const guides = a.guides ? (picked.length ? picked : c.guides.filter(g => !g.url)) : c.guides
  const guideMore = linkOf('guideMore'); const policy = linkOf('policy'); const goodLink = linkOf('goodLink')
  const good = a.good ? [...(val<string[]>(a, 'good') ?? []).filter(x => x !== 'more'), ...(a.goodMore && !a.goodMore.skipped ? [val(a, 'goodMore')!] : [])] : c.good.items
  const rep = a.report && !a.report.skipped ? val<ReportAnswer>(a, 'report') : null
  if (rep) { const k = steps.findIndex(s => s.category === 'Report extraction' || !!s.report || !!s.report_id); const at = k >= 0 ? k : steps.findIndex(s => /report/i.test(s.title))
    if (at >= 0) { const s = steps[at]; const base = s.report ?? { technical_name: '', source: '', date_field: '', date_range: '', fields: [], entities: [], save_as: '', parameters: '', extract: '' }
      steps[at] = { ...s, report_id: rep.report_id ?? s.report_id, report: { ...base, technical_name: (rep.technical_name || base.technical_name).slice(0, 120), parameters: rep.parameters.slice(0, 400), fields: rep.fields.map(f => f.slice(0, 60)).slice(0, 30), extract: extractLine(rep).slice(0, 200) } } } }
  const { checked, records } = checkedFrom(d, a)
  const objective = (has(a, 'why', 'reword') || !a.why) && a.whyText ? val(a, 'whyText')! : c.objective || d.control.objective || suggestWhy({ name: d.control.name, description: d.control.description, sub_process: d.control.sub_process })?.objective || ''
  return {
    content: { ...c, example: false, objective: objective.slice(0, 500), steps,
      control: a.plain && !a.plain.skipped ? val<string>(a, 'plain')!.slice(0, 1000) : c.control,
      before: a.before && !a.before.skipped ? val<string>(a, 'before')!.slice(0, 300) : c.before, after: a.after && !a.after.skipped ? val<string>(a, 'after')!.slice(0, 300) : c.after,
      guides: [...guides, ...(guideMore && !guides.some(g => g.url === guideMore) ? [{ label: 'Guide', url: guideMore }] : [])].slice(0, 20),
      policies: policy ? [{ label: c.policies.find(p => p.url === policy)?.label ?? 'Company policy', url: policy }, ...c.policies.filter(p => p.url !== policy)].slice(0, 20) : c.policies,
      good: { items: [...new Set(good)].slice(0, 20).map(x => x.slice(0, 300)), examples: goodLink ? [{ label: c.good.examples.find(x => x.url === goodLink)?.label ?? 'A good, completed period', url: goodLink }, ...c.good.examples.filter(x => x.url !== goodLink)].slice(0, 20) : c.good.examples },
      access: { ...c.access, items: [...new Set(access)].slice(0, 20), needs: c.access.needs.filter(n => access.some(x => x.startsWith(n.system))) },
      templates, problem: { ...c.problem, what_to_do: a.problem && !a.problem.skipped ? lines(val(a, 'problem')!).slice(0, 20) : c.problem.what_to_do },
      evidence: [...new Set(evidence)].slice(0, 20).map(title => ({ title: title.slice(0, 120), note: notes.get(title) ?? '' })),
      evidence_folder: https(val(a, 'folder')) ?? c.evidence_folder, checked },
    reviewer: val(a, 'reviewer') ?? d.reviewer_person_id,
    // What the report answer changes on the report's own record.
    report: rep?.report_id ? { id: rep.report_id, values: { ...(rep.parameters ? { parameters: rep.parameters } : {}), ...(rep.technical_name ? { technical_name: rep.technical_name } : {}),
      ...(rep.pdf !== null ? { extract_pdf: rep.pdf } : {}), ...(rep.total !== null ? { total_visible: rep.total } : {}), ...(rep.count !== null ? { row_count_visible: rep.count } : {}),
      ...(rep.fields.length ? { data_fields: rep.fields.map(field => ({ field, key: true })) } : {}) } } : null,
    records
  }
}

// What a dependency answer offers its own record: blanks to fill, and key fields to add. Only blanks are
// filled and fields only added, so nothing IT or compliance wrote is replaced.
export type DepRecord = { resource: 'ai-uses' | 'interfaces' | 'bots', id: string, blanks: Record<string, string>, fields: string[] }
const RESOURCE_OF = { ai_use: 'ai-uses', interface: 'interfaces', bot: 'bots' } as const
export function checkedFrom (d: WfData, a: GAnswers): { checked: Checked[], records: DepRecord[] } {
  const checked: Checked[] = []; const records: DepRecord[] = []
  for (const x of checkedDeps(d)) {
    const before = d.content.checked.find(k => k.kind === x.kind && k.target_id === x.target_id)
    const r = a[x.q] && !a[x.q].skipped ? val<DepAnswer>(a, x.q) : null
    if (!r) { if (before) checked.push(before); continue }
    const fields = [...new Set(r.fields.map(f => f.trim().slice(0, 60)).filter(Boolean))].slice(0, 30)
    checked.push({ kind: x.kind as Checked['kind'], target_id: x.target_id, step: r.step, how_used: r.how_used.trim().slice(0, 2000), fields, check: r.check.trim().slice(0, 1000),
      version: x.kind === 'ai_use' ? r.version.trim().slice(0, 200) : '', validation: x.kind === 'ai_use' ? r.validation.trim().slice(0, 2000) : '' })
    const blanks: Record<string, string> = x.kind === 'ai_use' ? { ...(r.version.trim() ? { version: r.version.trim() } : {}), ...(r.validation.trim() ? { validation_note: r.validation.trim() } : {}) }
      : x.kind === 'bot' && r.how_used.trim() ? { description: r.how_used.trim() } : {}
    const kindOf = x.kind as keyof typeof RESOURCE_OF
    if (Object.keys(blanks).length || (fields.length && kindOf !== 'bot')) records.push({ resource: RESOURCE_OF[kindOf], id: x.target_id, blanks, fields: kindOf === 'bot' ? [] : fields })
  }
  return { checked, records }
}

/** What the person should look at before sending it. */
export function checks (d: WfData, a: GAnswers): { title: string, text: string, q: string }[] {
  const out: { title: string, text: string, q: string }[] = []
  const steps = (a.steps?.v as Step[] | undefined) ?? []
  if (has(a, 'clash', 'ask')) out.push({ title: 'The threshold is waiting for the owner', text: `${d.control.owner ?? 'The owner'} is asked which amount the steps should use before the workflow is approved.`, q: 'clash' })
  if (has(a, 'ipe', 'unsure')) out.push({ title: 'No proof the report was complete', text: 'A step relies on a system report. Without a screenshot or a tie-out, auditors may test it themselves.', q: 'ipe' })
  const runs = steps.some(s => s.category === 'Report extraction' || !!s.report)
  if (runs && !steps.some(s => s.category === 'Completeness and accuracy check')) out.push({ title: 'No step checks the report', text: 'A step runs a system report, but no step checks it is complete. Auditors test this (IPE).', q: 'steps' })
  const noTime = steps.filter(s => !s.minutes).length; const noKind = steps.filter(s => !s.category).length
  if (noTime) out.push({ title: `${noTime} step${noTime === 1 ? ' has' : 's have'} no time`, text: 'Each step needs its own time, so we can see where the time goes.', q: 'steps' })
  if (noKind) out.push({ title: `${noKind} step${noKind === 1 ? ' has' : 's have'} no kind`, text: 'Say what kind of step each one is, so steps can be compared across controls.', q: 'steps' })
  if (steps.length && !steps.some(s => s.role === 'reviewer')) out.push({ title: 'No review step', text: 'The last step is usually the reviewer checking and signing it off.', q: 'steps' })
  if (val(a, 'reviewer') && val(a, 'reviewer') === d.me?.id) out.push({ title: 'You are named as reviewer', text: 'The person who prepares a control can’t also review it.', q: 'reviewer' })
  if (a.folder && !a.folder.skipped && !https(val(a, 'folder'))) out.push({ title: 'The evidence folder isn’t a link', text: 'Paste a link starting with https://, so it opens from the workflow.', q: 'folder' })
  return out
}
export { TASK_CATEGORIES }

// What a report, AI use, interface or BOT already holds on its own record (from an upload, or from IT), so the
// workflow chat opens with it for the preparer to confirm or correct, instead of asking for it again.
export type OnRecord = { technical_name: string, parameters: string, fields: string[], pdf: boolean | null, total: boolean | null, count: boolean | null, version: string, validation: string }
export function onRecord (rec: Record<string, any> | null | undefined): OnRecord | null {
  if (!rec) return null
  const str = (v: unknown) => typeof v === 'string' ? v.trim() : ''
  const tri = (v: unknown) => typeof v === 'boolean' ? v : null
  const fields = Array.isArray(rec.data_fields) ? [...new Set((rec.data_fields as any[]).map(f => str(f?.field)).filter(Boolean))].slice(0, 30) : []
  const validation = str(rec.validation_note) || (str(rec.validated_on) ? `Validated on ${str(rec.validated_on)}` : '')
  const r: OnRecord = { technical_name: str(rec.technical_name).slice(0, 120), parameters: str(rec.parameters).slice(0, 400), fields, pdf: tri(rec.extract_pdf), total: tri(rec.total_visible), count: tri(rec.row_count_visible),
    version: str(rec.version).slice(0, 200), validation: validation.slice(0, 2000) }
  return Object.values(r).some(v => Array.isArray(v) ? v.length : v !== null && v !== '') ? r : null
}
/** A report answer with its blanks filled from the report's record: what the preparer typed or the steps say comes first. */
export function withRecord (a: ReportAnswer, rec: OnRecord | null | undefined): ReportAnswer {
  if (!rec) return a
  return { ...a, technical_name: a.technical_name || rec.technical_name, parameters: a.parameters || rec.parameters, fields: a.fields.length ? a.fields : rec.fields,
    pdf: a.pdf ?? rec.pdf, total: a.total ?? rec.total, count: a.count ?? rec.count }
}
