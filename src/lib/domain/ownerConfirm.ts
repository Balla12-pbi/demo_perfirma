// The control owner's guided confirmation: one question at a time, pre-filled from the
// RCM (and from what Perfirma reads in the description), then a review of everything
// before the owner confirms. Pure functions, so the flow can be tested without a page.
//
// What the owner changes in fields the GRC holds (frequency, type, assertions, the
// threshold) is not written over the RCM: it goes to the 2nd line, who update the GRC.
import { ASSERTIONS, SENSITIVITY } from './review'
import { splitSystemNames } from './lists'

export type Item = { id: string, ref: string, name: string }
export type Dep = { kind: string, target_id: string, how_used: string | null, ref: string, name: string }
export type ConfirmData = {
  control: {
    id: string, control_ref: string, name: string, description: string | null, objective: string | null, risk_ref: string | null, risk_description: string | null,
    frequency: string | null, nature: string, control_kind: string | null, assertions: string | null, key_control: boolean,
    uses_threshold: boolean, threshold_note: string | null, due_by: string | null, team: string | null, owner_function: string | null, business_unit: string | null,
    data_sensitivity: string | null, evidence_retained: string | null, owner: string | null, owner_person_id: string | null, suggestions: Record<string, any> | null,
    confirmed_at: string | null, regulations: string | null, uses_service_org: boolean, interface_control: boolean, uses_reports: boolean, uses_ai: boolean, uses_bot: boolean
  }
  process: string | null
  scope: { entities: string[], fslis: string[] }
  dependencies: Dep[]
  inventories: Record<string, Item[]>
  directory: { id: string, name: string }[]
  lists: { teams: string[], regulations: { id: string, label: string, name?: string }[], linked_regulations: string[] }
  preparers: string[]
  reviewers: string[]
  me: { id: string, name: string } | null
}

export type Pick = { ids: string[], fresh: string[] }
export type Ans = { v: any, l: string, skipped?: boolean, auto?: boolean }
export type Answers = Record<string, Ans>
export type Opt = { v: string, l: string, sub?: string }
export type Src = 'rcm' | 'guess' | 'before'
export type Q = {
  id: string, step: number, type: 'single' | 'multi' | 'text' | 'pick', ask: string, short: string,
  sub?: string, why?: string, options?: Opt[] | ((a: Answers) => Opt[]), exclusive?: string[],
  prefill?: any, src?: Src, prefillText?: string, show?: (a: Answers) => boolean,
  optional?: boolean, long?: boolean, draft?: string, placeholder?: string, kind?: string, items?: Item[],
  /** Why an option cannot be picked, given the answers so far. */
  blocked?: (a: Answers, v: string) => string | null
}

export const STEPS = ['Is it yours?', 'When and who', 'How it works', 'Systems and tools', 'Evidence', 'Review'] as const
export const SRC_LABEL: Record<Src, string> = { rcm: 'From the RCM', guess: 'Our best guess', before: 'Your last answer' }

export const FREQ: Opt[] = [
  { v: 'daily', l: 'Every day' }, { v: 'weekly', l: 'Every week' }, { v: 'monthly', l: 'Every month' }, { v: 'quarterly', l: 'Every quarter' },
  { v: 'semi_annual', l: 'Twice a year' }, { v: 'annual', l: 'Once a year' }, { v: 'event_driven', l: 'Only when something triggers it' }, { v: 'continuous', l: 'All the time' }]
export const NATURE: Opt[] = [{ v: 'manual', l: 'A person does it' }, { v: 'it_dependent', l: 'The system flags, a person decides' }, { v: 'automated', l: 'The system does it on its own' }]
export const NATURE_NAME: Record<string, string> = { manual: 'Manual', it_dependent: 'IT-dependent manual', automated: 'Automated' }
const KIND: Opt[] = [{ v: 'preventive', l: 'Before it’s booked', sub: 'Nothing goes through until it has been checked' }, { v: 'detective', l: 'After it’s booked', sub: 'What is already in the books is checked and fixed' }]
// The assertions in words an owner uses.
const PLAIN: Record<typeof ASSERTIONS[number], [string, string]> = {
  'Existence or occurrence': ['It’s real', 'Nothing is recorded that did not happen'], Completeness: ['Nothing is missing', 'Everything that happened is recorded'],
  Accuracy: ['The amounts are right', 'Each item is recorded at the right amount'], 'Valuation or allocation': ['It’s valued correctly', 'Estimates and allocations are right'],
  'Rights and obligations': ['We own it or owe it', 'The asset or liability is really ours'], 'Cut-off': ['It’s in the right period', 'Items land in the month they belong to'],
  'Presentation and disclosure': ['It’s shown correctly', 'It is classified and disclosed properly'] }
const ASSERT_OPTS: Opt[] = ASSERTIONS.map(a => ({ v: a, l: PLAIN[a][0], sub: PLAIN[a][1] }))
const EVIDENCE: Opt[] = [{ v: 'sharepoint', l: 'A SharePoint or Teams folder' }, { v: 'system', l: 'Attached in the system' }, { v: 'drive', l: 'A shared drive' }, { v: 'email', l: 'In my email' }, { v: 'other', l: 'Somewhere else' }]
export const MULTI = '__multi'; export const UNSURE = '__unsure'; export const OTHER = '__other'; export const SOX_ONLY = '__sox'
const special = (v: string) => v === MULTI || v === UNSURE || v === OTHER

const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const freqLabel = (v: string | null | undefined) => FREQ.find(f => f.v === v)?.l ?? null

