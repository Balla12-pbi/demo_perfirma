import { describe, expect, it } from 'vitest'
import { againstMatrix, filingOf, lineItem, listedFslis, readFiling, statementLines } from '@/lib/import/filedFslis'

// How a filing's statements read once their text is taken out of the PDF: one line per row.
const FILING = `UNITED STATES SECURITIES AND EXCHANGE COMMISSION
FORM 20-F
Example Retail Group plc
Contents
Consolidated balance sheet 112
Consolidated income statement 113
Consolidated statement of cash flows 115
Independent auditor's report
We have audited the consolidated balance sheet, the consolidated income statement and the notes.
Consolidated income statement
For the year ended 31 December 2025
Notes 2025 £m 2024 £m
Revenue 3 4,812 4,506
Cost of sales (3,101) (2,944)
Gross profit 1,711 1,562
Selling, general & administrative expenses (1,020) (968)
Impairment charges 12 (14) —
Operating profit 677 594
Interest income / expense 7 (41) (38)
Profit before tax 636 556
Income tax expense 8 (159) (139)
Profit for the year 477 417
Basic earnings per share (pence) 21 47.7 41.7
Consolidated balance sheet
As at 31 December 2025
Notes 2025 £m 2024 £m
Non-current assets
Goodwill 10 812 812
Intangible assets, net 11 204 188
Property, plant & equipment, net 12 1,406 1,377
Right-of-use assets 13 655 690
Current assets
Inventory, net 14 733 701
Accounts receivable, net 15 388 352
Cash & cash equivalents 16 291 245
Assets held for sale 17 22 —
Total assets 4,511 4,365
Current liabilities
Accounts payable (612) (580)
Lease liabilities 13 (702) (731)
Net assets 2,140 1,980
Equity 2,140 1,980
Consolidated statement of cash flows
Cash generated from operations 801 744
Notes to the consolidated financial statements
1 Revenue 4,812 4,506`

describe('the FSLIs as filed, read from the filing', () => {
  it('knows the filing from its cover', () => {
    expect(filingOf(FILING)).toBe('20-F')
    expect(filingOf('ANNUAL REPORT ON FORM 10-K for the fiscal year')).toBe('10-K')
    expect(filingOf('Annual Report and Accounts 2025')).toBe('annual_report')
  })

  it('reads a line item and its amounts, without the notes column', () => {
    expect(lineItem('Intangible assets, net 11 204 188')?.label).toBe('Intangible assets, net')
    expect(lineItem('Cost of sales (3,101) (2,944)')?.label).toBe('Cost of sales')
    expect(lineItem('Assets held for sale 17 22 —')?.label).toBe('Assets held for sale')
    expect(lineItem('Non-current assets')).toBeNull()
    expect(lineItem('Notes 2025 £m 2024 £m')).toBeNull()
    expect(lineItem('Basic earnings per share (pence) 21 47.7 41.7')).toBeNull()
  })

  it('takes the statements themselves, not the contents page or the cash flow statement', () => {
    const got = statementLines(FILING.split('\n'))
    const bs = got.filter(x => x.statement === 'balance_sheet').map(x => x.name)
    const is = got.filter(x => x.statement === 'income').map(x => x.name)
    expect(bs).toEqual(['Goodwill', 'Intangible assets, net', 'Property, plant & equipment, net', 'Right-of-use assets', 'Inventory, net', 'Accounts receivable, net',
      'Cash & cash equivalents', 'Assets held for sale', 'Total assets', 'Accounts payable', 'Lease liabilities', 'Net assets', 'Equity'])
    expect(is).toEqual(['Revenue', 'Cost of sales', 'Gross profit', 'Selling, general & administrative expenses', 'Impairment charges', 'Operating profit',
      'Interest income / expense', 'Profit before tax', 'Income tax expense', 'Profit for the year'])
    expect(got.find(x => x.name === 'Cash generated from operations')).toBeUndefined()
    expect(got.filter(x => x.total).map(x => x.name)).toEqual(['Total assets', 'Net assets', 'Gross profit', 'Operating profit', 'Profit before tax', 'Profit for the year'])
  })

  it('checks what it found against the matrix, both ways', () => {
    const matrix = ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Inventory, net (incl. reserves)', 'Goodwill', 'Revenue', 'Short-term investments']
    const r = readFiling({ text: FILING }, matrix)
    expect(r.filing).toBe('20-F')
    const m = Object.fromEntries(r.found.map(x => [x.name, x.matrix]))
    expect(m['Accounts receivable, net']).toBe('Accounts receivable, net (incl. allowance)')
    expect(m['Inventory, net']).toBe('Inventory, net (incl. reserves)')
    expect(m['Assets held for sale']).toBeNull()
    expect(r.notFiled).toEqual(['Short-term investments'])
  })

  it('leaves out what is already filed, but still counts it against the matrix', () => {
    const r = readFiling({ text: FILING }, ['Goodwill', 'Short-term investments'], ['GOODWILL'])
    expect(r.found.some(x => x.name === 'Goodwill')).toBe(false)
    expect(r.notFiled).toEqual(['Short-term investments'])
  })

  it('reads a spreadsheet that already lists them, with its filing', () => {
    const rows = [['FSLI', 'Filing'], ['Cash & cash equivalents', '20-F'], ['Revenue', '20-F'], ['', '']]
    expect(listedFslis(rows)).toEqual({ names: ['Cash & cash equivalents', 'Revenue'], filing: '20-F' })
    const r = readFiling({ rows }, ['Revenue'])
    expect(r.from).toBe('list'); expect(r.filing).toBe('20-F'); expect(r.found.map(x => x.matrix)).toEqual([null, 'Revenue'])
  })

  it('matches close names only', () => {
    expect(againstMatrix(['Accounts payable', 'Deferred revenue'], ['Accounts payable', 'Accrued liabilities']).match).toEqual(['Accounts payable', null])
  })
})
