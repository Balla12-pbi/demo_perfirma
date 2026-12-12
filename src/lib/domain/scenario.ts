// What-if scenarios for the second line, traced through the company's own inventories:
// a system failing, a report being wrong, an AI agent or BOT down, a service organisation
// with no SOC report, an owner leaving. Pure: the chat shows what this returns.

export type ScenItem = { id: string, ref: string, name: string }
export type ScenControl = ScenItem & { key: boolean, owner: string | null, ownerId: string | null, risk: string | null, process: string | null, systemId: string | null }
export type ScenData = {
  controls: ScenControl[]
  systems: (ScenItem & { itgc: boolean, serviceOrgId: string | null })[]
  reports: (ScenItem & { systemId: string | null })[]
  ai: (ScenItem & { systemId: string | null })[]
  bots: (ScenItem & { systemId: string | null })[]
  automated: (ScenItem & { systemId: string | null, controlId: string | null })[]
  interfaces: (ScenItem & { from: string | null, to: string | null, controlId: string | null })[]
  serviceOrgs: (ScenItem & { soc: string | null, socEnd: string | null })[]
  cuecs: { ref: string, serviceOrgId: string, controlId: string | null }[]
  deps: { control_id: string, kind: string, target_id: string }[]
  people: ScenItem[]
  roles: { control_id: string, role: string, person_id: string | null }[]
}
export type Kind = 'system' | 'report' | 'ai' | 'bot' | 'service_org' | 'person'
export type Trace = {
  kind: Kind, subject: ScenItem, headline: string,
  direct: ScenControl[], indirect: { control: ScenControl, via: string }[],
  dependencies: { kind: string, ref: string, name: string }[], risks: string[], owners: string[], actions: string[]
}
const uniq = <T>(xs: T[]) => [...new Set(xs)]
const KIND_LABEL: Record<Kind, string> = { system: 'IT system', report: 'report', ai: 'AI agent', bot: 'BOT', service_org: 'service organisation', person: 'person' }