/** Preventive or detective, from how the description reads. */
export function guessKind (text: string) {
  const prevents = /\b(before (it is|they are|being) (posted|paid|booked|released)|prior to|authori[sz]|approv|block|prevent|cannot be (posted|paid))/i.test(text)
  const detects = /\b(review|reconcil|investigat|follow(s|ed)? up|month.?end|period.?end|after)/i.test(text)
  return prevents && !detects ? 'preventive' : 'detective'
}
/** The assertions a control's own words point to. */
export function guessAssertions (text: string): string[] {
  const t = text.toLowerCase(); const out: string[] = []
  if (/exist|occur|genuine|valid|fictitious/.test(t)) out.push('Existence or occurrence')
  if (/complete|missing|unrecorded|understat|goods received not invoiced|grni/.test(t)) out.push('Completeness')
  if (/accura|correct amount|agree|recalculat/.test(t)) out.push('Accuracy')
  if (/valu|impair|provision|estimate|allocat/.test(t)) out.push('Valuation or allocation')
  if (/rights|ownership|title/.test(t)) out.push('Rights and obligations')
  if (/cut.?off|period.?end|month.?end|right period/.test(t)) out.push('Cut-off')
  if (/disclos|presentation|classif/.test(t)) out.push('Presentation and disclosure')
  return out
}
/** The assertions an RCM cell names, in the usual order. */
export function parseAssertions (cell: string | null | undefined): string[] {
  const t = lc(cell).replace(/cut off/g, 'cut-off'); if (!t) return []
  return ASSERTIONS.filter(a => t.includes(a.toLowerCase()) || t.includes(a.split(' ')[0].toLowerCase()))
}
/** The description as numbered lines, a start for "how do you do it". */
export function draftSteps (desc: string | null | undefined) {
  const parts = (desc ?? '').split(/(?<=[.;])\s+|\n+/).map(s => s.trim().replace(/[.;]$/, '')).filter(s => s.length > 3)
  return parts.map((s, i) => `${i + 1}. ${s.charAt(0).toUpperCase()}${s.slice(1)}.`).join('\n')
}
const evidenceGuess = (t: string | null) => !t ? undefined : /sharepoint|teams/i.test(t) ? 'sharepoint' : /e-?mail|outlook/i.test(t) ? 'email' : /drive|network|folder|server/i.test(t) ? 'drive' : /sap|erp|oracle|system|attach/i.test(t) ? 'system' : undefined

export const optionsOf = (q: Q, a: Answers): Opt[] => typeof q.options === 'function' ? q.options(a) : q.options ?? []
const linked = (d: ConfirmData, kind: string) => d.dependencies.filter(x => x.kind === kind).map(x => x.target_id)
const label = (q: Q, a: Answers, v: string) => optionsOf(q, a).find(o => o.v === v)?.l ?? v

