// The Efficiency and Risk lenses on the company's own records, in the shape the lenses read (Sample),
// so efficiency() and risk() work them out unchanged. Built from: each control's workflow steps (time per
// step), its preparers and reviewers, its frequency, the reports' key fields and the controls using them,
// the RCM's risks, and the control runs. Where something is not recorded yet, the section says so.
import type { Sample } from './analyticsLenses'
import { suggestWhy } from './controlWorkflow'

type Ctl = { id: string, control_ref: string, name: string, description?: string | null, frequency?: string | null, nature?: string | null, key_control?: boolean | null,
  status?: string | null, process_id?: string | null, risk_ref?: string | null, risk_description?: string | null, owner_person_id?: string | null }
export type CompanyInput = {
  controls: Ctl[]
  workflows: { control_id: string, content?: { steps?: { minutes?: number, role?: string }[] } | null }[]
  controlPeople: { control_id: string, role: string, person_ref?: string | null, person_id?: string | null }[]
  people: { id: string, full_name: string }[]
  processes: { id: string, code?: string | null, name: string }[]
  entities: { id: string, name: string }[]
  controlScope: { control_id: string, entity_id?: string | null, fsli_id?: string | null }[]
  fslis: { id: string, name: string }[]
  reports: { id: string, ref: string, name: string, system_id?: string | null, status?: string | null, data_fields?: { field?: string, key?: boolean }[] | null }[]
  systems: { id: string, name: string }[]
  dependencies: { control_id: string, kind: string, target_id: string }[]
  runs: { control_id: string, due_on: string | null, status: string | null }[]
  fiscalYearEndMonth: number
}
export type Coverage = { families: number, reviewers: number, reports: number, risks: number, workload: number, judgement: number, reportSystem: string | null }

const OCC: Record<string, number> = { daily: 260, weekly: 52, monthly: 12, quarterly: 4, semi_annual: 2, 'semi-annual': 2, annual: 1, annually: 1, yearly: 1 }
const FREQ: Record<string, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual', annually: 'Annual', yearly: 'Annual' }
const occ = (f?: string | null) => OCC[String(f ?? '').toLowerCase()] ?? 0
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0 }
const r2 = (n: number) => Math.round(n * 100) / 100
/** Months (0–11, calendar) a control is due in, from its frequency and the fiscal year end. */
export function dueMonths (freq: string | null | undefined, endMonth: number): number[] {
  const f = String(freq ?? '').toLowerCase(); const end = endMonth - 1
  if (['daily', 'weekly', 'monthly'].includes(f)) return Array.from({ length: 12 }, (_, i) => i)
  if (f === 'quarterly') return [0, 3, 6, 9].map(k => (end + 12 - k) % 12).sort((a, b) => a - b)
  if (f === 'semi_annual' || f === 'semi-annual') return [end, (end + 6) % 12].sort((a, b) => a - b)
  if (['annual', 'annually', 'yearly'].includes(f)) return [end]
  return []
}
// Judgemental controls: estimates, provisions, impairment, valuation, reserves.
const JUDGEMENT = /estimat|provision|impair|valuat|reserve|fair value|allowance|accru|expected credit|warrant|contingen/i

