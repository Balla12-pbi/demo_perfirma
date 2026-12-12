// A key report's and AI use's full record: the controls named on each field, the fields
// table, and the data flow drawn from them.
import { describe, expect, it } from 'vitest'
import { fieldRows, flowColumns, flowLayout, parseControls, FLOW } from '@/lib/domain/keyRecord'

describe('the controls over a field', () => {
  it('reads a reference and what it does, one per line or after a semicolon', () => {
    expect(parseControls('GL-02 new GL accounts approved by controller; ITGC ERP access and change management\nBaseline: report logic tested Mar 2025'))
      .toEqual([{ id: 'GL-02', text: 'new GL accounts approved by controller' }, { id: 'ITGC', text: 'ERP access and change management' }, { id: 'Baseline', text: 'report logic tested Mar 2025' }])
  })
  it('keeps a sentence with no reference as it is', () => {
    expect(parseControls('Checked by the controller each month')).toEqual([{ id: '', text: 'Checked by the controller each month' }])
    expect(parseControls(undefined)).toEqual([])
  })
})

const report = { technical_name: 'ZFGL_CASH_BAL_01', report_type: 'customised', baselined: true, last_modified: '2025-03-14', itgc_in_scope: true,
  data_fields: [
    { field: 'Account number', key: true, type: 'raw', source: 'GL_ACCOUNTS', controls: 'GL-02 accounts approved' },
    { field: 'Closing balance', key: true, type: 'calculated', definition: 'opening + activity', source: 'GL_BALANCES' },
    { field: 'Run date and parameters', key: true, type: 'system', source: 'Report header' },
    { field: 'FX rate', key: false, type: 'raw', source: 'FX_RATES', system: 'Rate provider feed', external: true }] }

describe('a report’s fields and data flow', () => {
  const rows = fieldRows('report', report, 'ERP (finance)')
  it('gives each field its kind, table, system and whether it comes from outside', () => {
    expect(rows.map(r => [r.name, r.kind, r.system, r.external])).toEqual([
      ['Account number', 'Raw', 'ERP (finance)', false], ['Closing balance', 'Calculated', 'ERP (finance)', false],
      ['Run date and parameters', 'System', '', false], ['FX rate', 'Raw', 'Rate provider feed', true]])
  })
  it('traces key fields to tables, the system and the report, with run-time items dashed', () => {
    const cols = flowColumns('report', report, { fields: rows, system: 'ERP (finance)', systemItgc: true, systemHosting: 'on_premise', name: 'GL balances', controls: [] })
    expect(cols.map(c => c.nodes.map(n => n.title))).toEqual([['Account number', 'Closing balance', 'Run date and parameters'], ['GL_ACCOUNTS', 'GL_BALANCES', 'Report header'], ['ERP (finance)'], ['ZFGL_CASH_BAL_01']])
    expect(cols[0].nodes[2].dashed).toBe(true)
    expect(cols[1].nodes[2]).toMatchObject({ dashed: true, sub: 'Created at run time' })
    expect(cols[3].nodes[0]).toMatchObject({ strong: true, sub: 'Customised · baselined Mar 2025' })
  })
  it('lays the columns out side by side, each centred, with an arrow into every node of the next', () => {
    const cols = flowColumns('report', report, { fields: rows, system: 'ERP (finance)', systemItgc: true, name: 'x', controls: [] })
    const f = flowLayout(cols)
    expect(f.width).toBe(4 * FLOW.W + 3 * FLOW.GAP)
    expect(f.cols[2].nodes[0].y).toBe(f.cols[0].nodes[1].y)
    expect(f.links.filter(l => l.arrow)).toHaveLength(3 + 1 + 1)
  })
})

describe('an AI use’s items', () => {
  it('uses its items when it has them, or else its input and output lines', () => {
    expect(fieldRows('ai_use', { data_fields: [{ field: 'Bank lines', key: true, type: 'input', source: 'BANK_FEED', external: true }] }, null)[0]).toMatchObject({ kind: 'Input', external: true })
    expect(fieldRows('ai_use', { inputs: 'Bank lines\nGL open items', outputs: 'Proposed match' }, null).map(r => r.kind)).toEqual(['Input', 'Input', 'Output'])
  })
  it('flows from inputs through the agent to the controls the operator performs', () => {
    const fields = fieldRows('ai_use', { inputs: 'Bank lines', outputs: 'Proposed match' }, null)
    const cols = flowColumns('ai_use', { model: 'Model X', version: '3.2' }, { fields, system: null, systemItgc: false, name: 'Cash matching', controls: [{ ref: 'TR-01', name: 'Bank reconciliation' }] })
    expect(cols.map(c => c.head)).toEqual(['Inputs (read-only)', 'Agent', 'Suggestions', 'Operator decides'])
    expect(cols[1].nodes[0].sub).toBe('Model X · version 3.2')
    expect(cols[3].nodes[0].title).toBe('TR-01')
  })
})