/** Everything a scenario on one record touches. */
export function trace (d: ScenData, kind: Kind, id: string, today = new Date().toISOString().slice(0, 10)): Trace | null {
  const C = new Map(d.controls.map(c => [c.id, c]))
  const usedBy = (k: string, target: string) => d.deps.filter(x => x.kind === k && x.target_id === target).map(x => C.get(x.control_id)).filter(Boolean) as ScenControl[]
  const direct: ScenControl[] = []; const indirect: { control: ScenControl, via: string }[] = []; const deps: Trace['dependencies'] = []
  const add = (list: ScenControl[], via?: string) => { for (const c of list) { if (direct.some(x => x.id === c.id) || indirect.some(x => x.control.id === c.id)) continue; via ? indirect.push({ control: c, via }) : direct.push(c) } }
  let subject: ScenItem | undefined; const actions: string[] = []

  if (kind === 'system') {
    const s = d.systems.find(x => x.id === id); if (!s) return null; subject = s
    add([...usedBy('system', s.id), ...d.controls.filter(c => c.systemId === s.id)])
    for (const r of d.reports.filter(x => x.systemId === s.id)) { deps.push({ kind: 'Report', ref: r.ref, name: r.name }); add(usedBy('report', r.id), r.ref) }
    for (const a of d.ai.filter(x => x.systemId === s.id)) { deps.push({ kind: 'AI agent', ref: a.ref, name: a.name }); add(usedBy('ai_use', a.id), a.ref) }
    for (const b of d.bots.filter(x => x.systemId === s.id)) { deps.push({ kind: 'BOT', ref: b.ref, name: b.name }); add(usedBy('bot', b.id), b.ref) }
    for (const a of d.automated.filter(x => x.systemId === s.id)) { deps.push({ kind: 'Automated control', ref: a.ref, name: a.name }); const c = a.controlId ? C.get(a.controlId) : undefined; if (c) add([c], a.ref) }
    for (const i of d.interfaces.filter(x => x.from === s.id || x.to === s.id)) { deps.push({ kind: 'Interface', ref: i.ref, name: i.name }); const c = i.controlId ? C.get(i.controlId) : undefined; add([...usedBy('interface', i.id), ...(c ? [c] : [])], i.ref) }
    actions.push('Find out how long it will be down, and which periods and entities are affected.',
      'For each key control below, decide whether it can be performed another way (manual workaround) and how that will be evidenced.',
      'Reports from the system cannot be relied on as they were: re-check completeness and accuracy once it is back.',
      s.itgc ? 'Check the ITGCs over the restore: who changed what, and were the changes approved.' : 'The system is outside ITGC scope: consider whether it should be in scope, given what relies on it.',
      'Tell the control owners and the external auditor if a key control could not operate.')
  } else if (kind === 'report' || kind === 'ai' || kind === 'bot') {
    const list = kind === 'report' ? d.reports : kind === 'ai' ? d.ai : d.bots
    const x = list.find(r => r.id === id); if (!x) return null; subject = x
    add(usedBy(kind === 'ai' ? 'ai_use' : kind, x.id))
    const sys = d.systems.find(s => s.id === x.systemId); if (sys) deps.push({ kind: 'Runs on', ref: sys.ref, name: sys.name })
    actions.push(...(kind === 'report' ? ['Stop relying on the report until it is fixed; note which periods were run with the error.',
      'For each control below, re-perform the affected occurrences with a corrected report, or with a source the auditor accepts.',
      'Find the cause: a change to the report (check change management) or to its parameters (check the evidence).',
      'If a key control used a wrong report, assess the deficiency: could a material misstatement have gone undetected?']
      : kind === 'ai' ? ['Stop relying on the agent’s output; reviewers check every item by hand until it is fixed.',
        'Check the version in the run logs against the validated version, and whether the prompt or model changed (change management).',
        'Re-validate the agent before relying on it again, and record the result on its record.']
      : ['Process the items by hand and keep evidence of the manual run (tie-out and sign-off).', 'Check whether the BOT was changed, and fix it through change management.']))
  } else if (kind === 'service_org') {
    const v = d.serviceOrgs.find(x => x.id === id); if (!v) return null; subject = v
    add(usedBy('service_org', v.id))
    for (const s of d.systems.filter(x => x.serviceOrgId === v.id)) { deps.push({ kind: 'System run by them', ref: s.ref, name: s.name }); add([...usedBy('system', s.id), ...d.controls.filter(c => c.systemId === s.id)], s.ref)
      for (const r of d.reports.filter(x => x.systemId === s.id)) { deps.push({ kind: 'Report', ref: r.ref, name: r.name }); add(usedBy('report', r.id), r.ref) } }
    for (const q of d.cuecs.filter(x => x.serviceOrgId === v.id)) { deps.push({ kind: 'CUEC', ref: q.ref, name: 'Complementary user entity control' }); const c = q.controlId ? C.get(q.controlId) : undefined; if (c) add([c], q.ref) }
    const current = v.soc && v.soc !== 'none' && (!v.socEnd || v.socEnd >= today.slice(0, 4) + '-01-01')
    actions.push(current ? 'A SOC report is recorded: check its period covers the year, its opinion and exceptions, and get a bridge letter to the year end.' : 'Without a SOC report, the auditor cannot rely on the vendor’s controls: ask for a SOC 1 type 2, or plan direct testing.',
      'Map each CUEC to a control and check it operates.', 'Consider compensating controls over the output (reconciliations, reviews) for the controls below.')
  } else {
    const p = d.people.find(x => x.id === id); if (!p) return null; subject = p
    add(d.controls.filter(c => c.ownerId === p.id))
    for (const r of d.roles.filter(x => x.person_id === p.id)) { const c = C.get(r.control_id); if (c) add([c], r.role === 'preparer' ? 'prepares' : 'reviews') }
    actions.push('Name a new owner for each control they own, and have them confirm it before the next occurrence.',
      'Replace them as preparer or reviewer, keeping preparer and reviewer different people.', 'Hand over the workflows and evidence locations; check access is removed on their last day (ITGC).',
      'Check whether the new owner has the skills for any judgemental control.')
  }
  const all = [...direct, ...indirect.map(x => x.control)]
  const key = all.filter(c => c.key).length
  return { kind, subject: subject!, direct, indirect, dependencies: deps, risks: uniq(all.map(c => c.risk).filter(Boolean) as string[]).sort(),
    owners: uniq(all.map(c => c.owner).filter(Boolean) as string[]).sort(), actions,
    headline: all.length ? `${all.length} ${all.length === 1 ? 'control' : 'controls'} affected (${key} key), ${deps.length} IT ${deps.length === 1 ? 'dependency' : 'dependencies'} involved.` : `Nothing in the RCM relies on this ${KIND_LABEL[kind]}.` }
}