export function companySample (d: CompanyInput): { sample: Sample, coverage: Coverage } {
  const live = d.controls.filter(c => (c.status ?? 'active') === 'active')
  const wfOf = new Map(d.workflows.map(w => [w.control_id, w.content?.steps ?? []]))
  const procName = new Map(d.processes.map(p => [p.id, p.code || p.name]))
  const entName = new Map(d.entities.map(e => [e.id, e.name]))
  const personName = new Map(d.people.map(p => [p.id, p.full_name]))
  const who = (x: { person_id?: string | null, person_ref?: string | null }) => (x.person_id && personName.get(x.person_id)) || x.person_ref || null

  // 1. Families: controls of the same type (Perfirma's standard types, else the same name) with timed workflows.
  const timed = live.map(c => { const s = wfOf.get(c.id) ?? []; const minutes = s.reduce((a, x) => a + (Number(x.minutes) || 0), 0); return { c, steps: s.length, hours: r2(minutes / 60) } })
    .filter(x => x.steps > 0 && x.hours > 0 && occ(x.c.frequency) > 0)
  const famKey = (c: Ctl) => suggestWhy({ name: c.name, description: c.description })?.type ?? c.name.trim().toLowerCase()
  const groups = new Map<string, typeof timed>()
  for (const x of timed) { const k = famKey(x.c); groups.set(k, [...(groups.get(k) ?? []), x]) }
  const families: Sample['families'] = [...groups.entries()].filter(([, xs]) => xs.length >= 2).map(([k, xs]) => {
    const std = median(xs.map(x => x.hours)); const f = xs[0].c.frequency
    return { family: suggestWhy({ name: xs[0].c.name, description: xs[0].c.description }) ? k : xs[0].c.name, freq: FREQ[String(f).toLowerCase()] ?? String(f ?? ''), occ: occ(f),
      std_steps: Math.round(median(xs.map(x => x.steps))), std_hours: r2(std), central_hours: r2(std * 0.75),
      controls: xs.map((x, i) => ({ id: x.c.control_ref, entity: entName.get(d.controlScope.find(s => s.control_id === x.c.id && s.entity_id)?.entity_id ?? '') ?? '–', steps: x.steps, hours: x.hours, variant: String.fromCharCode(65 + (i % 26)) })) }
  }).sort((a, b) => b.controls.length - a.controls.length).slice(0, 8)

  // 2. Reviewers per key control, and the controls with more than two.
  const revCount = (id: string) => d.controlPeople.filter(p => p.control_id === id && p.role === 'reviewer').length
  const keyLive = live.filter(c => c.key_control !== false)
  const withRev = keyLive.map(c => ({ c, n: revCount(c.id) })).filter(x => x.n > 0)
  const reviewer_dist = [1, 2, 3, 4, 5].map(n => ({ reviewers: n, controls: withRev.filter(x => (n === 5 ? x.n >= 5 : x.n === n)).length }))
  const reviewer_controls = withRev.filter(x => x.n > 2 && occ(x.c.frequency) > 0).map(x => {
    const rev = (wfOf.get(x.c.id) ?? []).filter(s => s.role === 'reviewer').reduce((a, s) => a + (Number(s.minutes) || 0), 0)
    return { id: x.c.control_ref, process: procName.get(x.c.process_id ?? '') ?? 'No process', name: x.c.name, reviewers: x.n, freq: FREQ[String(x.c.frequency).toLowerCase()] ?? String(x.c.frequency), occ: occ(x.c.frequency), hours: r2(rev ? rev / 60 : 1) }
  })

  // 3. Overlapping reports: the system whose reports share the most key fields.
  const keyFields = (r: CompanyInput['reports'][number]) => [...new Set((r.data_fields ?? []).filter(f => f?.field && f.key !== false).map(f => String(f.field).trim().toLowerCase()))]
  const bySystem = new Map<string, CompanyInput['reports']>()
  for (const r of d.reports.filter(r => r.status !== 'archived' && keyFields(r).length)) bySystem.set(r.system_id ?? '', [...(bySystem.get(r.system_id ?? '') ?? []), r])
  const overlap = (rs: CompanyInput['reports']) => { const n = new Map<string, number>(); for (const r of rs) for (const f of keyFields(r)) n.set(f, (n.get(f) ?? 0) + 1); return [...n.values()].filter(v => v > 1).reduce((a, b) => a + b, 0) }
  const best = [...bySystem.entries()].filter(([, rs]) => rs.length >= 2).sort((a, b) => overlap(b[1]) - overlap(a[1]))[0]
  const reportsSel = best ? best[1].slice(0, 12) : []
  const counts = new Map<string, number>(); for (const r of reportsSel) for (const f of keyFields(r)) counts.set(f, (counts.get(f) ?? 0) + 1)
  const ar_fields = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14).map(([f]) => f)
  const usesOf = (id: string) => d.dependencies.filter(x => x.kind === 'report' && x.target_id === id).length
  const ar_reports = reportsSel.map(r => ({ id: r.ref, name: r.name, fields: keyFields(r).map(f => ar_fields.indexOf(f)).filter(i => i >= 0), uses: usesOf(r.id) }))

  // 4. Risks and the key controls over each, from the RCM.
  const runsOf = (id: string) => d.runs.filter(r => r.control_id === id && r.due_on).sort((a, b) => String(b.due_on).localeCompare(String(a.due_on)))
  const riskMap = new Map<string, Ctl[]>()
  for (const c of keyLive.filter(c => c.risk_ref)) riskMap.set(c.risk_ref!, [...(riskMap.get(c.risk_ref!) ?? []), c])
  const fsliName = new Map(d.fslis.map(f => [f.id, f.name]))
  const RUN: Record<string, string> = { open: 'Open', prepared: 'Prepared, waiting for review', reviewed: 'Reviewed' }
  const risks = [...riskMap.entries()].map(([ref, cs]) => { const one = cs[0]; const run = runsOf(one.id)[0]
    return { id: ref, risk: one.risk_description ?? '', account: fsliName.get(d.controlScope.find(s => s.control_id === one.id && s.fsli_id)?.fsli_id ?? '') ?? '–', controls: cs.length,
      control: one.control_ref, control_name: one.name, type: one.nature === 'automated' ? 'Automated' : one.nature === 'it_dependent' ? 'IT-dependent manual' : 'Manual',
      last_test: run ? (RUN[String(run.status)] ?? String(run.status ?? 'Run')) + ` (${run.due_on})` : 'No run yet' } })
    .sort((a, b) => a.controls - b.controls || a.id.localeCompare(b.id))

  // 5. Workload: the controls each preparer and reviewer has due in each month.
  const load = (role: string) => { const m = new Map<string, number[]>()
    for (const p of d.controlPeople.filter(p => p.role === role)) { const c = live.find(x => x.id === p.control_id); const name = who(p); if (!c || !name) continue
      const months = m.get(name) ?? Array(12).fill(0); for (const k of dueMonths(c.frequency, d.fiscalYearEndMonth)) months[k]++; m.set(name, months) }
    return [...m.entries()].map(([person, months]) => ({ person, months })) }
  const workload_prep = load('preparer'); const workload_rev = load('reviewer')

  // 6. Judgemental controls: found by what they do; owners' qualifications are not recorded in Perfirma.
  const judgement = keyLive.filter(c => JUDGEMENT.test(`${c.name} ${c.description ?? ''}`)).map(c => ({ id: c.control_ref, name: c.name, owner: personName.get(c.owner_person_id ?? '') ?? '–',
    judgement: 4, qualification: 'Not recorded', years: 0, training: false, skill: -1 }))

  const sample = { families, reviewer_dist, reviewer_controls, ar_fields, ar_reports, risks, judgement, workload_prep, workload_rev } as unknown as Sample
  return { sample, coverage: { families: families.length, reviewers: withRev.length, reports: ar_reports.length, risks: risks.length, workload: workload_prep.length + workload_rev.length, judgement: judgement.length,
    reportSystem: best ? d.systems.find(s => s.id === best[0])?.name ?? null : null } }
}