/** The questions for one control, pre-filled from what is known about it. */
export function questions (d: ConfirmData): Q[] {
  const c = d.control; const s = c.suggestions ?? {}; const before = !!c.confirmed_at
  const desc = [c.description, c.objective].filter(Boolean).join(' ')
  const owner = c.owner ?? 'the named owner'
  const isOwner = !!d.me && d.me.id === c.owner_person_id
  const notOwner = (a: Answers) => !!a.own && a.own.v !== 'yes'
  const automated = (a: Answers) => (a.auto?.v ?? c.nature) === 'automated'
  const threshold = c.threshold_note || (typeof s.threshold === 'string' ? s.threshold : null)
  const matrixKnown = [c.frequency, c.nature].filter(Boolean).length + (threshold ? 1 : 0)
  const skipMatrix = (a: Answers) => a.matrix?.v === 'yes'
  const others = (except: string[]) => d.directory.filter(p => !except.some(e => lc(e) === lc(p.name)))
  const people = (rcm: string[]): Opt[] => {
    const first = [...(d.me ? [{ v: d.me.name, l: 'Me', sub: d.me.name }] : []), ...rcm.filter(n => !d.me || lc(n) !== lc(d.me.name)).filter(n => !/^multiple$/i.test(n)).map(n => ({ v: n, l: n, sub: 'Named in the RCM' }))]
    return [...first, ...others(first.map(o => o.v)).map(p => ({ v: p.name, l: p.name })), { v: MULTI, l: 'Several people', sub: 'It is shared, or rotates' }, { v: UNSURE, l: 'I’m not sure' }]
  }
  const firstOf = (names: string[]) => { const n = names.find(x => !/^multiple$/i.test(x)); return n ?? (names.length ? MULTI : undefined) }
  const pre = (rcmValue: unknown, guess: unknown): { prefill?: any, src?: Src } =>
    before ? { prefill: rcmValue ?? guess, src: 'before' } : rcmValue != null && rcmValue !== '' ? { prefill: rcmValue, src: 'rcm' } : guess != null ? { prefill: guess, src: 'guess' } : {}
  const ownerPre = (value: unknown, guess?: unknown): { prefill?: any, src?: Src } =>
    before && value != null && value !== '' ? { prefill: value, src: 'before' } : guess != null ? { prefill: guess, src: 'guess' } : {}

  const due = (a: Answers): Opt[] => {
    const f = a.freq?.v ?? c.frequency
    const opts = f === 'daily' || f === 'weekly' || f === 'continuous' || f === 'event_driven'
      ? [{ v: 'Same day', l: 'The same day' }, { v: 'Next working day', l: 'By the next working day' }, { v: 'Within a week', l: 'Within a week' }]
      : [{ v: 'WD3', l: 'By WD3' }, { v: 'WD5', l: 'By WD5' }, { v: 'WD7', l: 'By WD7' }, { v: 'WD10', l: 'By WD10' }]
    return [...opts, { v: OTHER, l: 'Something else' }]
  }
  const dueNow = c.due_by?.trim().toUpperCase().replace(/\s+/g, '').replace(/^BY/, '')
  const teamNow = c.team ?? c.owner_function
  const teamOpts: Opt[] = [...d.lists.teams.map(t => ({ v: t, l: t })), { v: OTHER, l: d.lists.teams.length ? 'Not on the list' : 'Type the team’s name' }, { v: UNSURE, l: 'I’m not sure' }]
  const tools = c.uses_bot || s.bot ? (c.uses_ai || s.ai ? 'both' : 'bot') : c.uses_ai || s.ai ? 'ai' : 'none'
  const sysFresh: string[] = before ? [] : ((s.systems ?? []) as string[]).flatMap(splitSystemNames).filter(n => !(d.inventories.system ?? []).some(x => lc(x.name) === lc(n)))
  const reportsNow = linked(d, 'report').length > 0 || c.uses_reports || !!s.reports
  const ifNow = linked(d, 'interface').length > 0 || c.interface_control || !!s.interface
  const svcNow = linked(d, 'service_org').length > 0 || c.uses_service_org
  const regs = d.lists.regulations

  const qs: Q[] = [
    { id: 'own', step: 0, type: 'single', short: 'Owner', ask: 'First things first: is this your control?', why: 'if it isn’t, we pass it on and you won’t be asked anything else.',
      show: () => isOwner, options: [{ v: 'yes', l: 'Yes, it’s mine' }, { v: 'doer', l: 'I do it, but someone else owns it' }, { v: 'no', l: 'No, this isn’t mine' }] },
    { id: 'ownWho', step: 0, type: 'single', short: 'Who should own it', show: notOwner, ask: 'Thanks for saying. Who should own it instead?',
      sub: 'The owner is accountable for the control working, even if someone else does the work.',
      options: [...others(d.me ? [d.me.name] : []).map(p => ({ v: p.name, l: p.name })), { v: UNSURE, l: 'I’m not sure' }] },

    { id: 'matrix', step: 1, type: 'single', short: 'Matrix details', show: () => matrixKnown >= 2 && !before,
      ask: 'The matrix says this about your control. Is it all still right?',
      sub: [freqLabel(c.frequency), NATURE.find(n => n.v === c.nature)?.l, threshold ? `Only items over ${threshold}` : null].filter(Boolean).join(' · '),
      why: 'one tap confirms them all. Pick “Some have changed” to go through them one by one.',
      options: [{ v: 'yes', l: 'Yes, all still right' }, { v: 'change', l: 'Some have changed' }] },
    { id: 'freq', step: 1, type: 'single', short: 'Frequency', ask: 'How often is it done?', options: FREQ, ...pre(c.frequency, undefined),
      prefillText: c.frequency ? `The matrix says ${lc(freqLabel(c.frequency))}.` : undefined },
    { id: 'due', step: 1, type: 'single', short: 'Due by', ask: 'By when does it need to be done?', sub: 'For a month-end control, in working days (WD) after the period closes.',
      why: 'auditors check it happened on time, and we remind you before the deadline.', options: due,
      ...(before && c.due_by ? { prefill: due({}).some(o => o.v === dueNow) ? dueNow : OTHER, src: 'before' as const } : dueNow && due({}).some(o => o.v === dueNow) ? { prefill: dueNow, src: 'rcm' as const } : {}) },
    { id: 'dueOther', step: 1, type: 'text', short: 'Due by', show: a => a.due?.v === OTHER, ask: 'What’s the deadline?', placeholder: 'For example, two days before group reporting',
      ...(c.due_by ? { prefill: c.due_by, src: (before ? 'before' : 'rcm') as Src } : {}) },
    { id: 'team', step: 1, type: 'single', short: 'Team', ask: 'Which team is it done in?', options: teamOpts,
      ...(teamNow && d.lists.teams.includes(teamNow) ? { prefill: teamNow, src: (before ? 'before' : 'rcm') as Src } : {}) },
    { id: 'teamOther', step: 1, type: 'text', short: 'Team', show: a => a.team?.v === OTHER, ask: 'What’s the team called?', placeholder: 'For example, Financial control', ...(teamNow ? { prefill: teamNow, src: 'rcm' as Src } : {}) },
    { id: 'preparer', step: 1, type: 'single', short: 'Preparer', show: a => !automated(a), ask: 'Who does the work, or pulls together what is reviewed?', sub: 'This person is the preparer.',
      options: people(d.preparers), ...(firstOf(d.preparers) ? { prefill: firstOf(d.preparers), src: (before ? 'before' : 'rcm') as Src } : {}) },
    { id: 'reviewer', step: 1, type: 'single', short: 'Reviewer', show: a => !automated(a), ask: 'And who signs off that it is done?', sub: 'This is the reviewer, usually the owner or their manager.',
      options: people(d.reviewers), ...(firstOf(d.reviewers) ? { prefill: firstOf(d.reviewers), src: (before ? 'before' : 'rcm') as Src } : {}),
      blocked: (a, v) => !special(v) && a.preparer && lc(a.preparer.v) === lc(v) ? 'Also the preparer: one person can’t do both' : null },

    { id: 'auto', step: 2, type: 'single', short: 'Type', ask: 'Does a person do it, or does the system do it on its own?', options: NATURE, ...pre(c.nature, undefined),
      prefillText: `The matrix says: ${lc(NATURE.find(n => n.v === c.nature)?.l)}.` },
    { id: 'kind', step: 2, type: 'single', short: 'Preventive or detective', ask: 'When does it catch a mistake?', options: KIND,
      why: 'it tells auditors whether the control stops errors or finds them.', ...pre(c.control_kind, guessKind(desc)),
      prefillText: c.control_kind ? undefined : `From the description we think ${guessKind(desc) === 'preventive' ? 'before' : 'after'}.` },
    { id: 'assert', step: 2, type: 'multi', short: 'Assertions', ask: 'What does it make sure of?', sub: 'Pick all that apply.', options: ASSERT_OPTS,
      ...(parseAssertions(c.assertions).length ? pre(parseAssertions(c.assertions), undefined) : guessAssertions(desc).length ? { prefill: guessAssertions(desc), src: 'guess' as Src, prefillText: 'From the description and objective, we ticked these.' } : {}),
      why: 'these are the financial statement assertions the control covers.' },
    threshold
      ? { id: 'threshold', step: 2, type: 'single', short: 'Threshold', ask: `You only look at items over ${threshold}. Is that still the cut-off?`,
          options: [{ v: 'same', l: 'Yes, still the same' }, { v: 'changed', l: 'It’s changed' }, { v: 'none', l: 'We look at all of them' }],
          prefill: 'same', src: c.threshold_note ? (before ? 'before' : 'rcm') : 'guess', prefillText: c.threshold_note ? undefined : 'We read it in the description.' }
      : { id: 'threshold', step: 2, type: 'single', short: 'Threshold', ask: 'Do you only look at items above an amount?', why: 'auditors test how a threshold was set.',
          options: [{ v: 'none', l: 'No, we look at all of them' }, { v: 'changed', l: 'Yes, above an amount' }], ...ownerPre(c.uses_threshold ? 'changed' : 'none') },
    { id: 'thresholdNew', step: 2, type: 'text', short: 'Threshold', show: a => a.threshold?.v === 'changed', ask: 'What’s the cut-off now?', placeholder: 'For example, over 10,000,000' },
    { id: 'howto', step: 2, type: 'text', long: true, optional: true, short: 'How to do it', ask: 'In a few lines, how do you do it?',
      sub: 'This becomes the “how to do the control” steps for anyone covering for you. Bullet points are fine.', draft: draftSteps(c.description) || undefined, placeholder: 'Step by step, what do you do?' },

    { id: 'ipe', step: 3, type: 'single', short: 'Reports used', ask: 'Do you work from a report out of a system?', sub: 'For example, a list of goods received but not yet invoiced.',
      why: 'auditors check that reports you rely on are complete and accurate (they call this IPE).',
      options: [{ v: 'yes', l: 'Yes, I use a system report' }, { v: 'no', l: 'No, I work from source documents' }], ...pre(before ? (c.uses_reports ? 'yes' : 'no') : undefined, reportsNow ? 'yes' : undefined) },
    { id: 'reports', step: 3, type: 'pick', kind: 'report', short: 'Reports', show: a => a.ipe?.v === 'yes', ask: 'Which report? Pick it, or add it if it isn’t listed.', placeholder: 'For example, GRNI ageing report',
      ...(linked(d, 'report').length ? { prefill: { ids: linked(d, 'report'), fresh: [] }, src: (before ? 'before' : 'rcm') as Src } : {}) },
    { id: 'systems', step: 3, type: 'pick', kind: 'system', short: 'IT systems', ask: 'Which systems or tools do you use for it?', sub: 'An ERP, a cloud application, Excel, a ticketing tool…',
      why: 'these become the IT dependencies the 2nd line tests.', placeholder: 'For example, SAP S/4HANA',
      ...(linked(d, 'system').length || sysFresh.length ? { prefill: { ids: linked(d, 'system'), fresh: sysFresh }, src: (before ? 'before' : linked(d, 'system').length ? 'rcm' : 'guess') as Src } : {}) },
    { id: 'interface', step: 3, type: 'single', short: 'Interface control', ask: 'Is part of it checking that data moved correctly from one system to another?', sub: 'For example, orders flowing from the purchasing tool into the ERP.',
      options: [{ v: 'no', l: 'No' }, { v: 'yes', l: 'Yes' }], ...pre(before ? (c.interface_control ? 'yes' : 'no') : undefined, ifNow ? 'yes' : 'no') },
    { id: 'interfaces', step: 3, type: 'pick', kind: 'interface', optional: true, short: 'Interfaces', show: a => a.interface?.v === 'yes', ask: 'Which interface? Skip if you don’t know its name.', placeholder: 'For example, Coupa to SAP purchase orders',
      ...(linked(d, 'interface').length ? { prefill: { ids: linked(d, 'interface'), fresh: [] }, src: 'rcm' as Src } : {}) },
    { id: 'tools', step: 3, type: 'single', short: 'Bot or AI', ask: 'Does a bot or an AI tool do any part of the work?', sub: 'For example, a script that pulls the list, or AI that flags unusual items.',
      options: [{ v: 'none', l: 'No, people do it all' }, { v: 'bot', l: 'A bot or script' }, { v: 'ai', l: 'An AI tool' }, { v: 'both', l: 'Both' }], ...pre(before ? tools : undefined, tools) },
    { id: 'svcorg', step: 3, type: 'single', short: 'Service organisation', ask: 'Does an outside company do any part of it?', sub: 'For example, an outsourced accounting firm or a shared service centre.',
      options: [{ v: 'no', l: 'No, it’s all in-house' }, { v: 'yes', l: 'Yes, an outside company helps' }], ...pre(before ? (c.uses_service_org ? 'yes' : 'no') : undefined, svcNow ? 'yes' : 'no') },
    { id: 'svcNames', step: 3, type: 'pick', kind: 'service_org', optional: true, short: 'Service organisations', show: a => a.svcorg?.v === 'yes', ask: 'Which company?', placeholder: 'For example, Acme Shared Services',
      ...(linked(d, 'service_org').length ? { prefill: { ids: linked(d, 'service_org'), fresh: [] }, src: 'rcm' as Src } : {}) },
    { id: 'sens', step: 3, type: 'single', short: 'Data sensitivity', ask: 'How sensitive is the information you look at?', why: 'it decides who may see the evidence and how carefully it is kept.',
      options: SENSITIVITY.map(([v, l]) => ({ v, l })), ...ownerPre(c.data_sensitivity) },

    { id: 'evidence', step: 4, type: 'single', short: 'Where evidence is kept', ask: 'Where do you keep proof that it was done?', why: 'auditors ask for it every quarter; knowing where it lives saves you a chase.',
      options: EVIDENCE, ...(evidenceGuess(c.evidence_retained) ? { prefill: evidenceGuess(c.evidence_retained), src: 'rcm' as Src } : {}),
      prefillText: c.evidence_retained ? `The matrix says: “${c.evidence_retained.slice(0, 160)}”.` : undefined },
    { id: 'evidencePath', step: 4, type: 'text', optional: true, short: 'Evidence location', show: a => !!a.evidence && a.evidence.v !== 'email', ask: 'Paste the link or folder path, if you have it to hand.', placeholder: 'For example, Finance › Close › 2026 › Accruals' },
    regs.length
      ? { id: 'regs', step: 4, type: 'multi', short: 'Also counts for', ask: 'Last one. Does this control count for anything other than SOX?', exclusive: [SOX_ONLY],
          options: [{ v: SOX_ONLY, l: 'No, just SOX' }, ...regs.map(r => ({ v: r.id, l: r.label, sub: r.name && r.name !== r.label ? r.name : undefined }))],
          ...(d.lists.linked_regulations.length ? { prefill: d.lists.linked_regulations, src: (before ? 'before' : 'rcm') as Src } : before ? { prefill: [SOX_ONLY], src: 'before' as Src } : {}) }
      : { id: 'regs', step: 4, type: 'text', optional: true, short: 'Also counts for', ask: 'Last one. Does this control count for anything other than SOX? Leave it blank if not.', placeholder: 'For example, local GAAP, Fraud, DORA',
          ...(c.regulations ? { prefill: c.regulations, src: 'rcm' as Src } : {}) }
  ]
  for (const q of qs) if (q.kind) q.items = d.inventories[q.kind] ?? []
  // A question the matrix card confirmed is not asked again.
  for (const q of qs) if (['freq', 'auto'].includes(q.id) || (q.id === 'threshold' && threshold)) { const show = q.show; q.show = a => !skipMatrix(a) && (show ? show(a) : true) }
  return qs
}

