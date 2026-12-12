// Filling a workflow from a written procedure, by simple rules: no AI. The procedure is read as simple
// markdown (headings "#", numbered "1.", bullets "-", bold "**…**", table rows "| a | b |"), the form
// docxMarkdown gives a Word file. Each part found is offered with what it would put in; a person
// chooses which to use, and nothing is saved until they do.
import { ContentSchema, newStep, suggestWhy, type Content } from './controlWorkflow'

type Step = Content['steps'][number]
export type FillPart = 'when' | 'why' | 'relied' | 'people' | 'access' | 'guides' | 'steps' | 'problem' | 'good' | 'evidence' | 'policies' | 'plain'
export type Found = { part: FillPart, label: string, lines: string[], value: Partial<Content>, from: 'document' | 'library', filled: boolean }

// What a section is about, from its heading.
const SECTIONS: [RegExp, string][] = [
  [/^(why (we do it|it exists|this control exists|the control exists)|(control )?objectives?|purpose)\b/i, 'why'],
  [/^risks?( (covered|addressed))?$/i, 'risk'],
  [/(who|what) (else )?(relies|depends) on (it|this)|relied on by|other controls/i, 'relied'],
  [/^(before you (start|begin)|prerequisites|what you need|access( needed)?)\b/i, 'before'],
  [/^((the|control) )?(steps|procedures?|activities)\b|^how to (perform|do) (it|the control)/i, 'steps'],
  [/^(when something (is|goes) wrong|if something (is|goes) wrong|if you('|’)re unsure|exceptions|escalation)/i, 'problem'],
  [/^what good (looks like|evidence)|^quality/i, 'good'],
  [/^evidence( to (keep|retain)| retained)?$/i, 'evidence'],
  [/^polic(y|ies)\b|^standards\b/i, 'policies']
]
const sectionOf = (h: string) => SECTIONS.find(([re]) => re.test(h))?.[1] ?? 'other'

type Line = { kind: 'h' | 'num' | 'bullet' | 'row' | 'p', level: number, text: string }
function lines (md: string): Line[] {
  return md.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(x => {
    let m = /^(#{1,6})\s+(.*)$/.exec(x); if (m) return { kind: 'h' as const, level: m[1].length, text: m[2].trim() }
    if (/^\|.*\|$/.test(x)) return { kind: 'row' as const, level: 0, text: x }
    m = /^\d+[.)]\s+(.*)$/.exec(x); if (m) return { kind: 'num' as const, level: 0, text: m[1].trim() }
    m = /^[-*•]\s+(.*)$/.exec(x); if (m) return { kind: 'bullet' as const, level: 0, text: m[1].trim() }
    return { kind: 'p' as const, level: 0, text: x }
  })
}
const cells = (row: string) => row.replace(/^\||\|$/g, '').split('|').map(c => c.trim())
const plainText = (s: string) => s.replace(/\*\*/g, '').trim()
// "**The risk:** text" or "Risk: text" → ['the risk', 'text'].
function labelled (s: string): [string, string] | null {
  const m = /^\*\*([^*]{2,40}?):?\*\*:?\s*(.*)$/.exec(s) ?? /^([A-Z][A-Za-z ’']{1,30}):\s+(.*)$/.exec(s)
  return m ? [m[1].toLowerCase().replace(/^the /, '').trim(), plainText(m[2])] : null
}
const sentence = (s: string) => { const t = s.trim().replace(/[.;]\s*$/, ''); return t.charAt(0).toUpperCase() + t.slice(1) }

/** "1. Extract the balance (preparer, about 10 minutes)" → its title, role and minutes. */
export function stepHeading (h: string): { title: string, role: 'preparer' | 'reviewer', minutes: number | null } {
  let title = h.replace(/^(step\s*)?\d+[.):]?\s*/i, '').trim()
  let role: 'preparer' | 'reviewer' = /\b(review|approv)/i.test(title) ? 'reviewer' : 'preparer'
  let minutes: number | null = null
  const m = /\s*[(\[]([^)\]]*)[)\]]\s*$/.exec(title)
  if (m && /preparer|reviewer|approver|min|hour/i.test(m[1])) {
    title = title.slice(0, m.index).trim()
    if (/reviewer|approver/i.test(m[1])) role = 'reviewer'; else if (/preparer/i.test(m[1])) role = 'preparer'
    const h_ = /(\d+(?:\.\d+)?)\s*(h|hour)/i.exec(m[1]); const mi = /(\d+)\s*(m|min)/i.exec(m[1])
    minutes = (h_ ? Math.round(Number(h_[1]) * 60) : 0) + (mi ? Number(mi[1]) : 0) || null
  }
  return { title, role, minutes }
}

/** What kind of step it is, from its title and role: what draws the decision and the investigation in the flowchart. */
export function stepKind (title: string, role: 'preparer' | 'reviewer'): string {
  const t = title.toLowerCase()
  if (role === 'reviewer') return 'Independent review and approval'
  if (/investigat|resolve|exception|follow.?up|clear/.test(t)) return 'Exception investigation'
  if (/submit|sign.?off|attach/.test(t)) return 'Preparer sign-off'
  if (/reconcil|compare|agree|difference|match/.test(t)) return 'Reconciliation'
  if (/check|ipe|complete(ness)?|accura/.test(t)) return 'Completeness and accuracy check'
  if (/extract|run|download|get|take|obtain|pull/.test(t)) return 'Report extraction'
  if (/escalat/.test(t)) return 'Escalation'
  return ''
}

/** "RPT-014 in the ERP; Key date: last day; Company codes GB10. Save as X.xlsx." → the report's settings. */
export function reportSettings (s: string): NonNullable<Step['report']> {
  let rest = plainText(s); let save_as = ''
  const sv = /\.?\s*save as\s+(.+?)\.?$/i.exec(rest); if (sv) { save_as = sv[1].trim(); rest = rest.slice(0, sv.index) }
  const parts = rest.split(';').map(x => x.trim()).filter(Boolean)
  const first = /^(.+?)\s+in the\s+(.+)$/i.exec(parts[0] ?? '')
  const technical_name = first ? first[1] : ''
  const source = first ? first[2] : ''
  return ContentSchema.shape.steps.unwrap().element.shape.report.unwrap().unwrap().parse({
    technical_name: technical_name.slice(0, 120), source: source.slice(0, 200), save_as: save_as.slice(0, 160),
    parameters: (first ? parts.slice(1) : parts).join('; ').slice(0, 400)
  })
}

/** Working days, from a "Timing" line or the sentences that say when it is submitted and approved. */
export function readTiming (text: string): Content['timing'] | null {
  const t = { start: '', start_what: '', start_note: '', submit: '', approve: '' }
  const wd = (s: string) => { const m = /working day (\d+)/i.exec(s); return m ? `Working day ${m[1]}` : '' }
  const flat = plainText(text)
  const line = /(?:^|\n)\s*(?:\*\*)?timing:?(?:\*\*)?:?\s*([^\n]+)/i.exec(text)?.[1]
  for (const seg of (line ? plainText(line).split(/;/) : [])) {
    const d = wd(seg); if (!d) continue
    if (/submit|prepared/i.test(seg)) t.submit = d
    else if (/approv|review/i.test(seg)) t.approve = d
    else if (/start|begin|from|open/i.test(seg)) {
      t.start = d
      const why = /\bwhen\s+(.+)$/i.exec(seg)?.[1].replace(/[.,]\s*$/, '')
      if (why) { const [a, b] = why.split(/\s+and\s+/); t.start_what = sentence(a.replace(/^the\s+/i, '')); if (b) t.start_note = sentence(b.replace(/^the\s+/i, '')) }
    }
  }
  if (!t.submit) t.submit = wd(/submit[^.\n]*?working day \d+/i.exec(flat)?.[0] ?? '')
  if (!t.approve) t.approve = wd(/approv[^.\n]*?working day \d+/i.exec(flat)?.[0] ?? '')
  if (!t.start) t.start = wd(/(start|begin)s?[^.\n]*?working day \d+/i.exec(flat)?.[0] ?? '')
  return t.start || t.submit || t.approve ? t : null
}

/** Everything a procedure says that a workflow holds, part by part, against what the workflow already has. */
export function readProcedure (md: string, have: Content, control: { name?: string | null, description?: string | null, sub_process?: string | null }): Found[] {
  const all = lines(md)
  let section = 'top'
  const out: Record<string, any> = { relied: [], access: [], guides: [], steps: [] as Step[], problemTodo: [], good: [], evidence: [], policies: [] }
  let step: (Partial<Step> & { title: string }) | null = null
  let list: 'todo' | 'fails' | 'access' | null = null
  const endStep = () => { if (step) out.steps.push(newStep({ category: stepKind(step.title, step.role ?? 'preparer'), ...step })); step = null; list = null }
  for (const l of all) {
    if (l.kind === 'h') {
      const sec = sectionOf(l.text)
      if (section === 'steps' && sec === 'other' && l.level > 1) { endStep(); const h = stepHeading(l.text); step = { title: h.title.slice(0, 120), role: h.role, ...(h.minutes != null ? { minutes: h.minutes } : {}) }; continue }
      endStep(); section = sec; list = null; continue
    }
    if (l.kind === 'row') {
      const c = cells(l.text); if (c.length < 2) continue
      const k = c[0].toLowerCase()
      if (section === 'evidence') { if (!/^evidence$/i.test(c[0])) out.evidence.push({ title: c[0].slice(0, 120), note: c[1].slice(0, 200) }); continue }
      if (k === 'timing') out.timingRow = c[1]
      else if (/^(when|frequency)$/.test(k)) out.when ??= c[1]
      else if (/^systems?$/.test(k)) out.system ??= c[1]
      continue
    }
    const lab = l.kind === 'p' ? labelled(l.text) : null
    if (lab) {
      const [k, v] = lab
      if (/^risk/.test(k)) { out.risk ??= v; continue }
      if (/^(what it does|what the control does|how it works|control)$/.test(k)) { out.control ??= v; continue }
      if (/^(objective|why)$/.test(k)) { out.objective ??= v; continue }
      if (k === 'timing') { out.timingRow ??= v; continue }
      if (k === 'preparer' && section !== 'steps') {
        // "**Preparer:** skills. **Reviewer:** skills."
        const m = /^(.*?)\.?\s*Reviewer:?\s*(.*)$/i.exec(v); out.skillset = (m ? m[1] : v).replace(/\.$/, ''); if (m) out.reviewer = m[2].replace(/\.$/, ''); continue
      }
      if (k === 'reviewer' && section !== 'steps') { out.reviewer = v.replace(/\.$/, ''); continue }
      if (/^access( you need| needed)?$/.test(k)) { list = 'access'; if (v) out.access.push(v); continue }
      if (/^guides?$/.test(k)) { out.guides.push(...v.replace(/\.$/, '').split(';').map(x => x.trim()).filter(Boolean)); continue }
      if (step) {
        if (/^report( settings| parameters)?$/.test(k)) { step.report = reportSettings(v); continue }
        if (/^(stop and investigate if|if a check fails|exceptions?|stop if)$/.test(k)) { list = 'fails'; if (v) (step.if_fails ??= []).push(v); continue }
        if (/^(keep|evidence|evidence to keep)$/.test(k)) { step.evidence_needed = v.replace(/\.$/, '').slice(0, 400); continue }
        if (/^why( it matters)?$/.test(k)) { step.why = v.slice(0, 400); continue }
        if (/^(common )?mistake$/.test(k)) { step.mistake = v.slice(0, 400); continue }
      }
    }
    const text = plainText(l.text)
    if (/^to (ask|request) (for )?access:?/i.test(text)) { out.request = text.replace(/^to (ask|request) (for )?access:?\s*/i, '').replace(/\.$/, ''); continue }
    if (list === 'access' && l.kind === 'bullet') { out.access.push(text); continue }
    if (step) {
      if (l.kind === 'num') { (step.todo ??= []).push(text.slice(0, 400)); list = 'todo'; continue }
      if (l.kind === 'bullet') { if (list === 'fails') (step.if_fails ??= []).push(text.slice(0, 400)); else (step.todo ??= []).push(text.slice(0, 400)); continue }
      if (!step.summary) { step.summary = text.slice(0, 400); continue }
      continue
    }
    switch (section) {
      case 'why': if (l.kind === 'p' && !out.objective) out.objective = text; break
      case 'risk': if (!out.risk) out.risk = text; break
      case 'relied': if (l.kind !== 'p') {
        const m = /^\*\*(.+?)[.:]?\*\*[.:]?\s*(.*)$/.exec(l.text) ?? /^(.+?)[:.–-]\s+(.*)$/.exec(text)
        out.relied.push(m ? { name: plainText(m[1]).replace(/[.:]$/, '').slice(0, 120), why: plainText(m[2]).slice(0, 300) } : { name: text.slice(0, 120), why: '' })
      } break
      case 'steps': if (l.kind === 'num') { const h = stepHeading(text); out.steps.push(newStep({ title: h.title.slice(0, 120), role: h.role, category: stepKind(h.title, h.role), ...(h.minutes != null ? { minutes: h.minutes } : {}) })) } break
      case 'problem': if (l.kind === 'p' && !out.problem) out.problem = text; else if (l.kind !== 'p') out.problemTodo.push(text.slice(0, 400)); break
      case 'good': if (l.kind !== 'p') out.good.push(text.slice(0, 300)); break
      case 'evidence': if (l.kind !== 'p') out.evidence.push({ title: text.slice(0, 120), note: '' }); break
      case 'policies': if (l.kind !== 'p') out.policies.push({ label: text.slice(0, 200), url: null }); break
    }
  }
  endStep()

  const found: Found[] = []
  const add = (part: FillPart, label: string, lns: string[], value: Partial<Content>, filled: boolean, from: Found['from'] = 'document') => { if (lns.length) found.push({ part, label, lines: lns, value, filled, from }) }
  const timing = readTiming((out.timingRow ? `Timing: ${out.timingRow}\n` : '') + md)
  add('when', 'Frequency, system and timing', [out.when && `Frequency: ${out.when}`, out.system && `System: ${out.system}`,
    timing && `Timing: ${[timing.start && `starts ${timing.start.toLowerCase()}${timing.start_what ? ` (${timing.start_what.toLowerCase()})` : ''}`, timing.submit && `submitted by ${timing.submit.toLowerCase()}`, timing.approve && `approved by ${timing.approve.toLowerCase()}`].filter(Boolean).join(', ')}`].filter(Boolean),
    { ...(out.when ? { frequency_note: out.when.slice(0, 100) } : {}), ...(out.system ? { system: out.system.slice(0, 100) } : {}), ...(timing ? { timing } : {}) },
    !!(have.frequency_note || have.system || have.timing?.start || have.timing?.submit))
  add('why', 'Why it exists and the risk', [out.objective && `Why it exists: ${out.objective}`, out.control && `What it does: ${out.control}`, out.risk && `Risk: ${out.risk}`].filter(Boolean),
    { ...(out.objective ? { objective: out.objective.slice(0, 500) } : {}), ...(out.control ? { control: out.control.slice(0, 1000) } : {}), ...(out.risk ? { risk: out.risk.slice(0, 1000) } : {}) },
    !!(have.objective || have.control || have.risk))
  add('relied', 'What else relies on it', out.relied.map((r: any) => r.why ? `${r.name}: ${r.why}` : r.name), { relied_on_by: out.relied.slice(0, 10) }, have.relied_on_by.length > 0)
  add('people', 'Who should perform and review it', [out.skillset && `Preparer: ${out.skillset}`, out.reviewer && `Reviewer: ${out.reviewer}`].filter(Boolean),
    { ...(out.skillset ? { skillset: out.skillset.slice(0, 300) } : {}), ...(out.reviewer ? { reviewer_skillset: out.reviewer.slice(0, 300) } : {}) }, !!(have.skillset || have.reviewer_skillset))
  add('access', 'Access needed', [...out.access, ...(out.request ? [`To ask for access: ${out.request}`] : [])],
    { access: { ...have.access, items: out.access.slice(0, 20).map((x: string) => x.slice(0, 300)), needs: [], request: out.request ? { label: out.request.slice(0, 200), url: null } : have.access.request } }, have.access.items.length > 0)
  add('guides', 'Guides', out.guides, { guides: out.guides.slice(0, 20).map((g: string) => ({ label: g.slice(0, 200), url: null })) }, have.guides.length > 0)
  add('steps', `The steps (${out.steps.length})`, out.steps.map((s: Step, i: number) => `${i + 1}. ${s.title} · ${s.role}, ${s.minutes} min${s.todo.length ? ` · ${s.todo.length} things to do` : ''}${s.if_fails.length ? ` · ${s.if_fails.length} checks` : ''}${s.report ? ' · report settings' : ''}${s.evidence_needed ? ' · evidence' : ''}`),
    { steps: out.steps.slice(0, 20) }, have.steps.length > 0)
  add('problem', 'If something is wrong', [out.problem, ...out.problemTodo].filter(Boolean), { problem: { summary: (out.problem ?? '').slice(0, 500), what_to_do: out.problemTodo.slice(0, 20) } }, !!(have.problem.summary || have.problem.what_to_do.length))
  add('good', 'What good looks like', out.good, { good: { ...have.good, items: out.good.slice(0, 20) } }, have.good.items.length > 0)
  add('evidence', 'Evidence to keep', out.evidence.map((e: any) => e.note ? `${e.title}: ${e.note}` : e.title), { evidence: out.evidence.slice(0, 20) }, have.evidence.length > 0)
  add('policies', 'Policies', out.policies.map((p: any) => p.label), { policies: out.policies.slice(0, 20) }, (have.policies ?? []).length > 0)
  // A procedure rarely draws the plain-terms picture: Perfirma's library has one for the usual types.
  const lib = suggestWhy(control)
  if (lib?.plain) add('plain', `How it works, in plain terms (Perfirma’s library: ${lib.type.toLowerCase()})`,
    [lib.plain.flow.map(b => b.title + (b.tag ? ` (${b.tag})` : '')).join(' → '), `This control: ${lib.plain.check}`], { plain: lib.plain }, (have.plain?.flow ?? []).length > 0, 'library')
  return found
}

/** The workflow with the chosen parts put in. */
export function applyFound (c: Content, chosen: Found[]): Content {
  return chosen.reduce<Content>((acc, f) => ({ ...acc, ...f.value }), { ...c, example: false })
}
