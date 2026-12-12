// A control workflow page: what the control is and the risk it answers, what
// to have before starting (access, guides, what good looks like, templates),
// the steps with who does each and how long it takes, what to do when
// something is wrong, and the evidence to keep. Starts from the RCM; marked as
// an illustrative example until someone makes it this control's own.
import { z } from 'zod'

// Each step gets one of these, so steps can be compared across controls.
export const TASK_CATEGORIES = ['Report extraction', 'Data request', 'Completeness and accuracy check', 'Parameter check', 'Data preparation', 'Recalculation', 'Reconciliation', 'Matching',
  'Threshold or variance analysis', 'Transaction review', 'Access or configuration check', 'Exception investigation', 'Management judgement', 'Escalation', 'Evidence retention', 'Documentation',
  'Preparer sign-off', 'Independent review and approval'] as const

// How a control is documented depends on its type. An automated control is not a
// workflow: it is how it works. A manual IT-dependent control is on the system, a
// mix of system and desktop, or fully on the desktop.
export const APPROACHES = {
  automated: { label: 'Automated', blurb: 'Not a workflow: how the automation works, what goes in, and what happens to exceptions.' },
  on_system: { label: 'Fully on the system', blurb: 'A task list: each step is done in the system, with the evidence each one needs.' },
  hybrid: { label: 'System and desktop', blurb: 'Tasks for the part in the system, and annotated evidence for the part on the desktop.' },
  desktop: { label: 'Fully on the desktop', blurb: 'Start from a template, then attach annotated examples.' }
} as const
export type Approach = keyof typeof APPROACHES
export const approachFor = (nature: string | null | undefined): Approach => nature === 'automated' ? 'automated' : nature === 'it_dependent' ? 'hybrid' : 'desktop'

// Who is best placed to perform a control: one list, so controls can be compared and staffed.
export const SKILLSETS = ['General ledger accountant', 'Accounts payable specialist', 'Accounts receivable and credit control', 'Payroll specialist', 'Treasury and cash specialist',
  'Tax specialist', 'Financial reporting and consolidation', 'Fixed asset accountant', 'Inventory and cost accountant', 'Procurement specialist',
  'ERP and reporting analyst', 'IT access and change administrator', 'Finance manager (review and judgement)'] as const

// What the control is about decides the skillset: its process, sub-process and name, in that order of weight.
const SKILL_RULES: [RegExp, typeof SKILLSETS[number]][] = [
  [/payroll|salar|wage/i, 'Payroll specialist'],
  [/payable|procure|p2p|purchas|supplier|vendor|invoice approv/i, 'Accounts payable specialist'],
  [/receivable|order.to.cash|o2c|billing|credit control|customer|revenue|sales/i, 'Accounts receivable and credit control'],
  [/treasury|cash|bank|payment run|liquidity/i, 'Treasury and cash specialist'],
  [/\btax|vat\b|gst/i, 'Tax specialist'],
  [/fixed asset|depreciat|capex|capital/i, 'Fixed asset accountant'],
  [/inventor|stock|cost of (goods|sales)|costing/i, 'Inventory and cost accountant'],
  [/access|user (admin|review)|change management|itgc|password|privileged/i, 'IT access and change administrator'],
  [/impairment|provision|estimate|judgement|valuation/i, 'Finance manager (review and judgement)'],
  [/consolidat|financial reporting|close|journal|record.to.report|r2r|disclosure/i, 'Financial reporting and consolidation']
]
/** The skillset Perfirma suggests for a control, and why. A person confirms it. */
export function suggestSkillset (c: { process?: string | null, sub_process?: string | null, name?: string | null, description?: string | null, nature?: string | null }, steps: { category: string }[] = []) {
  for (const [field, label] of [[c.process, 'process'], [c.sub_process, 'sub-process'], [c.name, 'control'], [c.description, 'description']] as const) {
    const hit = field && SKILL_RULES.find(([re]) => re.test(field))
    if (hit) return { skill: hit[1], why: `From the ${label}: ${field!.length > 60 ? field!.slice(0, 57) + '…' : field}` }
  }
  if (c.nature === 'automated' || steps.filter(s => /Report extraction|Completeness and accuracy/.test(s.category)).length >= 2) return { skill: 'ERP and reporting analyst' as const, why: 'The control relies on system reports' }
  return { skill: 'General ledger accountant' as const, why: 'No process-specific skill stands out' }
}

/** The skillset Perfirma suggests to review a control: someone senior to the preparer, with the judgement the control needs. */
export function suggestReviewerSkillset (c: { process?: string | null, name?: string | null, description?: string | null, nature?: string | null }) {
  const t = [c.process, c.name, c.description].filter(Boolean).join(' ')
  if (/access|user (admin|review)|change management|itgc|privileged/i.test(t)) return { skill: 'IT access and change administrator' as const, why: 'An IT control is reviewed by someone who knows the system' }
  if (/tax|vat/i.test(t)) return { skill: 'Tax specialist' as const, why: 'A tax control needs a tax reviewer' }
  return { skill: 'Finance manager (review and judgement)' as const, why: 'The review needs judgement and independence from the preparer' }
}