export const isVisible = (q: Q, a: Answers, qs: Q[]) => {
  if (a.own && a.own.v !== 'yes' && q.step > 0) return false
  void qs
  return q.show ? q.show(a) : true
}

/** Where the flow is: the next open question, the hand-over, or the review. */
export function nextOf (qs: Q[], a: Answers): { mode: 'chat' | 'handover' | 'review', cur: string | null } {
  if (a.own && a.own.v !== 'yes' && a.ownWho) return { mode: 'handover', cur: null }
  const q = qs.find(x => isVisible(x, a, qs) && !a[x.id])
  return q ? { mode: 'chat', cur: q.id } : { mode: 'review', cur: null }
}

/** The answer an option, a set of options or some text makes. */
export function answerFor (q: Q, a: Answers, v: any): Ans {
  if (q.type === 'text') return { v, l: v }
  if (q.type === 'pick') return { v, l: pickLabel(v, q.items ?? []) }
  if (Array.isArray(v)) return { v, l: v.map(x => label(q, a, x)).join(', ') }
  return { v, l: label(q, a, v) }
}
export function pickLabel (p: Pick, items: Item[]) {
  const names = [...p.ids.map(id => { const x = items.find(i => i.id === id); return x ? (x.name && x.name !== x.ref ? x.name : x.ref) : 'One from the inventory' }), ...p.fresh.map(f => `${f} (new)`)]
  return names.join(', ') || 'None'
}