/** The record a question is about: the longest name or reference it mentions. */
export function subjectOf (d: ScenData, question: string): { kind: Kind, id: string } | null {
  const q = ` ${question.toLowerCase()} `
  const cands: { kind: Kind, id: string, words: string[] }[] = [
    ...d.systems.map(x => ({ kind: 'system' as Kind, id: x.id, words: [x.ref, x.name] })), ...d.reports.map(x => ({ kind: 'report' as Kind, id: x.id, words: [x.ref, x.name] })),
    ...d.ai.map(x => ({ kind: 'ai' as Kind, id: x.id, words: [x.ref, x.name] })), ...d.bots.map(x => ({ kind: 'bot' as Kind, id: x.id, words: [x.ref, x.name] })),
    ...d.serviceOrgs.map(x => ({ kind: 'service_org' as Kind, id: x.id, words: [x.ref, x.name] })), ...d.people.map(x => ({ kind: 'person' as Kind, id: x.id, words: [x.name] }))]
  let best: { kind: Kind, id: string, len: number } | null = null
  for (const c of cands) for (const w of c.words) {
    const t = (w ?? '').trim().toLowerCase(); if (t.length < 3) continue
    if (q.includes(t) && (!best || t.length > best.len)) best = { kind: c.kind, id: c.id, len: t.length }
  }
  // A person's surname alone, or a system's first word (SAP for SAP S/4HANA), when nothing longer matched.
  if (!best) for (const c of cands) { const w = (c.words.at(-1) ?? '').toLowerCase(); const part = c.kind === 'person' ? w.split(' ').at(-1)! : w.split(/[\s/(]/)[0]
    if (part.length >= 3 && new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(q)) { best = { kind: c.kind, id: c.id, len: part.length }; break } }
  return best && { kind: best.kind, id: best.id }
}

/** Example questions built from the company's own records. */
export function examples (d: ScenData): string[] {
  const reach = (k: string, id: string) => d.deps.filter(x => x.kind === k && x.target_id === id).length
  const sys = [...d.systems].sort((a, b) => reach('system', b.id) - reach('system', a.id))[0]
  const rep = [...d.reports].sort((a, b) => reach('report', b.id) - reach('report', a.id))[0]
  const ai = d.ai[0]; const vendor = d.serviceOrgs[0]
  const owner = [...d.people].sort((a, b) => d.controls.filter(c => c.ownerId === b.id).length - d.controls.filter(c => c.ownerId === a.id).length)[0]
  return [sys && `What if ${sys.name} fails at month end?`, rep && `What if ${rep.ref} ${rep.name} is wrong?`, ai && `What if ${ai.name} stops working?`,
    vendor && `${vendor.name} has no SOC report: what is the impact?`, owner && d.controls.some(c => c.ownerId === owner.id) && `${owner.name} is leaving: which controls and risks are affected?`,
    'We want to add a revenue cut-off control: what should we consider?'].filter(Boolean) as string[]
}