// Why a control exists, for the usual types of control, in plain words. Perfirma's own library:
// suggested from the control's name and description, and a person makes it this control's own.
// plain: the four boxes of How it works, in plain terms, where the type has a usual shape.
type PlainBox = { title: string, sub: string, tag: string, via: string }
type Why = { objective: string, control: string, risk: string, relied_on_by: { name: string, why: string }[], plain?: { flow: PlainBox[], adjust: string, check: string } }
export const STANDARD_CONTROLS: { type: string, match: RegExp, why: Why }[] = [
  { type: 'Sub-ledger to GL reconciliation', match: /(sub.?ledger|receivable|payable|\bar\b|\bap\b|fixed asset|inventor).*(reconcil|agree)|reconcil.*(sub.?ledger|\bgl\b|general ledger)/i, why: {
    objective: 'Each period, make sure the sub-ledger and the general ledger agree, and that every difference is explained, supported and put right.',
    control: 'The preparer compares the sub-ledger total with the GL balance, explains each difference and corrects errors; someone else reviews and approves it.',
    risk: 'Postings are missing, duplicated or made to the wrong account, so the GL does not match the detail behind it and the balance reported is wrong.',
    relied_on_by: [{ name: 'Balance sheet reviews', why: 'They start from a GL balance that may be wrong.' }, { name: 'Provisions and estimates', why: 'They are calculated on balances that may be incomplete.' }],
    plain: { flow: [{ title: 'Transactions happen', sub: 'Invoices, payments and credit notes', tag: '', via: '' }, { title: 'The detailed list', sub: 'Keeps track of each customer, supplier or asset', tag: 'Sub-ledger', via: 'recorded' },
      { title: 'Main accounts', sub: 'Holds the company’s overall totals', tag: 'General ledger', via: 'sent automatically' }, { title: 'Financial statements', sub: 'What investors and auditors see', tag: '', via: 'reported' }],
      adjust: 'Manual adjustments can also go straight in here', check: 'each period, check that the detailed list and the main accounts agree. If they don’t, find out why and fix it.' } } },
  { type: 'Bank reconciliation', match: /bank.*reconcil|reconcil.*bank|cash.*reconcil/i, why: {
    objective: 'Make sure the cash in the accounts is the cash in the bank, with every difference explained.',
    control: 'The preparer agrees the bank statement to the cash book, explains each reconciling item and clears old ones; someone else reviews it.',
    risk: 'Cash is misstated, or a payment or receipt that should not have happened goes unnoticed.',
    relied_on_by: [{ name: 'Cash flow statement', why: 'It is built from the cash balances.' }, { name: 'Debtor and creditor balances', why: 'Unmatched receipts and payments sit in them.' }],
    plain: { flow: [{ title: 'Money moves', sub: 'Receipts and payments', tag: '', via: '' }, { title: 'The bank’s record', sub: 'What the bank says happened', tag: 'Bank statement', via: 'recorded by the bank' },
      { title: 'Our record', sub: 'What the company recorded', tag: 'Cash book', via: 'recorded by us' }, { title: 'Financial statements', sub: 'What investors and auditors see', tag: '', via: 'reported' }],
      adjust: '', check: 'each period, check that the bank’s record and ours agree. If they don’t, find out why and fix it.' } } },
  { type: 'Accruals review', match: /accru|grni|goods received not invoiced/i, why: {
    objective: 'Make sure every cost the company has incurred by the period end is in the accounts, even if the invoice has not arrived.',
    control: 'The preparer lists accruals over the threshold, checks each against its support and adjusts what is wrong; someone else reviews the listing.',
    risk: 'Costs and liabilities are left out or overstated, so profit is wrong.',
    relied_on_by: [{ name: 'Budget and forecast reviews', why: 'They compare against costs that may be incomplete.' }] } },
  { type: 'Manual journal review', match: /journal/i, why: {
    objective: 'Make sure every manual journal is genuine, supported and approved by someone other than the person who posted it.',
    control: 'Journals over the threshold are checked against their support and approved before or soon after posting.',
    risk: 'An error or an unauthorised entry changes the accounts without anyone noticing.',
    relied_on_by: [{ name: 'Every balance the journals touch', why: 'A wrong journal moves them.' }] } },
  { type: 'Provision or estimate review', match: /provision|impairment|bad debt|estimate|allowance/i, why: {
    objective: 'Make sure the estimate is reasonable, calculated on complete data and approved.',
    control: 'The preparer recalculates the estimate from the agreed method and data; a manager challenges the judgements and approves it.',
    risk: 'The estimate is too high or too low because the data, the method or the judgement is wrong.',
    relied_on_by: [{ name: 'Disclosures', why: 'They describe the judgements made.' }] } },
  { type: 'User access review', match: /access|user (review|admin)|privileged|segregation/i, why: {
    objective: 'Make sure only the right people can do things in the system, and nobody can both make and approve a change.',
    control: 'Each user’s access is checked against their role, and anything not needed is removed.',
    risk: 'Someone can post, change or approve something they should not.',
    relied_on_by: [{ name: 'Controls that rely on system approvals', why: 'They assume only approved people can approve.' }, { name: 'Reports used in controls', why: 'Their data could have been changed.' }] } },
  { type: 'Revenue cut-off', match: /cut.?off|revenue recogni/i, why: {
    objective: 'Make sure sales are recorded in the period they happened.',
    control: 'Sales either side of the period end are checked against delivery evidence.',
    risk: 'Revenue is recorded too early or too late.',
    relied_on_by: [{ name: 'Receivables and inventory', why: 'They move with the sales recorded.' }] } },
  { type: 'Payment approval', match: /payment (run|approv)|supplier payment|bank transfer/i, why: {
    objective: 'Make sure only genuine, approved invoices are paid, to the right bank account.',
    control: 'The payment run is checked against approved invoices and supplier bank details before release.',
    risk: 'Money is paid to the wrong person or for something not received.',
    relied_on_by: [{ name: 'Creditor balances', why: 'They fall by what is paid.' }] } }
]
/** The type of control and Perfirma's plain-words "why it exists", when the control matches a standard type. */
export function suggestWhy (c: { name?: string | null, description?: string | null, sub_process?: string | null }) {
  const text = [c.name, c.sub_process, c.description].filter(Boolean).join(' · ')
  const hit = STANDARD_CONTROLS.find(x => x.match.test(c.name ?? '')) ?? STANDARD_CONTROLS.find(x => x.match.test(text))
  return hit ? { type: hit.type, ...hit.why } : null
}

