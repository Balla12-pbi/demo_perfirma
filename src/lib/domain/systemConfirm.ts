// Confirming an IT system, one person at a time: compliance allocates the owners, IT
// confirms the technical facts, the business owner confirms how finance relies on it,
// and compliance confirms the ITGC scope. Each person answers only their part; what the
// others said is shown with who said it. Pure, so the flow can be tested without a page.
import { has, labelFor, val, type GAnswers, type GQ, type GSrc } from './guided'
import { splitSystemNames } from './lists'

export type Person = { id: string, name: string, title: string | null, team: string | null }
export type SysControl = { id: string, ref: string, name: string, key: boolean, process: string | null, owner_person_id: string | null }
export type SysReport = { id: string, ref: string, name: string, technical_name: string | null, report_type: string | null, key_report: boolean }
export type SystemData = {
  system: { id: string, ref: string, name: string, technical_name: string | null, hosting: string | null, vendor: string | null, is_service_org: boolean, status: string, owner_person_id: string | null, business_owner_person_id: string | null }
  review: { it_owner_person_id: string | null, business_owner_person_id: string | null, it_confirmed_at: string | null, business_confirmed_at: string | null, business_disputed_at: string | null,
    compliance_confirmed_at: string | null, due_by: string | null, in_scope: boolean | null, scope_reason: string | null, answers: { it?: Record<string, any>, business?: Record<string, any> } } | null
  stage: string
  controls: SysControl[]
  reports: SysReport[]
  interfaces: { id: string, ref: string, name: string }[]
  people: Person[]
}
export type Part = 'allocate' | 'it' | 'business' | 'scope' | 'waiting' | 'validated'

export const PARTS = ['Allocate the owners', 'IT confirms the system', 'The business owner confirms'] as const
export const PART_OF_STAGE: Record<string, Part> = { waiting_allocation: 'allocate', waiting_it: 'it', waiting_business: 'business', waiting_compliance: 'scope', validated: 'validated', waiting_owner: 'waiting', retired: 'validated' }

const SRC = {
  directory: { label: 'From the directory', tone: 'before' } as GSrc,
  rcm: { label: 'From the RCM', tone: 'rcm' } as GSrc,
  owners: { label: 'From control owners', tone: 'owner' } as GSrc,
  record: { label: 'On the record', tone: 'before' } as GSrc,
  guess: { label: 'Perfirma’s draft', tone: 'guess' } as GSrc
}
const lc = (s: string | null | undefined) => (s ?? '').toLowerCase()
const IT_WORDS = /\b(it|information technology|application|systems?|erp|sap|oracle|infrastructure|technology|digital)\b/i

