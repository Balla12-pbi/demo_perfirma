// The first-line view's flowcharts, IT landscape and tasks: what is shown to a control
// owner and their team, and what is waiting on whom.
import { describe, expect, it } from 'vitest'
import { myFlowcharts, myLandscape, myTasks, type Who } from '@/lib/domain/firstLineViews'

// James manages Ben; Ben's team is Accounts Receivable, James's is Consumer Finance.
const who: Who = { me: 'james', team: ['ben'], myTeams: ['Consumer Finance'], teamTeams: ['Accounts Receivable'] }
const controls = [{ id: 'c6', ref: 'CON-06', name: 'AR reconciliation', ownerId: 'james', state: 'waiting' }, { id: 'c5', ref: 'CON-05', name: 'Cash application', ownerId: 'ben', state: 'confirmed' }]
const lanes = [{ id: 'cf', team: 'Consumer finance ' }, { id: 'ar', team: 'Accounts Receivable' }, { id: 'it', team: 'IT' }]
const charts = [
  { id: 'f1', ref: 'FC-1', title: 'Order to cash', status: 'in_review', version: 2, graph: { lanes } },
  { id: 'f2', ref: 'FC-2', title: 'Payroll', status: 'approved', version: 1, graph: { lanes: [{ id: 'hr', team: 'HR' }] } },
  { id: 'f3', ref: 'FC-3', title: 'Old', status: 'archived', version: 1, graph: { lanes } }
]

describe('flowcharts', () => {
  const f = myFlowcharts(who, controls, charts, [{ flowchart_id: 'f1', control_id: 'c6' }, { flowchart_id: 'f2', control_id: 'zz' }],
    [{ flowchart_id: 'f1', lane_id: 'cf', version: 1 }, { flowchart_id: 'f1', lane_id: 'ar', version: 2 }])
  it('shows those with my controls or my team’s lanes, not archived ones or others', () => {
    expect(f.map(x => x.ref)).toEqual(['FC-1'])
    expect(f[0].why).toBe('Control CON-06 · Consumer finance , Accounts Receivable lanes')
  })
  it('counts a sign-off only for the current version, and says whose lane it is', () => {
    expect(f[0].lanes.map(l => [l.id, l.signed, l.whose])).toEqual([['cf', false, 'mine'], ['ar', true, 'team'], ['it', false, null]])
  })
})

describe('the IT landscape', () => {
  const rec = (id: string, x: object = {}) => ({ id, ref: id.toUpperCase(), name: id, status: 'approved', ...x })
  const land = myLandscape(who, controls, {
    system: [rec('sap', { owner_person_id: 'marc' }), rec('bl', { owner_person_id: 'ben' }), rec('crm', {})],
    report: [rec('r1', { business_owner_person_id: 'james' }), rec('r2', { status: 'archived', owner_person_id: 'james' })],
    ai_use: [rec('a1', { owner_person_id: 'james' })]
  }, [{ control_id: 'c6', kind: 'system', target_id: 'sap' }, { control_id: 'c5', kind: 'system', target_id: 'sap' }, { control_id: 'other', kind: 'system', target_id: 'crm' }])
  it('keeps what I or my team own, or my controls use, ranked in that order', () => {
    expect(land.system.map(x => [x.ref, x.relation, x.controls])).toEqual([['BL', 'Your team owns it', []], ['SAP', 'Used in your controls', ['CON-05', 'CON-06']]])
    expect(land.report.map(x => x.relation)).toEqual(['You are its business owner'])
    expect(land.ai_use.map(x => x.relation)).toEqual(['You own it'])
  })
})

describe('tasks', () => {
  const flows = myFlowcharts(who, controls, charts, [{ flowchart_id: 'f1', control_id: 'c6' }], [{ flowchart_id: 'f1', lane_id: 'ar', version: 2 }])
  const t = myTasks(who, {
    controls,
    runs: [{ id: 'r1', control_id: 'c6', period: '2026-10', due_on: '2026-11-06', status: 'open' }, { id: 'r2', control_id: 'c5', period: '2026-10', due_on: '2026-11-06', status: 'prepared' },
      { id: 'r3', control_id: 'c6', period: '2026-09', due_on: '2026-10-07', status: 'reviewed' }],
    controlPeople: [{ control_id: 'c6', role: 'preparer', person_id: 'ben' }, { control_id: 'c5', role: 'reviewer', person_id: 'james' }],
    flowcharts: flows,
    records: [{ kind: 'report', path: '/it-dependencies/reports/r1', rec: { id: 'r1', ref: 'RPT-1', name: 'GL', status: 'draft' } }],
    reviews: [{ kind: 'report', target_id: 'r1', it_owner_person_id: 'marc', it_confirmed_at: '2026-11-01', compliance_confirmed_at: null, business_owner_person_id: 'james', business_confirmed_at: null }],
    deps: [{ control_id: 'c6', kind: 'report', target_id: 'r1', owner_status: 'confirmed' }],
    workflows: [{ control_id: 'c5', status: 'in_review', reviewer_person_id: 'ben' }]
  }, '/app/o')
  const line = (x: typeof t[number]) => `${x.whose}:${x.kind}:${x.ref}`
  it('puts what is waiting on me first, then my team, by due date', () => {
    expect(t.map(line)).toEqual(['mine:review_run:CON-05', 'mine:confirm_control:CON-06', 'mine:sign_lane:FC-1', 'mine:business_record:RPT-1', 'team:prepare_run:CON-06', 'team:review_workflow:CON-05'])
  })
  it('links each to where it is done', () => {
    expect(t.find(x => x.kind === 'sign_lane')!.href).toBe('/app/o/chart/f1')
    expect(t.find(x => x.kind === 'review_run')!.href).toBe('/app/o/controls/runs/r2')
    expect(t.find(x => x.kind === 'business_record')!.href).toBe('/app/o/it-dependencies/reports/r1')
  })
})