/** Record an answer. Confirming the matrix card answers the questions it covers; "some have changed" opens them again. */
export function setAnswer (qs: Q[], a: Answers, id: string, ans: Ans): Answers {
  const next: Answers = { ...a, [id]: ans }
  if (id === 'matrix') {
    for (const k of ['freq', 'auto', 'threshold']) {
      const q = qs.find(x => x.id === k); if (!q || q.prefill == null || (k === 'threshold' && q.options && optionsOf(q, a).length !== 3)) continue
      if (ans.v === 'yes') next[k] = { ...answerFor(q, next, q.prefill), auto: true }
      else if (next[k]?.auto) delete next[k]
    }
  }
  return next
}

/** A starting set of answers: what is pre-filled, as if the owner accepted every suggestion. For previews and tests. */
export function acceptAll (qs: Q[]): Answers {
  let a: Answers = {}
  for (let i = 0; i < 60; i++) {
    const n = nextOf(qs, a); if (n.mode !== 'chat' || !n.cur) break
    const q = qs.find(x => x.id === n.cur)!
    const v = q.id === 'own' ? 'yes' : q.id === 'matrix' ? 'yes' : q.prefill ?? (q.type === 'text' ? (q.draft ?? '') : q.type === 'pick' ? { ids: [], fresh: [] } : q.type === 'multi' ? [optionsOf(q, a)[0].v] : optionsOf(q, a)[0].v)
    a = setAnswer(qs, a, q.id, q.type === 'text' && !v ? { v: '', l: 'Skipped for now', skipped: true } : answerFor(q, a, v))
  }
  return a
}

