// The analytics hub: efficiency and risk worked out under the stated assumptions, data
// integrity grouped by what goes wrong, and scenarios traced through the inventories.
import { describe, expect, it } from 'vitest'
import { efficiency, risk, AR } from '@/lib/domain/analyticsLenses'
import { SAMPLE } from '@/lib/domain/analyticsSample'
import { categoryOf, findingHref, integrityView } from '@/lib/domain/integrityView'
import { CHECKS } from '@/lib/domain/integrity'
import { examples, subjectOf, trace, type ScenData } from '@/lib/domain/scenario'

describe('efficiency', () => {
  const e = efficiency()
  it('standardising never adds hours, and centralising saves at least as much', () => {
    for (const f of e.families) { expect(f.standard).toBeLessThanOrEqual(f.current); expect(f.central).toBeLessThanOrEqual(f.standard) }
    const j = SAMPLE.families[0]; const by = (h: number) => j.controls.reduce((a, c) => a + Math.min(c.hours, h) * j.occ, 0)
    expect(e.families[0].standard).toBe(by(j.std_hours))
  })
  it('keeps at least one reviewer when removing two', () => {
    for (const c of e.many) expect(c.save2).toBeLessThanOrEqual((c.reviewers - 1) * c.hours * c.occ)
  })
  it('costs the AR options as stated', () => {
    const uses = SAMPLE.ar_reports.reduce((a, r) => a + r.uses, 0)
    expect(e.ar.options[0].yearly).toBeCloseTo(SAMPLE.ar_reports.length * AR.perReport + AR.perUse * uses * 12, 1)
    expect(e.ar.options[2].net3).toBeCloseTo(3 * e.ar.options[2].saving - AR.opt2.oneOff, 1)
    expect(e.total).toBe(e.headline.standardise + e.headline.reviewers + e.headline.ar)
  })
})

describe('risk', () => {
  const r = risk()
  it('counts people over 10 in any month, and the occurrences above it', () => {
    const over = [...SAMPLE.workload_prep, ...SAMPLE.workload_rev].filter(p => p.months.some(v => v > 10)).length
    expect(r.workload.peopleOver).toBe(over)
    expect(r.workload.excess).toBe([...SAMPLE.workload_prep, ...SAMPLE.workload_rev].flatMap(p => p.months).reduce((a, v) => a + Math.max(0, v - 10), 0))
  })
  it('flags high judgement with low skills, and risks with one control', () => {
    expect(r.judgement.filter(j => j.flag).every(j => j.judgement >= 4 && j.skill <= 2)).toBe(true)
    expect(r.single.map(x => x.id)).toEqual(['R-03', 'R-04', 'R-07', 'R-12'])
  })
})

describe('data integrity', () => {
  it('puts every check in a category, and links each record to where it is fixed', () => {
    expect(categoryOf('rcm.owner_left')).toBe('people'); expect(categoryOf('vendor.soc_out_of_date')).toBe('itgc'); expect(categoryOf('structure.no_segment')).toBe('master')
    expect(findingHref({ record_type: 'controls', record_id: 'x' })).toBe('/control/x')
    expect(findingHref({ record_type: 'flowcharts', record_id: 'f' })).toBe('/chart/f')
    expect(findingHref({ record_type: 'people', record_id: 'p' })).toBe('/master_data')
  })
  it('counts by category and severity', () => {
    const f = (code: string, sev: 'blocking' | 'warning', id: string) => ({ check_code: code, domain: '', severity: sev, record_type: 'controls', record_id: id, record_label: id, message: '', fingerprint: code + id })
    const v = integrityView([f('rcm.owner_left', 'warning', 'a'), f('rcm.owner_left', 'warning', 'b'), f('rcm.preparer_is_reviewer', 'blocking', 'a')], CHECKS, 0)
    expect(v.total).toBe(3); expect(v.blocking).toBe(1); expect(v.records).toBe(2); expect(v.failing).toBe(2)
    expect(v.categories.find(c => c.key === 'people')!.n).toBe(2); expect(v.categories.find(c => c.key === 'policy')!.blocking).toBe(1)
    expect(v.rows[0].code).toBe('rcm.owner_left')
  })
})

describe('scenarios', () => {
  const c = (id: string, ref: string, ownerId: string | null, key = true, risk = 'R-' + ref) => ({ id, ref, name: ref, key, owner: ownerId ? 'Owner ' + ownerId : null, ownerId, risk, process: 'OTC', systemId: null })
  const d: ScenData = {
    controls: [c('c1', 'CON-01', 'p1'), c('c2', 'CON-02', 'p1'), c('c6', 'CON-06', 'p2'), c('c9', 'CON-09', 'p2', false)],
    systems: [{ id: 's1', ref: 'SYS-SAP', name: 'SAP S/4HANA', itgc: true, serviceOrgId: null }, { id: 's2', ref: 'SYS-BL', name: 'BlackLine', itgc: true, serviceOrgId: 'v1' }],
    reports: [{ id: 'r1', ref: 'RPT-C16', name: 'GL account balance', systemId: 's1' }], ai: [{ id: 'a1', ref: 'AI-01', name: 'Credit note review agent', systemId: 's1' }],
    bots: [], automated: [], interfaces: [], serviceOrgs: [{ id: 'v1', ref: 'VEN-BL', name: 'BlackLine Inc', soc: null, socEnd: null }], cuecs: [],
    deps: [{ control_id: 'c1', kind: 'system', target_id: 's1' }, { control_id: 'c6', kind: 'report', target_id: 'r1' }, { control_id: 'c2', kind: 'ai_use', target_id: 'a1' }, { control_id: 'c9', kind: 'system', target_id: 's2' }],
    people: [{ id: 'p1', ref: '', name: 'James Holloway' }, { id: 'p2', ref: '', name: 'Sofia Martins' }], roles: [{ control_id: 'c9', role: 'reviewer', person_id: 'p1' }]
  }
  it('traces a system through its reports and AI to the controls', () => {
    const t = trace(d, 'system', 's1')!
    expect(t.direct.map(x => x.ref)).toEqual(['CON-01'])
    expect(t.indirect.map(x => `${x.control.ref} via ${x.via}`)).toEqual(['CON-06 via RPT-C16', 'CON-02 via AI-01'])
    expect(t.headline).toBe('3 controls affected (3 key), 2 IT dependencies involved.')
  })
  it('traces a service organisation through the systems it runs, and an owner leaving', () => {
    expect(trace(d, 'service_org', 'v1')!.indirect.map(x => x.control.ref)).toEqual(['CON-09'])
    const p = trace(d, 'person', 'p1')!
    expect(p.direct.map(x => x.ref)).toEqual(['CON-01', 'CON-02']); expect(p.indirect.map(x => `${x.control.ref} ${x.via}`)).toEqual(['CON-09 reviews'])
  })
  it('finds what a question is about, preferring the longest match', () => {
    expect(subjectOf(d, 'What if SAP S/4HANA fails at month end?')).toEqual({ kind: 'system', id: 's1' })
    expect(subjectOf(d, 'BlackLine Inc has no SOC report')).toEqual({ kind: 'service_org', id: 'v1' })
    expect(subjectOf(d, 'What if RPT-C16 is wrong?')).toEqual({ kind: 'report', id: 'r1' })
    expect(subjectOf(d, 'Holloway is leaving')).toEqual({ kind: 'person', id: 'p1' })
    expect(subjectOf(d, 'What about our new pricing policy?')).toBeNull()
    expect(examples(d)[0]).toBe('What if SAP S/4HANA fails at month end?')
  })
})