// Access someone needs before starting: which system or folder, what level, and for whom.
export const ACCESS_LEVELS = { view: 'View', run_reports: 'Run reports', edit: 'Edit', approve: 'Approve', admin: 'Administer' } as const
export const ACCESS_WHO = { both: 'Preparer and reviewer', preparer: 'Preparer', reviewer: 'Reviewer' } as const
export type AccessNeed = { system: string, level: keyof typeof ACCESS_LEVELS, who: keyof typeof ACCESS_WHO }
export const accessLine = (n: AccessNeed) => `${n.system}: ${ACCESS_LEVELS[n.level].toLowerCase()}${n.who === 'both' ? '' : ` (${ACCESS_WHO[n.who].toLowerCase()})`}`
/** A line written before access was structured, read as well as it can be. */
export function accessFromLine (line: string): AccessNeed {
  const [head, ...rest] = line.split(':'); const tail = rest.join(':')
  const system = (rest.length ? head : line).trim().slice(0, 100)
  const t = (tail || line).toLowerCase()
  const level: AccessNeed['level'] = /admin/.test(t) ? 'admin' : /approv/.test(t) ? 'approve' : /edit|write|post/.test(t) ? 'edit' : /run|report|extract/.test(t) ? 'run_reports' : 'view'
  const who: AccessNeed['who'] = /preparer/.test(t) && !/reviewer/.test(t) ? 'preparer' : /reviewer/.test(t) && !/preparer/.test(t) ? 'reviewer' : 'both'
  return { system, level, who }
}