const val = (a: Answers, id: string) => a[id] && !a[id].skipped ? a[id].v : undefined
const pickOf = (a: Answers, id: string): Pick => (val(a, id) as Pick | undefined) ?? { ids: [], fresh: [] }
const person = (v: string | undefined) => !v || v === UNSURE ? [] : v === MULTI ? ['Multiple'] : [v]

export function thresholdOf (d: ConfirmData, a: Answers): { uses: boolean, note: string | null } {
  const t = val(a, 'threshold'); const now = d.control.threshold_note || (typeof d.control.suggestions?.threshold === 'string' ? d.control.suggestions.threshold : null)
  if (t === 'none') return { uses: false, note: null }
  if (t === 'changed') return { uses: true, note: (val(a, 'thresholdNew') as string | undefined)?.trim() || null }
  if (t === 'same') return { uses: true, note: now }
  return { uses: d.control.uses_threshold, note: d.control.threshold_note }
}
const dueOf = (a: Answers) => { const v = val(a, 'due'); return v === OTHER ? (val(a, 'dueOther') as string | undefined)?.trim() || null : v ?? null }
const evidenceOf = (a: Answers) => { const e = a.evidence; if (!e) return null; const p = (val(a, 'evidencePath') as string | undefined)?.trim(); return e.l + (p ? ` · ${p}` : '') }

/** What the owner changed in the fields the GRC holds: for the 2nd line to update there. */
export function matrixChanges (d: ConfirmData, a: Answers) {
  const c = d.control; const out: { label: string, from: string, to: string }[] = []
  const add = (label: string, from: string | null, to: string | null) => { if (to && lc(from) !== lc(to)) out.push({ label, from: from || 'Blank in the RCM', to }) }
  add('Frequency', freqLabel(c.frequency), freqLabel(val(a, 'freq')))
  add('Type', NATURE_NAME[c.nature] ?? c.nature, val(a, 'auto') ? NATURE_NAME[val(a, 'auto')] : null)
  add('Preventive or detective', c.control_kind ? c.control_kind[0].toUpperCase() + c.control_kind.slice(1) : null, val(a, 'kind') ? val(a, 'kind')[0].toUpperCase() + val(a, 'kind').slice(1) : null)
  const was = parseAssertions(c.assertions); const now = (val(a, 'assert') as string[] | undefined) ?? []
  if (now.length && [...was].sort().join() !== [...now].sort().join()) out.push({ label: 'Assertions', from: was.join(', ') || 'Blank in the RCM', to: ASSERTIONS.filter(x => now.includes(x)).join(', ') })
  const t = thresholdOf(d, a); const tWas = c.uses_threshold ? c.threshold_note || 'Yes' : 'None'
  if (a.threshold && (t.uses ? t.note || 'Yes' : 'None') !== tWas && !(val(a, 'threshold') === 'same')) out.push({ label: 'Threshold', from: tWas, to: t.uses ? t.note || 'Amount to confirm' : 'None, every item is looked at' })
  return out
}

/** "Worth a second look": answers that don't sit well together. Never a block; the owner decides. */
export function checks (d: ConfirmData, a: Answers) {
  const out: { title: string, text: string, q: string }[] = []
  const how = lc(val(a, 'howto') as string | undefined)
  if (val(a, 'ipe') === 'no' && /\b(report|extract|listing|query|download)/.test(how)) out.push({ title: 'Report or not?', text: 'You said you don’t use a system report, but your steps mention one.', q: 'ipe' })
  if (val(a, 'auto') === 'manual' && ['bot', 'both'].includes(val(a, 'tools'))) out.push({ title: 'Manual or IT-dependent?', text: 'You said a person does it, but a bot or script does part of the work.', q: 'auto' })
  if (val(a, 'auto') === 'automated' && val(a, 'tools') === 'none' && !pickOf(a, 'systems').ids.length && !pickOf(a, 'systems').fresh.length) out.push({ title: 'Which system?', text: 'An automated control runs in a system, but none is named.', q: 'systems' })
  const t = thresholdOf(d, a)
  if (val(a, 'threshold') === 'changed' && how && t.note && !how.includes(lc(t.note).replace(/^over\s+/, '').slice(0, 6))) out.push({ title: 'Threshold missing from the steps', text: `The cut-off is now ${t.note}, but your steps don’t mention it.`, q: 'howto' })
  if (val(a, 'kind') === 'preventive' && ['monthly', 'quarterly', 'annual', 'semi_annual'].includes(val(a, 'freq') ?? d.control.frequency ?? '')) out.push({ title: 'Before or after?', text: 'A periodic review usually finds errors after they are booked. Check it really stops them first.', q: 'kind' })
  if (val(a, 'reviewer') === UNSURE) out.push({ title: 'No reviewer named', text: 'Auditors expect someone to sign off. The 2nd line will follow up.', q: 'reviewer' })
  return out
}