/** Who to suggest as IT owner: the record's owner, else someone whose title or team names the system or IT. */
export function suggestItOwner (d: SystemData): Person | null {
  if (d.system.owner_person_id) { const p = d.people.find(x => x.id === d.system.owner_person_id); if (p) return p }
  const words = splitSystemNames(d.system.name).flatMap(n => n.split(/\s+/)).filter(w => w.length > 2 && !/^(and|the|module|system)$/i.test(w)).map(lc)
  const score = (p: Person) => { const t = lc(`${p.title} ${p.team}`); return words.filter(w => t.includes(w)).length * 2 + (IT_WORDS.test(`${p.title} ${p.team}`) ? 1 : 0) }
  const best = [...d.people].map(p => ({ p, s: score(p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)[0]
  return best?.p ?? null
}
/** Who to suggest as business owner: the record's, else whoever owns most of the controls that rely on it. */
export function suggestBusinessOwner (d: SystemData): { person: Person, owns: number } | null {
  if (d.system.business_owner_person_id) { const p = d.people.find(x => x.id === d.system.business_owner_person_id); if (p) return { person: p, owns: d.controls.filter(c => c.owner_person_id === p.id).length } }
  const n = new Map<string, number>(); d.controls.forEach(c => { if (c.owner_person_id) n.set(c.owner_person_id, (n.get(c.owner_person_id) ?? 0) + 1) })
  const [id, owns] = [...n].sort((a, b) => b[1] - a[1])[0] ?? []
  const person = d.people.find(p => p.id === id)
  return person ? { person, owns: owns! } : null
}
/** A first guess at where a system runs, from its name and vendor. */
export function guessHosting (name: string, vendor: string | null): string | null {
  const t = `${name} ${vendor ?? ''}`
  if (/salesforce|workday|netsuite|blackline|coupa|servicenow|concur|kyriba|anaplan|adaptive|xero|quickbooks|zuora|esker/i.test(t)) return 'saas'
  if (/rise|cloud|azure|aws|gcp/i.test(t)) return 'cloud'
  return null
}
export const guessVendor = (name: string) => (name.match(/\b(SAP|Oracle|Microsoft|Workday|Salesforce|NetSuite|BlackLine|Coupa|ServiceNow|Sage|Infor|Epicor)\b/i)?.[1]) ?? null

const HOSTING = [{ v: 'on_premise', l: 'Our own data centre' }, { v: 'cloud', l: 'A provider hosts it for us', sub: 'For example RISE with SAP, or Azure' }, { v: 'saas', l: 'A cloud service we subscribe to', sub: 'Software as a service' }, { v: 'hybrid', l: 'A mix of both' }]
const REPORT_TYPES = [{ v: 'standard', l: 'Standard, as the vendor ships it' }, { v: 'customised', l: 'Changed or built for us' }, { v: 'query', l: 'A query someone wrote' }, { v: 'spreadsheet', l: 'A spreadsheet put together by hand' }]
const ITGC = [{ v: 'access', l: 'Access requests', sub: 'Approved before access is given' }, { v: 'review', l: 'A regular review of who has access' }, { v: 'change', l: 'Changes approved and tested before they go live' },
  { v: 'jobs', l: 'Monitoring of scheduled jobs and interfaces' }, { v: 'backup', l: 'Backups and recovery' }]
export const reportQ = (r: SysReport) => `rpt:${r.id}`

/** The questions for one part. */
export function questions (d: SystemData, part: Part, today = new Date()): GQ[] {
  const s = d.system
  if (part === 'allocate') {
    const it = suggestItOwner(d); const bo = suggestBusinessOwner(d)
    const due = (n: number) => { const x = new Date(today); let left = n; while (left > 0) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) left-- } return x.toISOString().slice(0, 10) }
    const eom = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10)
    return [
      { id: 'itowner', part: 0, type: 'custom', short: 'IT owner', ask: `Who is the IT owner of ${s.name}?`, why: 'the IT owner confirms the technical facts. Nobody else can.',
        prefill: it?.id, src: it ? SRC.directory : undefined, keptLabel: it ? `${it.name}${it.title ? `, ${it.title}` : ''}${s.owner_person_id ? ' is on the record.' : ' matches the system in the directory.'}` : undefined,
        label: v => d.people.find(p => p.id === v)?.name ?? 'Someone' },
      { id: 'bizowner', part: 0, type: 'custom', short: 'Business owner', ask: 'And its business owner: who answers for how finance relies on it?',
        prefill: bo?.person.id, src: bo ? SRC.rcm : undefined, keptLabel: bo ? `${bo.person.name} owns ${bo.owns} of the ${d.controls.length} controls that rely on it.` : undefined,
        label: v => d.people.find(p => p.id === v)?.name ?? 'Someone' },
      { id: 'due', part: 0, type: 'single', short: 'Due', ask: 'When should IT and the business owner have confirmed it?', src: SRC.guess, prefill: due(10),
        options: [{ v: due(5), l: 'Within 5 working days', sub: fmt(due(5)) }, { v: due(10), l: 'Within 10 working days', sub: fmt(due(10)) }, { v: eom, l: 'By the end of the month', sub: fmt(eom) }] }
    ]
  }
  if (part === 'it') {
    const parts = splitSystemNames(s.name)
    const hosting = s.hosting ?? guessHosting(s.name, s.vendor)
    const vendor = s.vendor ?? guessVendor(s.name)
    const qs: GQ[] = []
    if (parts.length > 1) qs.push({ id: 'split', part: 0, type: 'single', short: 'One or two', ask: `Control owners named “${s.name}”. Is that one system or ${parts.length}?`, src: SRC.guess, prefill: 'one',
      keptLabel: `It reads like ${parts.join(' and ')}. Often one is a module of the other.`, why: 'each system gets its own access and change controls. A module shares them.',
      options: [{ v: 'one', l: 'One system', sub: 'The others are modules or parts of it' }, { v: 'two', l: `${parts.length} separate systems` }, { v: 'unsure', l: 'I’m not sure' }] })
    qs.push(
      { id: 'name', part: 0, type: 'text', short: 'Name', ask: 'What should it be called in the inventory?', sub: 'The name people know it by.', prefill: parts[0] !== s.name ? parts[0] : s.name, src: SRC.owners },
      { id: 'second', part: 0, type: 'text', short: 'Second system', show: a => has(a, 'split', 'two'), ask: 'What is the other system called?', sub: 'It gets its own record, with you as IT owner, and the same controls to confirm.', prefill: parts[1] ?? '' },
      { id: 'tech', part: 0, type: 'text', short: 'Technical name', ask: 'What is its technical name, so auditors can find it?', sub: 'The production instance, version or client.', prefill: s.technical_name ?? '', placeholder: 'For example, S/4HANA 2023, production P01, client 100', optional: true },
      { id: 'hosting', part: 0, type: 'single', short: 'Where it runs', ask: 'Where does it run?', options: HOSTING, prefill: hosting ?? undefined, src: hosting ? (s.hosting ? SRC.record : SRC.guess) : undefined,
        keptLabel: hosting && !s.hosting ? 'A guess from the system’s name.' : undefined },
      { id: 'vendor', part: 0, type: 'text', short: 'Vendor', ask: 'Who makes it?', prefill: vendor ?? '', optional: true },
      { id: 'soc', part: 0, type: 'single', short: 'SOC 1 report', show: a => !!val(a, 'hosting') && val(a, 'hosting') !== 'on_premise', ask: 'Someone else runs it, so they are a service organisation. Is there a SOC 1 report for it?',
        why: 'auditors rely on the provider’s own controls through that report.', options: [{ v: 'yes', l: 'Yes, we have a current one' }, { v: 'asked', l: 'We’ve asked for it' }, { v: 'no', l: 'No, or I don’t know' }] },
      ...d.reports.slice(0, 12).map(r => ({ id: reportQ(r), part: 0, type: 'single' as const, short: r.ref, ask: `${r.ref}, ${r.name}${r.technical_name ? ` (${r.technical_name})` : ''}. Is it standard, or built for you?`,
        sub: r.key_report ? 'A key control relies on it.' : undefined, why: 'a standard report needs its parameters checked; one built for you needs its logic tested too.',
        options: REPORT_TYPES, prefill: r.report_type ?? (/^z|^y/i.test(r.technical_name ?? '') ? 'customised' : undefined), src: r.report_type ? SRC.record : /^z|^y/i.test(r.technical_name ?? '') ? SRC.guess : undefined,
        keptLabel: !r.report_type && /^z|^y/i.test(r.technical_name ?? '') ? 'Its technical name starts with Z or Y, so it was probably built in-house.' : undefined })),
      { id: 'itgc', part: 0, type: 'multi', short: 'IT processes', ask: 'Which IT processes look after it?', sub: 'Pick all that apply. These are the IT general controls auditors test.', options: ITGC, prefill: ['access', 'review', 'change'], src: SRC.guess,
        keptLabel: 'What a system that finance relies on usually has.' },
      { id: 'note', part: 0, type: 'text', short: 'Note', ask: 'Anything compliance should know?', optional: true, placeholder: 'For example, an upgrade is planned for May' }
    )
    return qs
  }
  if (part === 'business') {
    const procs = [...new Set(d.controls.map(c => c.process).filter(Boolean))] as string[]
    const key = d.controls.some(c => c.key) || d.reports.some(r => r.key_report)
    return [
      { id: 'bo', part: 0, type: 'single', short: 'Business owner', ask: 'IT has confirmed the system. Are you its business owner?', options: [{ v: 'yes', l: 'Yes, that’s me' }, { v: 'no', l: 'No, it’s someone else', sub: 'Compliance is told and names someone else' }], prefill: 'yes', src: SRC.rcm,
        keptLabel: 'Compliance named you.' },
      ...(procs.length ? [{ id: 'procs', part: 0, type: 'multi' as const, short: 'Processes', show: (a: GAnswers) => has(a, 'bo', 'yes'), ask: 'Which finance processes rely on it?', sub: 'Pick all that apply.', options: procs.map(p => ({ v: p, l: p })), prefill: procs, src: SRC.rcm, keptLabel: 'From the processes of the controls that rely on it.' }] : []),
      { id: 'crit', part: 0, type: 'single', short: 'Impact if wrong', show: a => has(a, 'bo', 'yes'), ask: 'If it gave wrong numbers for a month, how much would the accounts be affected?', why: 'this decides how closely its IT controls are tested.',
        options: [{ v: 'high', l: 'A lot', sub: 'Balances come straight from it' }, { v: 'medium', l: 'Somewhat', sub: 'We check its figures elsewhere' }, { v: 'low', l: 'Hardly', sub: 'It is only for reference' }], prefill: key ? 'high' : undefined, src: key ? SRC.guess : undefined,
        keptLabel: key ? 'Key controls or key reports rely on it.' : undefined },
      { id: 'change', part: 0, type: 'single', short: 'Changes coming', show: a => has(a, 'bo', 'yes'), ask: 'Is anything about it changing in the next twelve months?',
        options: [{ v: 'none', l: 'Nothing planned' }, { v: 'upgrade', l: 'An upgrade or a migration' }, { v: 'retire', l: 'We’re replacing it' }, { v: 'unsure', l: 'I’m not sure' }] },
      { id: 'changeWhen', part: 0, type: 'text', short: 'What and when', show: a => has(a, 'change', 'upgrade') || has(a, 'change', 'retire'), ask: 'What is changing, and when?', placeholder: 'For example, upgrade to S/4HANA 2025 in May' }
    ]
  }
  return []
}
const fmt = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** What compliance allocates. */
export const allocation = (a: GAnswers) => ({ it_owner: val(a, 'itowner') ?? null, business_owner: val(a, 'bizowner') ?? null, due_by: val(a, 'due') ?? null })