const text = (max = 2000) => z.string().trim().max(max)
/** The dependencies a workflow checks one by one; reports have their own question. */
export const CHECKED_KINDS = ['ai_use', 'interface', 'bot'] as const
const link = z.object({ label: text(200).min(1), url: z.string().trim().max(2000).regex(/^https?:\/\//i, 'Links start with https://').nullable().default(null) })

export const ContentSchema = z.object({
  example: z.boolean().default(true),
  approach: z.enum(['automated', 'on_system', 'hybrid', 'desktop']).nullable().default(null),
  // The AI uses, interfaces and BOTs the control relies on, checked in the workflow: which step uses each,
  // how, its key fields, and for AI the version relied on and how it was validated. When the workflow is
  // approved, this stands as the owner's confirmation of how each is used (migration 0027).
  checked: z.array(z.object({ kind: z.enum(CHECKED_KINDS), target_id: z.string().uuid(), step: z.number().int().min(0).max(100).nullable().default(null),
    how_used: text(2000).default(''), fields: z.array(text(60).min(1)).max(30).default([]), check: text(1000).default(''), version: text(200).default(''), validation: text(2000).default('') })).max(30).default([]),
  // For an automated control, in place of steps.
  automated: z.object({ how_it_works: text(4000).default(''), inputs: text(2000).default(''), automation_type: text(200).default(''), outputs: text(2000).default(''), exceptions: text(2000).default('') })
    .default({ how_it_works: '', inputs: '', automation_type: '', outputs: '', exceptions: '' }),
  // Why it exists, in plain words: what it makes sure of, what it does, what could go wrong,
  // and what else relies on it (other controls, estimates, reports) and so is at risk if it fails.
  objective: text(500).default(''),
  control: text(1000).default(''),
  risk: text(1000).default(''),
  relied_on_by: z.array(z.object({ name: text(120).min(1), why: text(300).default('') })).max(10).default([]),
  // How it works, in plain terms: four boxes from where the transactions start to the financial statements,
  // the second and third being what the control compares; a note above the third (what can go straight
  // into it); and what the control does, in a sentence. Empty: the picture is drawn from the control's records.
  plain: z.object({
    flow: z.array(z.object({ title: text(60).min(1), sub: text(160).default(''), tag: text(60).default(''), via: text(40).default('') })).max(4).default([]),
    adjust: text(160).default(''), check: text(400).default('')
  }).default({ flow: [], adjust: '', check: '' }),
  frequency_note: text(100).default(''),
  // When in the period it happens: the day it can start and what makes it possible, the day the preparer
  // submits and the day the reviewer approves ("Working day 2", "Ledgers closed"…). Empty: the frequency.
  timing: z.object({ start: text(40).default(''), start_what: text(60).default(''), start_note: text(80).default(''), submit: text(40).default(''), approve: text(40).default('') })
    .default({ start: '', start_what: '', start_note: '', submit: '', approve: '' }),
  system: text(100).default(''),
  skillset: text(300).default(''),
  // Who is best placed to review it: often the more important of the two.
  reviewer_skillset: text(300).default(''),
  // items: the lines people read; needs: the same, structured, so access can be counted and requested.
  access: z.object({ items: z.array(text(300)).max(20).default([]), request: link.nullable().default(null),
    needs: z.array(z.object({ system: text(100).min(1), level: z.enum(['view', 'run_reports', 'edit', 'approve', 'admin']), who: z.enum(['both', 'preparer', 'reviewer']) })).max(20).default([]) })
    .default({ items: [], request: null, needs: [] }),
  guides: z.array(link).max(20).default([]),
  good: z.object({ items: z.array(text(300)).max(20).default([]), examples: z.array(link).max(20).default([]) }).default({ items: [], examples: [] }),
  templates: z.array(link).max(20).default([]),
  // The company's own policies the control follows, on its intranet.
  policies: z.array(link).max(20).default([]),
  // Where the control sits in the process: what happens just before it, and what follows or relies on it.
  before: text(300).default(''),
  after: text(300).default(''),
  steps: z.array(z.object({
    title: text(120).min(1), role: z.enum(['preparer', 'reviewer']), minutes: z.number().int().min(0).max(1440),
    // Where the step happens, and what to mark up on the evidence for one on the desktop.
    where: z.enum(['system', 'desktop']).nullable().default(null),
    annotation: text(1000).default(''),
    evidence_needed: text(400).default(''),
    summary: text(400).default(''), details: text(4000).default(''),
    // What kind of step it is, shown beside the role: "Report extraction", "Transaction review"…
    kind: text(60).default(''),
    category: text(60).default(''),
    // The report in the inventory this step runs, when there is one.
    report_id: z.string().uuid().nullable().default(null),
    // For the second line: how to judge automating this step. Not shown to whoever performs it.
    criteria: z.object({ rules: z.number().int().min(1).max(3).nullable().default(null), data: z.number().int().min(1).max(3).nullable().default(null),
      source: z.number().int().min(1).max(3).nullable().default(null), stable: z.number().int().min(1).max(3).nullable().default(null),
      judgement: z.enum(['low', 'high']).nullable().default(null) }).default({ rules: null, data: null, source: null, stable: null, judgement: null }),
    todo: z.array(text(400)).max(20).default([]),
    // When a check in this step fails: an exception, and what to do about it.
    if_fails: z.array(text(400)).max(20).default([]),
    estimate_note: text(80).default(''),
    actual_minutes: z.number().int().min(0).max(1440).nullable().default(null),
    // The report the step runs, when it runs one (IPE).
    report: z.object({
      technical_name: text(120).default(''), source: text(200).default(''), date_field: text(80).default(''), date_range: text(120).default(''),
      fields: z.array(text(60)).max(30).default([]), entities: z.array(text(30)).max(50).default([]), save_as: text(160).default(''),
      // The parameters it is run with, and how it is extracted (PDF, whether the total and row count show).
      parameters: text(400).default(''), extract: text(200).default('')
    }).nullable().default(null),
    example: z.object({ caption: text(160).default(''), link: link.nullable().default(null) }).default({ caption: '', link: null }),
    why: text(400).default(''),
    mistake: text(400).default('')
  })).max(20).default([]),
  problem: z.object({ summary: text(500).default(''), what_to_do: z.array(text(400)).max(20).default([]) }).default({ summary: '', what_to_do: [] }),
  evidence: z.array(z.object({ title: text(120).min(1), note: text(200).default('') })).max(20).default([]),
  evidence_folder: z.string().trim().max(2000).regex(/^https?:\/\//i, 'Links start with https://').nullable().default(null)
})
export type Content = z.infer<typeof ContentSchema>

type ControlLike = { name: string, description: string | null, risk_description: string | null, frequency: string | null, nature?: string | null, evidence_retained?: string | null }

const FREQ: Record<string, string> = { continuous: 'Continuous', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly',
  semi_annual: 'Twice a year', annual: 'Yearly', event_driven: 'When it happens' }
const PER: Record<string, string> = { daily: 'a day', weekly: 'a week', monthly: 'a month', quarterly: 'a quarter', semi_annual: 'each half-year', annual: 'a year', event_driven: 'each time', continuous: 'each run' }

// Fully on the desktop: templates to start from.
export const DESKTOP_TEMPLATES = {
  reconciliation: { label: 'Reconciliation', steps: [['Get both balances', 'Data request'], ['Agree the two sides', 'Reconciliation'], ['Explain each reconciling item', 'Exception investigation'], ['Save and sign', 'Preparer sign-off']] },
  report_review: { label: 'Review of a report', steps: [['Get the report and check it is complete', 'Completeness and accuracy check'], ['Review each item', 'Transaction review'], ['Follow up what stands out', 'Exception investigation'], ['Save and sign', 'Preparer sign-off']] },
  calculation: { label: 'Spreadsheet calculation', steps: [['Gather the inputs', 'Data preparation'], ['Recalculate', 'Recalculation'], ['Compare with the threshold', 'Threshold or variance analysis'], ['Save and sign', 'Preparer sign-off']] }
} as const
export type DesktopTemplate = keyof typeof DESKTOP_TEMPLATES
const stepDefaults = ContentSchema.shape.steps.unwrap().element
/** A step with every field filled in, from the few that are given. */
export const newStep = (s: Partial<Content['steps'][number]> & { title: string }): Content['steps'][number] => stepDefaults.parse({ role: 'preparer', minutes: 5, ...s })
/** The steps of a template, with an independent review at the end. */
export function templateSteps (key: DesktopTemplate): Content['steps'] {
  return [...DESKTOP_TEMPLATES[key].steps.map(([title, category]) => stepDefaults.parse({ title, category, role: 'preparer', minutes: 10, where: 'desktop', annotation: 'Mark on the evidence what was checked, by whom and when.', evidence_needed: 'Annotated file' })),
    stepDefaults.parse({ title: 'Review and sign off', category: 'Independent review and approval', role: 'reviewer', minutes: 10, where: 'desktop', evidence_needed: 'Signed sign-off' })]
}

// Headings a narrative or SOP is organised under. A procedure heading starts the part that holds the steps.
const PROCEDURE_HEAD = /^(control )?(procedures?|steps( to perform( the control)?)?|activities|how (to perform|it is performed|the control (is performed|operates|works))( it)?|performing the control)$/i
const SECTION_HEAD = /^(control (summary|description|objectives?|owners?|details|attributes|information)|objectives?( and risks?)?|risks?( and objectives?)?( (addressed|covered|mitigated))?|related (risks|controls)|(process )?(background|overview|description)|purpose|scope|introduction|summary|definitions|glossary|roles( and responsibilities)?|responsibilities|frequency( and timing)?|timing|evidence( retained| to keep)?|systems?( used)?|reports? used|(key )?reports|dependencies|references|appendix.*|document (control|history)|version (control|history)|approvals?|reliance on other controls|thresholds?)$/i
/**
 * Steps from a narrative or SOP that has been pasted in: its numbered or bulleted lines, or failing
 * those its sentences, as draft steps. Not interpreted by anything: a person makes them right.
 */
export function stepsFromText (body: string): Content['steps'] {
  const all = body.split(/\r?\n/).map(x => x.trim()).filter(Boolean)
  // A narrative's headings ("Control summary", "Objective and risk"…) are not steps, nor is what sits
  // under them. When the text has a procedure section, only that section is read.
  const bare = (x: string) => x.replace(/^(\d+(\.\d+)*[.)]?|[-*•])\s*/, '').replace(/[:.]$/, '').trim()
  const isHead = (x: string) => SECTION_HEAD.test(bare(x)) || PROCEDURE_HEAD.test(bare(x))
  const start = all.findIndex(x => PROCEDURE_HEAD.test(bare(x)))
  let lines = all
  if (start >= 0) { const end = all.findIndex((x, i) => i > start && isHead(x) && !PROCEDURE_HEAD.test(bare(x))); lines = all.slice(start + 1, end < 0 ? undefined : end) }
  lines = lines.filter(x => !isHead(x))
  const listed = lines.filter(x => /^(\d+[.)]|[-*•]|step\s+\d+\s*[:.-]?)\s*/i.test(x)).map(x => x.replace(/^(\d+[.)]|[-*•]|step\s+\d+\s*[:.-]?)\s*/i, '').trim()).filter(Boolean)
  const parts = listed.length ? listed : lines.join(' ').split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(x => x.length > 3)
  return parts.slice(0, 20).map(t => {
    const title = t.replace(/[.!?]$/, '')
    return stepDefaults.parse({ title: title.length > 120 ? title.slice(0, 117).trimEnd() + '…' : title, summary: t.slice(0, 400), role: /\b(review(s|ed|er)?|approve[sd]?|signs? off|sign-off)\b/i.test(t) ? 'reviewer' : 'preparer', minutes: 5 })
  })
}

/** Steps drafted with AI, in the workflow's own shape. What the text left open becomes a note on the step. */
export function stepsFromAi (draft: { title: string, role: 'preparer' | 'reviewer', minutes: number, summary: string, todo: string[], if_fails: string[], category: string, where: string, evidence_needed: string, unclear: string }[]): Content['steps'] {
  const cut = (v: string, n: number) => v.length > n ? v.slice(0, n - 1).trimEnd() + '…' : v
  return draft.slice(0, 20).filter(s => s.title.trim()).map(s => stepDefaults.parse({
    title: cut(s.title.trim(), 120), role: s.role, minutes: Math.min(Math.max(Math.round(s.minutes) || 5, 0), 1440), summary: cut(s.summary.trim(), 400),
    todo: s.todo.map(x => cut(x.trim(), 400)).filter(Boolean).slice(0, 20), if_fails: s.if_fails.map(x => cut(x.trim(), 400)).filter(Boolean).slice(0, 20),
    category: (TASK_CATEGORIES as readonly string[]).includes(s.category) ? s.category : '', where: s.where === 'system' || s.where === 'desktop' ? s.where : null,
    evidence_needed: cut(s.evidence_needed.trim(), 400), details: s.unclear.trim() ? cut(`Open question: ${s.unclear.trim()}`, 4000) : '' }))
}

/** A first draft from the RCM and the IT dependencies. The steps depend on the type of control; make them the control's own. */
export function draftFromRcm (c: ControlLike, systemName: string | null, deps: { reports?: { id: string, ref: string, name: string }[] } = {}): Content {
  const sys = systemName ?? 'the system'
  const approach = approachFor(c.nature)
  const firstReport = deps.reports?.[0]
  // Why it exists: Perfirma's plain words for the type of control, when it is a standard one. The RCM's risk is kept.
  const why = suggestWhy(c)
  const draft = ContentSchema.parse({
    example: true,
    approach,
    objective: why?.objective ?? '',
    control: why?.control ?? c.description ?? c.name,
    risk: c.risk_description || why?.risk || '',
    relied_on_by: why?.relied_on_by ?? [],
    frequency_note: c.frequency ? FREQ[c.frequency] ?? c.frequency : '',
    system: systemName ?? '',
    access: { items: [`${sys}: run the report the control uses`, `${sys}: view the change history`, 'Evidence folder: edit (preparer) or read (reviewer)'], request: { label: 'Access request form', url: null },
      needs: [{ system: sys, level: 'run_reports', who: 'preparer' }, { system: sys, level: 'view', who: 'both' }, { system: 'Evidence folder', level: 'edit', who: 'both' }] },
    guides: [{ label: 'IPE guide', url: null }, { label: `${sys}: running the report`, url: null }, { label: 'Control procedure', url: null }],
    good: { items: ['Dated report with IPE check', 'Review log showing each item checked', 'Signed preparer and reviewer sign-off'],
      examples: [{ label: 'Mock evidence pack', url: null }, { label: 'Annotated example', url: null }] },
    templates: [{ label: 'Review log', url: null }, { label: 'IPE check', url: null }, { label: 'Escalation email', url: null }, { label: 'Preparer and reviewer sign-off', url: null }],
    steps: [
      { title: 'Extract the report', role: 'preparer', minutes: 5, kind: 'Report extraction', category: 'Report extraction', summary: `Run the report in ${sys} and check it is complete.`,
        todo: [`Run the report below in ${sys} for the period`, 'Check the parameters match', `Agree the row count to ${sys}’s on-screen count`, 'Save the dated export to the evidence folder'],
        report: { technical_name: '', source: systemName ? `${systemName} › Reports` : '', date_field: '', date_range: 'The period the control covers', fields: [], entities: [], save_as: '' },
        example: { caption: `${sys} report and parameters`, link: { label: 'See example', url: null } },
        why: 'The report is the full list the control works through. If it is incomplete, an item could be missed.',
        mistake: 'Running the report on the wrong date field, or for the wrong period.' },
      { title: 'Check each item', role: 'preparer', minutes: 15, kind: 'Transaction review', category: 'Transaction review', summary: 'Work through every item against what the control requires.',
        todo: ['Check each item against what the control requires', 'Record who checked it and what was seen', 'Record each check on the review log'],
        if_fails: ['Stop the item going further', 'Email the control owner and reviewer the same day', 'Note the outcome on the review log'],
        estimate_note: '~1–2 min per item',
        example: { caption: 'An item checked, with its note', link: { label: 'See example', url: null } },
        why: 'Checking every item, not a sample, is what makes the control work.',
        mistake: 'Ticking items as checked without recording what was seen.' },
      { title: 'Save evidence and sign', role: 'preparer', minutes: 5, kind: 'Evidence retention', category: 'Evidence retention', summary: 'File the report and review log, then sign the preparer section.',
        todo: ['Save the dated report, IPE check and review log', 'If there was nothing to check, record “Nothing this period”', 'Sign the preparer section of the sign-off template'],
        example: { caption: 'Completed evidence folder', link: { label: 'See example', url: null } },
        why: 'If evidence is missing, the control is treated as not performed.',
        mistake: 'Forgetting to record a period with nothing to check. The control still ran.' },
      { title: 'Review and sign off', role: 'reviewer', minutes: 10, kind: 'Review and approval', category: 'Independent review and approval', summary: 'Check the preparer’s work and evidence, then sign or send back.',
        todo: ['The report is dated and complete', 'Every item has its check recorded', 'Any exceptions were stopped and escalated', 'Sign the reviewer section, or return it with comments'],
        example: { caption: 'Signed sign-off template', link: { label: 'See example', url: null } },
        why: 'Independent review is part of the control. The reviewer must be a different person from the preparer.',
        mistake: 'Signing off without opening the review log.' }
    ],
    problem: { summary: 'Something does not meet the control: stop it going further and tell the owner and reviewer the same day.',
      what_to_do: ['Stop the transaction or payment involved.', 'Email the control owner and reviewer with what you found.', 'Record it in the review log; the owner decides whether it is a deficiency.'] },
    evidence: c.evidence_retained ? c.evidence_retained.split(';').map(x => x.trim()).filter(Boolean).slice(0, 20).map(title => ({ title: title.replace(/\.$/, '').slice(0, 120), note: '' }))
      : [{ title: 'Dated report', note: 'With IPE check' }, { title: 'Review log', note: 'Each item checked' }, { title: 'Preparer and reviewer sign-off', note: 'Signed template' }],
    evidence_folder: null
  })
  // A standard type of control starts from Perfirma's complete workflow for it.
  const lib = approach === 'automated' ? null : libraryFor(c, systemName)
  if (lib) {
    draft.steps = lib.steps; draft.access = { ...draft.access, items: lib.access, needs: [] }; draft.good = { ...draft.good, items: lib.good }
    draft.problem = lib.problem; if (!c.evidence_retained) draft.evidence = lib.evidence
    if (firstReport) draft.steps[0].report_id = firstReport.id
    return draft
  }
  if (firstReport) draft.steps[0].report_id = firstReport.id
  const WHERE: Record<Approach, ('system' | 'desktop')[]> = { automated: [], on_system: ['system', 'system', 'system', 'system'], hybrid: ['system', 'desktop', 'desktop', 'system'], desktop: ['desktop', 'desktop', 'desktop', 'desktop'] }
  if (approach === 'automated') return { ...draft, steps: [], automated: { how_it_works: c.description ?? '', inputs: deps.reports?.map(r => r.name).join(', ') ?? '', automation_type: '', outputs: '', exceptions: '' } }
  draft.steps.forEach((s, i) => { s.where = WHERE[approach][i] ?? null })
  return draft
}


// Perfirma's library of complete workflows for the standard types of control: the steps, what to do
// in each, the checks, the warnings and the evidence, written for any company. Suggested when a
// control is of that type; the person makes it the control's own (systems, thresholds, names).
type LibStep = Partial<Content['steps'][number]> & { title: string }
const LIBRARY: Record<string, (sys: string) => { steps: LibStep[], access: string[], good: string[], evidence: { title: string, note: string }[], problem: { summary: string, what_to_do: string[] } }> = {
  'Sub-ledger to GL reconciliation': sys => ({
    steps: [
      { title: 'Extract the sub-ledger balance', role: 'preparer', minutes: 10, category: 'Report extraction', kind: 'Report extraction', where: 'system',
        summary: `Run the sub-ledger open items report in ${sys} at the period-end key date and note its total.`,
        todo: [`In ${sys}, run the sub-ledger open items report (customer or supplier open items)`, 'Set the parameters: the company codes in scope, open items at the period-end key date, every account including one-time accounts, and the reconciliation account',
          'Export it and note the total balance', 'Save it with the period in its name (for example Subledger_YYYY-MM) and attach it to the reconciliation'],
        report: { technical_name: '', source: sys, date_field: 'Key date', date_range: 'Open items at the period-end key date', fields: ['Account', 'Document', 'Amount', 'Due date'], entities: [], save_as: 'Subledger_YYYY-MM',
          parameters: 'Company codes in scope; open items at the period-end key date; all accounts, including one-time accounts; the reconciliation account', extract: '' },
        evidence_needed: 'The sub-ledger report with its key date, company codes and total visible',
        why: 'The sub-ledger is the detail behind the balance: every amount owed, account by account.', mistake: 'Running it at the wrong key date, or leaving out one-time accounts.' },
      { title: 'Extract the GL balance and check both reports (IPE)', role: 'preparer', minutes: 15, category: 'Completeness and accuracy check', kind: 'Completeness and accuracy check', where: 'system',
        summary: 'Take the control account balance from the general ledger and check both reports are complete and run the same way.',
        todo: [`Run the GL balance display in ${sys} for the control account, the same company codes and the period`, 'Record the closing balance', 'Check both reports use the same company codes and period end',
          'Agree the GL balance to the trial balance', 'Agree the sub-ledger report total to the sum of the account balances', 'Record the results and screenshots on the IPE template'],
        evidence_needed: 'The IPE template with both parameter screens and the trial balance tie-out',
        why: 'A reconciliation is only as good as the two balances it compares: auditors test that both reports are complete and accurate (IPE).', mistake: 'Running the reports before the period is closed: the balances can still change. Wait for the close.' },
      { title: 'Compare the balances and calculate the difference', role: 'preparer', minutes: 10, category: 'Reconciliation', kind: 'Reconciliation', where: 'system',
        summary: 'Put both balances in the reconciliation, list the reconciling items and check what is left unexplained against the threshold.',
        todo: ['Enter the sub-ledger and GL balances in the reconciliation', 'Calculate the difference', 'List the known reconciling items carried forward from last period', 'Check the unexplained difference against the threshold'],
        if_fails: ['The unexplained difference is over the threshold', 'A reconciling item is not described or supported', 'A reconciling item is older than 60 days'],
        evidence_needed: 'The reconciliation showing both balances, the reconciling items and the unexplained difference',
        why: 'An unexplained or old difference can hide a misposting or a missing invoice. The threshold keeps small rounding items from blocking the close, while anything material is investigated.' },
      { title: 'Investigate and resolve the differences', role: 'preparer', minutes: 30, category: 'Exception investigation', kind: 'Exception investigation', estimate_note: '20 to 40 min, depending on the items',
        summary: 'Find the cause of each difference, correct genuine errors and document every item with its support.',
        todo: ['Look for postings made directly to the control account that bypassed the sub-ledger', 'Check timing items, FX revaluation and unapplied cash', 'Raise a journal request for any genuine error',
          'Document each item in the reconciliation with its support', 'Escalate large items, or any older than 60 days, to the control owner with an agreed action and date'],
        evidence_needed: 'Each reconciling item with its explanation and supporting document',
        mistake: 'Don’t post a “plug” journal to force the balances to agree. Every difference must be explained.' },
      { title: 'Attach the evidence and submit', role: 'preparer', minutes: 5, category: 'Evidence retention', kind: 'Evidence retention', where: 'system',
        summary: 'Attach everything the reviewer needs and submit the reconciliation for review by its deadline.',
        todo: ['Attach both reports, the IPE template and the support for each reconciling item', 'Confirm the unexplained difference is within the threshold', 'Submit the reconciliation for review by the deadline'],
        evidence_needed: 'The reconciliation submitted, with every attachment' },
      { title: 'Review and approve', role: 'reviewer', minutes: 20, category: 'Independent review and approval', kind: 'Independent review and approval', where: 'system',
        summary: 'Check the balances, challenge the reconciling items and approve, or send it back with comments.',
        todo: ['Agree both balances to the attached reports and the trial balance', 'Challenge the reconciling items: are they valid, supported and recent?', 'Check correcting journals were raised and posted', 'Approve by the deadline, or reject with comments'],
        evidence_needed: 'The reconciliation approved, with the reviewer’s name and date',
        mistake: 'The reviewer must be a different person from the preparer.' }
    ],
    access: [`${sys}: run the sub-ledger reports`, `${sys}: view GL balances`, 'Reconciliation tool: prepare (preparer) or review (reviewer)'],
    good: ['Both reports with their parameters and totals, agreed to the trial balance (IPE)', 'Every reconciling item explained, supported and recent', 'The unexplained difference within the threshold', 'Prepared and approved by different people, on time'],
    evidence: [{ title: 'Sub-ledger report', note: 'Key date, company codes and total visible' }, { title: 'GL balance report', note: 'Agreed to the trial balance' }, { title: 'IPE template', note: 'Both parameter screens' },
      { title: 'Reconciliation', note: 'Reconciling items with support' }, { title: 'Reviewer approval', note: 'Name and date' }],
    problem: { summary: 'A difference you cannot explain, or an item over 60 days old: don’t force the balances to agree. Investigate, and tell the control owner.',
      what_to_do: ['Treat a manual journal posted straight to the control account as a reconciling item: find who posted it and why.', 'Escalate items over the threshold or older than 60 days to the control owner, with an agreed action and date.', 'Record each item in the reconciliation; the owner decides whether it is a deficiency.'] }
  })
}
/** Perfirma's complete workflow for a control of a standard type, when the library has one. */
export function libraryFor (c: { name?: string | null, description?: string | null, sub_process?: string | null }, systemName: string | null) {
  const why = suggestWhy(c); const make = why && LIBRARY[why.type]; if (!make) return null
  const lib = make(systemName || 'the system')
  return { type: why.type, ...lib, steps: lib.steps.map(s => newStep(s)) }
}

/** "About 35 min a month": the time the steps take, each time the control runs. */
export function effort (steps: Content['steps'], frequency: string | null) {
  const total = steps.reduce((a, s) => a + s.minutes, 0)
  const per = frequency ? PER[frequency] : null
  const t = total >= 60 ? `${Math.floor(total / 60)} h${total % 60 ? ` ${total % 60} min` : ''}` : `${total} min`
  // What the control owner recorded, once every step has an actual time.
  const actual = steps.length && steps.every(s => s.actual_minutes != null) ? steps.reduce((a, s) => a + (s.actual_minutes ?? 0), 0) : null
  return { minutes: total, preparer: steps.filter(s => s.role === 'preparer').reduce((a, s) => a + s.minutes, 0),
    reviewer: steps.filter(s => s.role === 'reviewer').reduce((a, s) => a + s.minutes, 0), label: per ? `${t} ${per}` : t, actual }
}

/** Links still to add: what stops the page being complete. */
export const missingLinks = (c: Content) =>
  [c.access.request, ...c.guides, ...c.good.examples, ...c.templates, ...c.steps.map(s => s.example.link && { ...s.example.link, label: `${s.title}: example` })]
    .filter((l): l is { label: string, url: string | null } => !!l && !l.url).map(l => l.label)
    .concat(c.evidence_folder ? [] : ['Evidence folder'])