/** Our guesses the owner accepted as they were: shown to the 2nd line, so nothing is rubber-stamped unseen. */
export function acceptedGuesses (qs: Q[], a: Answers) {
  return qs.filter(q => q.src === 'guess' && a[q.id] && !a[q.id].skipped && JSON.stringify(a[q.id].v) === JSON.stringify(q.prefill)).map(q => q.short)
}

/** The confirmation, in the shape the control's confirm endpoint takes. */
export function toPayload (d: ConfirmData, qs: Q[], a: Answers) {
  const c = d.control
  const automated = (val(a, 'auto') ?? c.nature) === 'automated'
  const how = new Map(d.dependencies.map(x => [x.kind + x.target_id, x.how_used]))
  const link = (kind: string, ids: string[]) => ids.map(target_id => ({ kind, target_id, how_used: how.get(kind + target_id) ?? null }))
  const tools = val(a, 'tools') ?? 'none'
  const reports = val(a, 'ipe') === 'yes'; const iface = val(a, 'interface') === 'yes'; const svc = val(a, 'svcorg') === 'yes'
  const systems = pickOf(a, 'systems'); const rep = pickOf(a, 'reports'); const ifs = pickOf(a, 'interfaces'); const so = pickOf(a, 'svcNames')
  const t = thresholdOf(d, a)
  const team = val(a, 'team'); const regs = val(a, 'regs')
  const howto = (val(a, 'howto') as string | undefined)?.trim() || null
  const regList = d.lists.regulations.length > 0
  return {
    due_by: dueOf(a), uses_threshold: t.uses, threshold_note: t.uses ? t.note : null,
    interface_control: iface, uses_reports: reports, uses_ai: tools === 'ai' || tools === 'both', uses_bot: tools === 'bot' || tools === 'both',
    uses_it: systems.ids.length + systems.fresh.length > 0, uses_service_org: svc, automated,
    data_sensitivity: val(a, 'sens') ?? null,
    team: team === OTHER ? (val(a, 'teamOther') as string | undefined)?.trim() || null : team === UNSURE ? null : team ?? null,
    business_unit: c.business_unit,
    ...(regList ? { regulation_ids: Array.isArray(regs) ? regs.filter((x: string) => x !== SOX_ONLY) : d.lists.linked_regulations } : { regulations: (regs as string | undefined)?.trim() || null }),
    preparers: automated ? [] : person(val(a, 'preparer')), reviewers: automated ? [] : person(val(a, 'reviewer')),
    links: [...link('system', systems.ids), ...link('report', reports ? rep.ids : []), ...link('interface', iface ? ifs.ids : []),
      ...link('bot', tools === 'bot' || tools === 'both' ? linked(d, 'bot') : []), ...link('ai_use', tools === 'ai' || tools === 'both' ? linked(d, 'ai_use') : []),
      ...link('service_org', svc ? so.ids : []), ...link('automated_control', automated ? linked(d, 'automated_control') : [])],
    new_systems: systems.fresh, new_reports: reports ? rep.fresh : [], new_interfaces: iface ? ifs.fresh : [], new_bots: [], new_ai: [], new_service_orgs: svc ? so.fresh : [],
    how_new: {},
    owner_notes: { matrix_changes: matrixChanges(d, a), howto, evidence: evidenceOf(a), accepted_guesses: acceptedGuesses(qs, a), checks: checks(d, a).map(x => `${x.title} ${x.text}`) }
  }
}

/** What stops the confirmation being saved, with the question to go back to. */
export function blockers (d: ConfirmData, a: Answers) {
  const out: { text: string, q: string }[] = []
  const p = toPayload(d, [], a)
  const relies = p.uses_reports || p.uses_bot || p.interface_control || p.automated
  if (relies && !p.links.some(l => l.kind === 'system') && !p.new_systems.length) out.push({ text: 'Name the IT system: a control that relies on a report, interface, bot or automation needs one.', q: 'systems' })
  if (p.uses_threshold && !p.threshold_note) out.push({ text: 'Say what the threshold is.', q: 'thresholdNew' })
  if (!p.data_sensitivity) out.push({ text: 'Say how sensitive the information is.', q: 'sens' })
  const clash = p.preparers.find(x => x !== 'Multiple' && p.reviewers.some(y => lc(y) === lc(x)))
  if (clash) out.push({ text: `${clash} can’t be both preparer and reviewer.`, q: 'reviewer' })
  return out
}