/** What IT's answers write to the record, and the answers kept for compliance. */
export function itPayload (d: SystemData, qs: GQ[], a: GAnswers) {
  const hosting = val(a, 'hosting')
  const runBySomeoneElse = !!hosting && hosting !== 'on_premise'
  return {
    name: val(a, 'name') ?? d.system.name,
    technical_name: val(a, 'tech') ?? null,
    hosting: hosting ?? null,
    vendor: val(a, 'vendor') ?? null,
    is_service_org: runBySomeoneElse,
    service_org_details: runBySomeoneElse ? `${val(a, 'vendor') || 'The provider'} runs it. SOC 1 report: ${a.soc?.l?.toLowerCase() ?? 'not asked'}.` : null,
    reports: d.reports.filter(r => a[reportQ(r)]).map(r => ({ id: r.id, report_type: val(a, reportQ(r)) })),
    second_name: has(a, 'split', 'two') ? val(a, 'second') ?? null : null,
    note: val(a, 'note') || null,
    answers: kept(qs, a)
  }
}
export const businessPayload = (qs: GQ[], a: GAnswers) => ({ is_owner: !has(a, 'bo', 'no'), answers: kept(qs, a) })
/** Each answer with its words and the question it answered, so the review can show it later without the questions. */
const kept = (qs: GQ[], a: GAnswers) => Object.fromEntries(qs.filter(q => a[q.id]).map(q => [q.id, { v: a[q.id].v, l: a[q.id].l, q: q.short, skipped: !!a[q.id].skipped }]))

