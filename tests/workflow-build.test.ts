import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { accessFromLine, accessLine, ContentSchema, draftFromRcm, SKILLSETS, suggestSkillset } from '@/lib/domain/controlWorkflow'
import { docxText } from '@/lib/server/docText'

describe('suggested skillset', () => {
  it('comes from the process first', () => {
    expect(suggestSkillset({ process: 'Procure-to-Pay', name: 'Supplier bank detail change review' }).skill).toBe('Accounts payable specialist')
    expect(suggestSkillset({ process: 'Order to cash', name: 'AR reconciliation' }).skill).toBe('Accounts receivable and credit control')
    expect(suggestSkillset({ process: 'Payroll', name: 'Monthly payroll review' }).skill).toBe('Payroll specialist')
  })
  it('falls back to the control name, then to the kind of steps', () => {
    expect(suggestSkillset({ process: null, name: 'Quarterly impairment assessment' }).skill).toBe('Finance manager (review and judgement)')
    expect(suggestSkillset({ name: 'Monthly check' }, [{ category: 'Report extraction' }, { category: 'Completeness and accuracy check' }]).skill).toBe('ERP and reporting analyst')
    expect(suggestSkillset({ name: 'Monthly check' }).skill).toBe('General ledger accountant')
  })
  it('always suggests something on the list', () => {
    for (const name of ['Bank reconciliation', 'VAT return review', 'User access review', 'Consolidation journals', 'Anything']) expect(SKILLSETS).toContain(suggestSkillset({ name }).skill)
  })
})

describe('access needed', () => {
  it('reads a line written before access was structured', () => {
    expect(accessFromLine('SAP: run the report the control uses')).toEqual({ system: 'SAP', level: 'run_reports', who: 'both' })
    expect(accessFromLine('Evidence folder: edit (preparer)')).toEqual({ system: 'Evidence folder', level: 'edit', who: 'preparer' })
    expect(accessFromLine('BlackLine')).toEqual({ system: 'BlackLine', level: 'view', who: 'both' })
  })
  it('writes a line people read', () => {
    expect(accessLine({ system: 'SAP', level: 'approve', who: 'reviewer' })).toBe('SAP: approve (reviewer)')
  })
  it('is drafted structured, and old content without it still parses', () => {
    const d = draftFromRcm({ name: 'X', description: 'D', risk_description: null, frequency: 'monthly', nature: 'manual' }, 'SAP')
    expect(d.access.needs.map(n => n.system)).toEqual(['SAP', 'SAP', 'Evidence folder'])
    expect(ContentSchema.parse({ access: { items: ['SAP: view'], request: null } }).access.needs).toEqual([])
  })
})

describe('Word files', () => {
  it('give their paragraphs, with list items marked as steps', () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>Monthly review</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Run the report &amp; save it</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>Check each item</w:t></w:r></w:p></w:body></w:document>'
    const zip = XLSX.CFB.utils.cfb_new()
    XLSX.CFB.utils.cfb_add(zip, 'word/document.xml', Buffer.from(xml))
    const buf = Buffer.from(XLSX.CFB.write(zip, { fileType: 'zip', type: 'buffer' }) as any)
    expect(docxText(buf)).toBe('Monthly review\n- Run the report & save it\n- Check each item')
  })
})