export type Row = { label: string, value: string, before?: string, kind: 'confirmed' | 'changed' | 'added' | 'rcm' | 'blank' | 'todo', q?: string }
/** The review: what the matrix holds and what the owner added, each line with where it stands. */
export function review (d: ConfirmData, qs: Q[], a: Answers, items: Record<string, Item[]>) {
  const c = d.control; const t = thresholdOf(d, a)
  const fixed = (label: string, value: string | null | undefined): Row => ({ label, value: value || 'Not in the RCM', kind: 'rcm' })
  const row = (label: string, q: string, value: string | null | undefined, rcm?: string | null): Row => {
    const ans = a[q] ?? (q === 'threshold' && a.thresholdNew ? a.thresholdNew : undefined)
    const visible = qs.find(x => x.id === q)
    if (!ans) return { label, q: visible ? q : undefined, value: rcm || 'Not answered yet', kind: rcm ? 'rcm' : 'todo' }
    if (ans.skipped || !value) return { label, q, value: 'Left blank', kind: 'blank' }
    if (rcm == null) return { label, q, value, kind: 'added' }
    return lc(rcm) === lc(value) ? { label, q, value, kind: 'confirmed' } : { label, q, value, before: rcm || 'Blank', kind: 'changed' }
  }
  const asserts = (v: string[]) => ASSERTIONS.filter(x => v.includes(x)).join(', ')
  const rcmAssert = parseAssertions(c.assertions)
  const pickText = (id: string, kind: string) => a[id] ? pickLabel(pickOf(a, id), items[kind] ?? []) : null
  const tools = val(a, 'tools'); const kind = val(a, 'kind')
  // A person by name; "Me" and the like only in the conversation.
  const who = (x: Ans | undefined) => !x || x.skipped ? null : x.v === MULTI ? 'Multiple' : x.v === UNSURE ? 'Not sure' : String(x.v)
  const fromRcm = [
    { title: 'General information', rows: [fixed('Control ID', c.control_ref),
      row('Type', 'auto', val(a, 'auto') ? NATURE_NAME[val(a, 'auto')] : null, NATURE_NAME[c.nature] ?? c.nature),
      row('Preventive or detective', 'kind', kind ? (kind === 'preventive' ? 'Preventive: stops errors before booking' : 'Detective: finds errors after booking') : null,
        c.control_kind ? (c.control_kind === 'preventive' ? 'Preventive: stops errors before booking' : 'Detective: finds errors after booking') : null),
      row('Assertions', 'assert', val(a, 'assert') ? asserts(val(a, 'assert')) : null, rcmAssert.length ? asserts(rcmAssert) : null),
      fixed('Control objective', c.objective), fixed('Risk', [c.risk_ref, c.risk_description].filter(Boolean).join(': '))] },
    { title: 'Scope', rows: [fixed('Key for SOX', c.key_control ? 'Key' : 'Not key'), fixed('Process', d.process), fixed('Financial statement lines', d.scope.fslis.join(', ')), fixed('Entities', d.scope.entities.join(', ')),
      row('Also counts for', 'regs', a.regs ? (Array.isArray(val(a, 'regs')) ? (val(a, 'regs').includes(SOX_ONLY) ? 'SOX only' : a.regs.l) : a.regs.l) : null)] },
    { title: 'Timing', rows: [row('Frequency', 'freq', freqLabel(val(a, 'freq')), freqLabel(c.frequency)), row('Due by', 'due', dueOf(a), c.due_by)] }
  ]
  const byYou = [
    { title: 'Who does it', rows: [
      { label: 'Owner', value: c.owner ?? 'Not named', kind: a.own?.v === 'yes' ? 'confirmed' : 'rcm' } as Row,
      row('Team or department', 'team', val(a, 'team') === OTHER ? (val(a, 'teamOther') ?? null) : val(a, 'team') === UNSURE ? 'Not sure' : val(a, 'team'), c.team ?? c.owner_function),
      ...((val(a, 'auto') ?? c.nature) === 'automated' ? [] : [row('Preparer', 'preparer', who(a.preparer), d.preparers.join(', ') || null), row('Reviewer', 'reviewer', who(a.reviewer), d.reviewers.join(', ') || null)])] },
    { title: 'Key information', rows: [
      row('Threshold', 'threshold', a.threshold ? (t.uses ? t.note || 'Amount to confirm' : 'None, every item is looked at') : null, c.uses_threshold ? c.threshold_note : (c.confirmed_at ? 'None, every item is looked at' : null)),
      row('Reports used (IPE)', 'ipe', a.ipe ? (val(a, 'ipe') === 'yes' ? 'Yes · ' + (pickText('reports', 'report') ?? 'report to name') : 'No') : null),
      row('Interface control', 'interface', a.interface?.l), row('Bot or AI', 'tools', tools ? { none: 'No', bot: 'Yes · a bot or script', ai: 'Yes · an AI tool', both: 'Yes · a bot and an AI tool' }[tools as string] : null),
      row('Service organisation', 'svcorg', a.svcorg ? (val(a, 'svcorg') === 'yes' ? 'Yes' + (a.svcNames ? ' · ' + pickText('svcNames', 'service_org') : '') : 'No') : null),
      row('Data sensitivity', 'sens', a.sens?.l)] },
    { title: 'Workflow and evidence', rows: [
      row('How to do the control', 'howto', (val(a, 'howto') as string | undefined)?.trim() || null),
      row('Where evidence is kept', 'evidence', evidenceOf(a)), row('IT systems', 'systems', pickText('systems', 'system'))] }
  ]
  const count = { confirmed: 0, changed: 0, added: 0, blank: 0 }
  for (const s of [...fromRcm, ...byYou]) for (const r of s.rows) if (r.kind in count) count[r.kind as keyof typeof count]++
  return { fromRcm, byYou, count }
}

/** The stages for the rail: per step, how many questions are left. */
export function progress (qs: Q[], a: Answers) {
  const vis = qs.filter(q => isVisible(q, a, qs))
  const answered = vis.filter(q => a[q.id]).length
  return { answered, total: vis.length, steps: STEPS.slice(0, 5).map((name, i) => { const s = vis.filter(q => q.step === i); return { name, total: s.length, left: s.filter(q => !a[q.id]).length } }) }
}