type Kept = Record<string, { v: any, l: string, q: string, skipped?: boolean }>
/** What compliance should look at before deciding the scope. */
export function checks (d: SystemData): { title: string, text: string }[] {
  const it: Kept = d.review?.answers?.it ?? {}; const biz: Kept = d.review?.answers?.business ?? {}
  const out: { title: string, text: string }[] = []
  const key = d.controls.filter(c => c.key)
  if (it.split?.v === 'unsure') out.push({ title: 'One system or several: not settled', text: 'IT wasn’t sure whether the names are one system. It decides how many systems need IT controls, so ask before validating.' })
  if (it.hosting && it.hosting.v !== 'on_premise' && it.soc?.v !== 'yes') out.push({ title: 'No SOC 1 report on file', text: 'Someone else runs the system. Without their SOC 1 report, auditors can’t rely on the provider’s controls.' })
  for (const r of d.reports) { const t = it[reportQ(r)]?.v; if (t && t !== 'standard') out.push({ title: `${r.ref} is not a standard report`, text: `${r.name}${r.key_report ? ', which a key control relies on,' : ''} needs its logic tested (IPE), not just its parameters.` }) }
  const itgc: string[] = it.itgc?.v ?? []
  if (it.itgc && !itgc.includes('change')) out.push({ title: 'No change approval named', text: 'Without approved changes, auditors can’t rely on the system’s reports or calculations.' })
  if (it.itgc && !itgc.includes('access')) out.push({ title: 'No access approval named', text: 'Without approved access, anyone could post or change data the controls rely on.' })
  if (biz.change && (biz.change.v === 'upgrade' || biz.change.v === 'retire')) out.push({ title: 'A change is coming', text: `${biz.changeWhen?.l ? biz.changeWhen.l + '. ' : ''}The data migration and the cut-over need controls too.` })
  if (biz.crit?.v === 'low' && key.length) out.push({ title: 'Low impact, but key controls rely on it', text: `The business owner said it hardly affects the accounts, yet ${key.map(c => c.ref).join(', ')} rely on it.` })
  if (d.review?.business_disputed_at) out.push({ title: 'The business owner says it isn’t theirs', text: 'Name another business owner, who confirms before you validate.' })
  return out
}
/** Perfirma's suggestion, with its reason. Compliance decides. */
export function suggestScope (d: SystemData): { in_scope: boolean, why: string } {
  const key = d.controls.filter(c => c.key).length; const keyReports = d.reports.filter(r => r.key_report).length
  const crit = d.review?.answers?.business?.crit?.v
  const reasons = [key && `${key} key control${key === 1 ? '' : 's'} rel${key === 1 ? 'ies' : 'y'} on it`, keyReports && `${keyReports} key report${keyReports === 1 ? ' comes' : 's come'} from it`, crit === 'high' && 'the business owner says balances come straight from it'].filter(Boolean) as string[]
  if (reasons.length) return { in_scope: true, why: `In scope: ${reasons.join(', ')}.` }
  return { in_scope: false, why: 'No key control or key report relies on it, and the business owner did not rate it as high impact. Out of scope, if you agree, with a reason.' }
}
export { labelFor }
