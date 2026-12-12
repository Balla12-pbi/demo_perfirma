// The Efficiency and Risk lenses, worked out from a dataset in the shape of SAMPLE, under the
// assumptions the page states. Pure: the page shows what this returns.
import { SAMPLE } from './analyticsSample'

export type Sample = typeof SAMPLE
export const LIMIT = 10
export const FTE_HOURS = 1650
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const r1 = (n: number) => Math.round(n * 10) / 10

// AR report options: each report needs 10 hours a year of validation and 0.75 hours per control use per month today.
export const AR = { perReport: 10, perUse: 0.75, opt1: { reports: 3, oneOffEach: 20, perUse: 0.5 }, opt2: { oneOff: 80, monitoring: 8, perUse: 0.1 } }

export function efficiency (s: Sample = SAMPLE) {
  // 1. Standardise each family's review on its standard time; centralise at the central time. Faster controls stay as they are.
  const families = s.families.map(f => {
    const current = sum(f.controls.map(c => c.hours * f.occ))
    const standard = sum(f.controls.map(c => Math.min(c.hours, f.std_hours) * f.occ))
    const central = sum(f.controls.map(c => Math.min(c.hours, f.central_hours) * f.occ))
    return { family: f.family, freq: f.freq, std_steps: f.std_steps, controls: f.controls.map(c => ({ id: c.id, entity: c.entity, steps: c.steps, hours: c.hours })),
      current, standard, central, saveStd: current - standard, saveCentral: current - central }
  })
  const std = { current: sum(families.map(f => f.current)), standard: sum(families.map(f => f.standard)), central: sum(families.map(f => f.central)) }

  // 2. Controls with more than two reviewers: remove one, or two, keeping at least one.
  const many = s.reviewer_controls.map(c => ({ ...c, save1: c.hours * c.occ, save2: Math.min(2, c.reviewers - 1) * c.hours * c.occ }))
    .sort((a, b) => b.save2 - a.save2 || a.id.localeCompare(b.id))
  const processes = [...new Set(many.map(c => c.process))].sort()
  const byProcess = processes.map(p => ({ process: p, save1: sum(many.filter(c => c.process === p).map(c => c.save1)), save2: sum(many.filter(c => c.process === p).map(c => c.save2)) }))
    .sort((a, b) => b.save2 - a.save2)
  const reviewers = { dist: s.reviewer_dist, total: sum(s.reviewer_dist.map(d => d.controls)), threePlus: sum(s.reviewer_dist.filter(d => d.reviewers >= 3).map(d => d.controls)),
    save1: sum(many.map(c => c.save1)), save2: sum(many.map(c => c.save2)) }

  // 3. Overlapping AR reports: today, consolidate to three, or one baselined report with central checks.
  const uses = sum(s.ar_reports.map(r => r.uses))
  const today = s.ar_reports.length * AR.perReport + AR.perUse * uses * 12
  const opt1 = AR.opt1.reports * AR.perReport + AR.opt1.perUse * uses * 12
  const opt2 = AR.opt2.monitoring + AR.opt2.perUse * uses * 12
  const options = [
    { option: 'Today', reports: s.ar_reports.length, oneOff: 0, yearly: today, saving: 0, net3: 0 },
    { option: 'Option 1: consolidate to 3 reports', reports: AR.opt1.reports, oneOff: AR.opt1.reports * AR.opt1.oneOffEach, yearly: opt1, saving: today - opt1, net3: 3 * (today - opt1) - AR.opt1.reports * AR.opt1.oneOffEach },
    { option: 'Option 2: one baselined report, central checks', reports: 1, oneOff: AR.opt2.oneOff, yearly: opt2, saving: today - opt2, net3: 3 * (today - opt2) - AR.opt2.oneOff }
  ].map(o => ({ ...o, yearly: r1(o.yearly), saving: r1(o.saving), net3: r1(o.net3) }))
  const ar = { fields: s.ar_fields, reports: s.ar_reports.map(r => ({ id: r.id, name: r.name, fields: r.fields, uses: r.uses })), options,
    // How many reports carry each field: most repeat the same core.
    fieldCounts: s.ar_fields.map((f, i) => ({ field: f, n: s.ar_reports.filter(r => r.fields.includes(i)).length })) }

  const headline = { standardise: std.current - std.standard, centralise: std.current - std.central, reviewers: reviewers.save1, ar: Math.max(...options.map(o => o.saving)) }
  return { families, std, many, byProcess, reviewers, ar, headline, total: headline.standardise + headline.reviewers + headline.ar }
}

export function risk (s: Sample = SAMPLE) {
  const people = (rows: Sample['workload_prep'], role: 'Preparer' | 'Reviewer') => rows.map(p => {
    const peak = Math.max(...p.months)
    return { person: p.person, role, months: p.months, peak, peakMonth: p.months.indexOf(peak), over: p.months.filter(v => v > LIMIT).length, excess: sum(p.months.map(v => Math.max(0, v - LIMIT))) }
  }).sort((a, b) => b.peak - a.peak)
  const prep = people(s.workload_prep, 'Preparer'); const rev = people(s.workload_rev, 'Reviewer')
  const all = [...rev, ...prep]
  const byMonth = Array.from({ length: 12 }, (_, m) => ({ month: m, total: sum(all.map(p => p.months[m])), over: all.filter(p => p.months[m] > LIMIT).length }))
  const busiest = byMonth.reduce((a, b) => b.total > a.total ? b : a)
  const workload = { prep, rev, byMonth, busiest, reviewersOver: rev.filter(p => p.over).length, preparersOver: prep.filter(p => p.over).length,
    excess: sum(all.map(p => p.excess)), peopleOver: all.filter(p => p.over).length }

  const single = s.risks.filter(r => r.controls === 1)
  const judgement = s.judgement.map(j => ({ ...j, flag: j.judgement >= 4 && j.skill >= 0 && j.skill <= 2 })).sort((a, b) => Number(b.flag) - Number(a.flag) || b.judgement - a.judgement || a.skill - b.skill)
  return { workload, risks: s.risks, single, judgement, flagged: judgement.filter(j => j.flag).length }
}
