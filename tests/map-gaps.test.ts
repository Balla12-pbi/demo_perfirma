// The platform map's rules, built: every IT dependency and AI use links to a control and an IT system;
// input data is drafted from the records the controls rely on; a flowchart can be drawn from the records.
import { describe, expect, it } from 'vitest'
import { runChecks } from '@/lib/domain/integrity'
import { draftDatasets, sourcesFrom } from '@/lib/domain/inputData'
import { draftToGraph, recordsToDraft } from '@/lib/domain/flowDraft'
import { company } from './fixtures'

const prep = { status: 'draft' as const, approved_at: null, sod_waived: false }

describe('each record links to a control and an IT system', () => {
  const d = company({
    systems: [{ id: 's1', ref: 'SYS-1', name: 'ERP', owner_person_id: 'u1', itgc_in_scope: true, ...prep } as any],
    dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }, { control_id: 'c1', kind: 'ai_use', target_id: 'ai1' }, { control_id: 'c1', kind: 'bot', target_id: 'b1' }],
    reports: [{ id: 'r1', ref: 'RPT-1', name: 'Aged debt', system_id: 's1', key_report: true, ca_procedure: 'x', ...prep }, { id: 'r2', ref: 'RPT-2', name: 'Unused', system_id: 's1', key_report: false, ca_procedure: null, ...prep }] as any,
    bots: [{ id: 'b1', ref: 'BOT-1', name: 'Matcher', system_id: null, ...prep }, { id: 'b2', ref: 'BOT-2', name: 'Spare', system_id: 's1', ...prep }] as any,
    aiUses: [{ id: 'ai1', ref: 'AI-1', name: 'Reader', owner_person_id: 'u1', documentation_url: 'x', system_id: 's1', ...prep }, { id: 'ai2', ref: 'AI-2', name: 'Lonely', owner_person_id: 'u1', documentation_url: 'x', system_id: null, ...prep }] as any,
    interfaces: [{ id: 'i1', ref: 'IF-1', name: 'Feed', source_system_id: 's1', target_system_id: null, control_id: 'c1', ...prep }] as any,
    automatedControls: [{ id: 'ac1', ref: 'AC-1', control_id: null, system_id: 's1', ...prep }] as any,
    datasets: [{ id: 'd1', ref: 'DS-1', name: 'Bot data', kind: 'ai_input', source_id: 'ai2', owner_person_id: 'u1', ...prep }] as any
  })
  const f = runChecks(d); const of = (code: string) => f.filter(x => x.check_code === code).map(x => x.record_label)
  it('finds what is missing, and only that', () => {
    expect(of('it.report_without_control')).toEqual(['RPT-2'])
    expect(of('it.bot_unlinked')).toEqual(['BOT-1', 'BOT-2'])
    expect(f.find(x => x.record_label === 'BOT-1' && x.check_code === 'it.bot_unlinked')!.message).toMatch(/an IT system/)
    expect(f.find(x => x.record_label === 'BOT-2' && x.check_code === 'it.bot_unlinked')!.message).toMatch(/a control/)
    expect(of('ai.unlinked')).toEqual(['AI-2'])
    expect(of('it.interface_without_system')).toEqual(['IF-1'])
    expect(of('it.automated_without_control')).toEqual(['AC-1'])
    expect(of('data.no_system')).toEqual(['DS-1'])
  })
})

describe('input data drafted from the records', () => {
  const src = sourcesFrom({
    dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }, { control_id: 'c2', kind: 'report', target_id: 'r1' }, { control_id: 'c1', kind: 'ai_use', target_id: 'ai1' }],
    reports: [{ id: 'r1', ref: 'RPT-1', name: 'Aged debt', status: 'draft', system_id: 's1', business_owner_person_id: 'u1' }, { id: 'r2', ref: 'RPT-2', name: 'Unused', status: 'draft', system_id: 's1' }],
    interfaces: [{ id: 'i1', ref: 'IF-1', name: 'Feed', status: 'draft', control_id: 'c3', source_system_id: 's2', target_system_id: 's1' }],
    automatedControls: [{ id: 'ac1', ref: 'AC-1', status: 'archived', control_id: 'c2', system_id: 's1' }],
    aiUses: [{ id: 'ai1', ref: 'AI-1', name: 'Reader', status: 'draft', system_id: null, owner_person_id: 'u2' }]
  })
  it('takes each record a control relies on, with its controls, owner and system', () => {
    expect(src.map(s => s.ref)).toEqual(['RPT-1', 'IF-1', 'AI-1'])
    expect(src[0]).toMatchObject({ kind: 'ipe', controls: ['c1', 'c2'], owner: 'u1', system: 's1' })
    expect(src[1]).toMatchObject({ kind: 'interface', controls: ['c3'], system: 's2' })
  })
  it('drafts one dataset for each, skipping those that already have one, with free references', () => {
    const out = draftDatasets(src, [{ ref: 'DS-RPT-1', source_id: 'other' }, { ref: 'X', source_id: 'i1' }])
    expect(out.map(x => [x.ref, x.name, x.kind])).toEqual([['DS-RPT-1-2', 'Aged debt: report output', 'ipe'], ['DS-AI-1', 'Reader: data it reads', 'ai_input']])
  })
})

describe('a flowchart drawn from the records', () => {
  const draft = recordsToDraft('Procure to pay', [
    { ref: 'P2P-10', name: 'Payment run', team: 'Accounts payable', systems: ['SYS-1'], reports: [], ai: ['AI-1'], interfaces: ['IF-1'], vendors: [], workflowSteps: 5 },
    { ref: 'P2P-2', name: 'Three-way match', team: null, risk_ref: 'R-2', systems: ['SYS-1'], reports: ['RPT-1'], ai: [], interfaces: [], vendors: ['V-1'] }])
  it('puts the controls in RCM order, a lane per team, with what each relies on', () => {
    expect(draft.lanes).toEqual(['No team named', 'Accounts payable'])
    expect(draft.steps.map(s => s.text)).toEqual(['Start: Procure to pay', 'Three-way match', 'Payment run (5 steps in its workflow)', 'End'])
    expect(draft.unclear[0]).toMatch(/P2P-2 has no team/)
    const { graph, summary } = draftToGraph(draft, { controls: [{ ref: 'P2P-2', name: 'Three-way match', risk_ref: 'R-2', risk_description: 'Paying for goods not received' }, { ref: 'P2P-10', name: 'Payment run' }],
      systems: [{ ref: 'SYS-1', name: 'Oracle' }], reports: [{ ref: 'RPT-1', name: 'GRNI' }], ai: [{ ref: 'AI-1', name: 'Invoice reader' }], interfaces: [{ ref: 'IF-1', name: 'Bank file' }], vendors: [{ ref: 'V-1', name: 'ReconCloud' }] })
    expect(summary.controls).toEqual(['P2P-2', 'P2P-10'])
    const kinds = graph.nodes.map(n => `${n.kind}:${n.ref ?? ''}`)
    for (const k of ['control:P2P-2', 'risk:R-2', 'system:SYS-1', 'report:RPT-1', 'vendor:V-1', 'interface:IF-1', 'ai:AI-1']) expect(kinds).toContain(k)
    expect(graph.nodes.find(n => n.kind === 'risk')!.label).toBe('Paying for goods not received')
  })
})
