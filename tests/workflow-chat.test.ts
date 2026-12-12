// The workflow conversation's new questions: the right document, where the control sits,
// GuideMate's guides, the company's policy, a good example and the report it runs.
import { describe, expect, it } from 'vitest'
import { draftFromRcm, newStep } from '@/lib/domain/controlWorkflow'
import { placeInFlow, exampleGraph } from '@/lib/domain/flowchart'
import { acceptOffered, labelFor, setAns, type GAnswers } from '@/lib/domain/guided'
import { docMatches, extractLine, questions, suggestGuides, toContent, type WfData } from '@/lib/domain/workflowGuided'

const ctl = { control_ref: 'CON-06', name: 'AR sub-ledger to general ledger reconciliation', description: 'Monthly the AR accountant reconciles the receivables sub-ledger to the general ledger and investigates differences.' }
const refs = ['CON-01', 'CON-02', 'CON-06', 'CON-16']

describe('checking a document is about the control', () => {
  it('accepts one that names it, or talks about what it does', () => {
    expect(docMatches('Step 4: CON-06 the AR accountant reconciles…', ctl, refs).ok).toBe(true)
    expect(docMatches('Each month the receivables sub-ledger is reconciled to the general ledger and differences investigated by accountants.', ctl, refs).ok).toBe(true)
  })
  it('flags one about another control, telling CON-06 from CON-16', () => {
    const m = docMatches('CON-02: the AI agent matches shipments to invoices.', ctl, refs)
    expect(m).toEqual({ ok: false, why: 'It names CON-02, not CON-06.' })
    expect(docMatches('CON-16 covers credit notes.', ctl, refs).ok).toBe(false)
  })
  it('flags one that hardly mentions what the control is about', () => {
    expect(docMatches('The warehouse picks the order, packs it and books the courier for delivery to the customer site.', ctl, refs).ok).toBe(false)
  })
})

describe('where a control sits in a flowchart', () => {
  it('names its step, its team, and the steps around it', () => {
    expect(placeInFlow(exampleGraph(), 'otc-01')).toEqual({ at: 'Invoice raised and revenue recorded', team: 'Finance', before: ['Within the credit limit?'], after: [] })
    expect(placeInFlow(exampleGraph(), 'NOPE')).toBeNull()
  })
})

describe('GuideMate’s guides for a control', () => {
  it('points to each report and AI agent it relies on, then the basics', () => {
    const g = suggestGuides({ nature: 'it_dependent' }, [{ kind: 'report', target_id: 'r1', ref: 'RPT-07', name: 'Aged debtors' }, { kind: 'ai_use', target_id: 'a1', ref: 'AI-02', name: 'Cash matcher' }], [])
    expect(g.map(x => x.path)).toEqual(['/guide/report/r1', '/guide/ai/a1', '/guide/basics#ipe', '/guide/basics#evidence', '/guide/basics#ai', '/guide/basics#itgc'])
  })
})

describe('the new answers', () => {
  const steps = [newStep({ title: 'Run the aged debtors report', category: 'Report extraction' }), newStep({ title: 'Review and sign', role: 'reviewer', category: 'Independent review and approval' })]
  const d: WfData = {
    control: { control_ref: 'CON-06', name: ctl.name, description: ctl.description, objective: null, risk_description: 'AR misstated', sub_process: 'Accounts receivable', threshold_note: null, uses_threshold: false, uses_reports: true,
      confirmed_at: null, owner: 'Ama', owner_person_id: 'p1', key_control: true },
    content: { ...draftFromRcm({ name: ctl.name, description: 'x', risk_description: 'y', frequency: 'monthly' }, 'SAP'), steps, example: false },
    documents: [], people: [{ id: 'p1', name: 'Ama' }, { id: 'p2', name: 'Kofi' }], me: { id: 'p2', name: 'Kofi' }, reviewer_person_id: null,
    reports: [{ id: '8d1b1a8e-1111-4111-8111-111111111111', ref: 'RPT-07', name: 'Aged debtors' }],
    guides: [{ url: 'https://app.example/app/o/guide/basics#ipe', title: 'What a report, or IPE, is', why: 'basics' }],
    place: { chart: 'Order to cash', at: 'Reconcile AR', team: 'Accounts Receivable', before: ['Post cash receipts'], after: ['Month-end close'] }
  }
  const qs = questions(d)
  const ans = (a: GAnswers, id: string, v: unknown) => setAns(qs, a, id, { v, l: labelFor(qs.find(q => q.id === id)!, v) })
  it('ask where it sits, from the flowchart, and about guides, policy, good example and the report', () => {
    expect(qs.find(q => q.id === 'before')?.draft).toBe('Post cash receipts')
    expect(qs.find(q => q.id === 'before')?.src?.label).toBe('From the flowchart')
    expect(['plain', 'after', 'guides', 'policy', 'good', 'goodLink', 'report'].every(id => qs.some(q => q.id === id))).toBe(true)
  })
  it('write them into the workflow, and say what changes on the report record', () => {
    let a = acceptOffered(qs)
    a = ans(a, 'policy', 'https://intranet.example/policies/bs-recs'); a = ans(a, 'goodLink', 'https://drive.example/oct-rec')
    a = ans(a, 'report', { report_id: '8d1b1a8e-1111-4111-8111-111111111111', technical_name: 'FBL5N', parameters: 'Company code 1000, open items at period end', fields: ['Customer', 'Amount'], pdf: true, total: true, count: false })
    const { content, report } = toContent(d, qs, a)
    expect(content.before).toBe('Post cash receipts'); expect(content.after).toBe('Month-end close')
    expect(content.policies).toEqual([{ label: 'Company policy', url: 'https://intranet.example/policies/bs-recs' }])
    expect(content.guides.map(g => g.url)).toEqual(['https://app.example/app/o/guide/basics#ipe'])
    expect(content.good.examples[0].url).toBe('https://drive.example/oct-rec')
    expect(content.steps[0].report).toMatchObject({ technical_name: 'FBL5N', parameters: 'Company code 1000, open items at period end', fields: ['Customer', 'Amount'], extract: 'Extracted to PDF · total amount visible · no row count on screen' })
    expect(content.steps[0].report_id).toBe('8d1b1a8e-1111-4111-8111-111111111111')
    expect(report).toEqual({ id: '8d1b1a8e-1111-4111-8111-111111111111', values: { parameters: 'Company code 1000, open items at period end', technical_name: 'FBL5N', extract_pdf: true, total_visible: true, row_count_visible: false, data_fields: [{ field: 'Customer', key: true }, { field: 'Amount', key: true }] } })
    expect(extractLine({ pdf: null, total: null, count: null })).toBe('')
  })
})
