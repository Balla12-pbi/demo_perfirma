// Builds the ABC plc demo as files to upload, in the formats Perfirma's uploads read:
// the same people, teams, entities, controls, systems and reports as `ABC plc demo.sql`.
// Run: node samples/abc/upload/generate.js   (writes the files next to this script)
const XLSX = require('xlsx')
const fs = require('fs')
const path = require('path')
const here = (...p) => path.join(__dirname, ...p)

// The people, controls and reports, read from the demo's own script so the two never differ.
const src = fs.readFileSync(path.join(__dirname, '..', 'generate.js'), 'utf8')
const literal = (start, end) => { const a = src.indexOf(start); const b = src.indexOf(end, a); if (a < 0 || b < 0) throw new Error('not found: ' + start); return new Function('return ' + src.slice(a + start.length, b + 2))() }
const people = literal('const people = ', '\n]')
const C = literal('const C = ', '\n]')
const R = literal('const R = ', '\n]')

function book (file, sheets) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows, widths] of sheets) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, name) }
  XLSX.writeFile(wb, here(file)); console.log('wrote', file)
}
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [120]]
const mail = n => n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@abc.example'

// ── 1. Group structure ──
const ENT = [['ABC', 'ABC plc', 'Group', 'Group functions', 'Europe', 'United Kingdom', ''], ['RUK', 'Retail UK Ltd', 'Consumer', 'UK retail', 'Europe', 'United Kingdom', 'ABC'], ['BEU', 'Brands Europe BV', 'Consumer', 'European brands', 'Europe', 'Netherlands', 'ABC']]
book('01 Group structure.xlsx', [
  readMe('ABC plc – group structure (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Group structure.', 'Three entities: the group company and the two Consumer companies the OTC controls cover, each with its segment, business unit and region. No financial data.']),
  ['Group structure', [['ABC plc – group structure (fictional)'], [], ['Entity code', 'Entity name', 'Segment', 'Business unit', 'Region', 'Country', 'Parent entity'], ...ENT], [12, 26, 12, 18, 10, 18, 14]]
])

// ── 2. FSLI × chart of accounts × business process ──
const PROC = { OTC: 'Order to cash', TRS: 'Treasury & cash management', FCR: 'Financial close & reporting', ELC: 'Entity-level controls', ITGC: 'IT general controls' }
const ACC = [
  ['Cash & cash equivalents', 'Balance sheet', '100000', 'Cash at bank', 'TRS', 'OTC'],
  ['Trade receivables', 'Balance sheet', '140000', 'Trade receivables control', 'OTC', 'FCR'],
  ['Trade receivables', 'Balance sheet', '141000', 'Allowance for doubtful debts', 'OTC', ''],
  ['Accrued liabilities', 'Balance sheet', '240000', 'Rebate and promotional accruals', 'OTC', 'FCR'],
  ['Revenue', 'Income statement', '400000', 'Sales revenue', 'OTC', ''],
  ['Revenue', 'Income statement', '410000', 'Rebates and discounts', 'OTC', ''],
  ['Revenue', 'Income statement', '420000', 'Sales returns and credit notes', 'OTC', '']
]
const matrix = ACC.flatMap(([f, st, no, name, p, s]) => [[f, st, no, name, PROC[p], p, 'P'], ...(s ? [[f, st, no, name, PROC[s], s, 'S']] : [])])
for (const f of [...new Set(ACC.map(a => a[0]))]) { const st = ACC.find(a => a[0] === f)[1]; matrix.push([f, st, '', '', PROC.ELC, 'ELC', 'Pv'], [f, st, '', '', PROC.ITGC, 'ITGC', 'Pv']) }
book('02 FSLI matrix.xlsx', [
  readMe('ABC plc – FSLI × chart of accounts × business process (fictional)', ['Upload under Master data → Load or replace a whole list from a file → FSLI matrix.', 'P = primary, S = secondary, Pv = pervasive (entity-level controls and ITGC, one row per FSLI). No financial data.']),
  ['FSLI x CoA x process', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Process code', 'Relation'], ...matrix], [28, 16, 15, 34, 30, 13, 9]]
])

// ── 3. Active Directory: Department is the team, Manager ID the reporting line ──
book('03 Active Directory.xlsx', [
  readMe('ABC plc – Active Directory extract (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Active Directory.',
    'The 37 people of the OTC org chart. Department becomes each person’s team (Commercial Finance, Credit Control, Accounts Receivable…): the flowchart’s lanes and the 1st line view’s “My team” use it.',
    'Manager ID draws the reporting lines on the Control owners page.', 'All emails end in @abc.example and reach nobody.']),
  ['Directory', [['Employee ID', 'Display name', 'Email', 'Title', 'Department', 'Manager ID', 'Status'],
    ...people.map(([id, name, title, team, mgr]) => [id, name, mail(name), title, team, mgr ?? '', 'Active'])], [12, 20, 32, 40, 26, 12, 9]]
])

// ── 4. RCM extract, with its Reports (IPE) tab ──
const SYS = { SAP: 'SAP S/4HANA', PWT: 'Pricing workflow tool', WMS: 'Warehouse management system', CLM: 'Contract repository', BI: 'BI / data warehouse', BANK: 'Banking portal', RPA: 'RPA platform', AIP: 'AI agent platform', BL: 'BlackLine' }
const FSLI = { 'CON-01': 'Revenue; Trade receivables', 'CON-02': 'Revenue; Trade receivables', 'CON-03': 'Revenue', 'CON-04': 'Revenue; Accrued liabilities', 'CON-05': 'Trade receivables; Cash & cash equivalents', 'CON-06': 'Trade receivables' }
const FREQ = { continuous: 'Continuous', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
const TYPE = { automated: 'Automated', it_dependent: 'IT-dependent', manual: 'Manual' }
const report = Object.fromEntries(R.map(([r, name, s, type, tech, con]) => [r, { name, s, type, tech, con }]))
const PARAMS = {
  C15: ['Company codes 1100 and 2100; reconciliation account 140000; open items at key date = last day of the month; all customers', 'Total agreed to the GL balance (FAGLB03); parameters screenshot kept'],
  C16: ['Company codes 1100 and 2100; GL account 140000; fiscal year and periods 1 to the closing month; ledger 0L', 'Agreed to the trial balance; standard report, not modified'],
  C17: ['Account 140000 per company code; the closing period', 'Both balances agreed to RPT-C15 and RPT-C16'],
  C04: ['Company codes 1100 and 2100; posting date in the month; amount above £5,000', 'Row count and total agreed to SAP before the agent runs'],
  C13: ['Company codes 1100 and 2100; open items at the statement date', 'Total agreed to the AR control account']
}
const rcm = C.map(c => [c.ref, c.name, c.description, c.objective, c.risk, c.riskText, PROC.OTC, mail(c.owner), c.prep ?? 'N/A', c.rev, FREQ[c.freq] ?? c.freq, TYPE[c.nature], c.kind === 'preventive' ? 'Preventive' : 'Detective', 'Yes',
  c.threshold ?? '', 'RUK; BEU', FSLI[c.ref], c.assertions, c.evidence, c.due ?? FREQ[c.freq] ?? '', c.systems.map(s => SYS[s]).join('; '),
  c.reports.map(r => `RPT-${r}: ${report[r].name}`).join('; '), c.ref === 'CON-05' ? 'Bank statement file (MT940)' : ''])
book('04 RCM extract.xlsx', [
  readMe('ABC plc – Consumer order-to-cash RCM (as from the GRC tool; fictional)', ['Upload under Master data → Load or replace a whole list from a file → RCM extract. Load the directory first: owners are matched by email, preparers and reviewers by name.',
    'Entities are entity codes; FSLIs are separated by semicolons. CON-02, CON-04 and CON-06 have thresholds, so a risk assessment is created for each.',
    'Source systems, Key reports used and Interfaces create the IT systems, reports (IPE) and interfaces as drafts, each linked to its control. The Reports (IPE) tab adds their details.',
    'CON-02 and CON-04 describe an AI agent and CON-05 a BOT, so their owners are asked to name them when confirming. CON-03 is automated, so an automated control is created for it.']),
  ['RCM', [['Control ID', 'Control name', 'Control description', 'Control objective', 'Risk ID', 'Risk description', 'Process', 'Control owner', 'Preparer', 'Reviewer', 'Frequency', 'Control type',
    'Preventive/Detective', 'Key control', 'Threshold', 'Entities', 'FSLIs', 'Assertions', 'Evidence retained', 'Due by', 'Source systems', 'Key reports used', 'Interfaces'], ...rcm],
    [9, 34, 80, 44, 10, 50, 16, 30, 16, 16, 12, 13, 12, 10, 36, 12, 34, 30, 44, 14, 44, 60, 26]],
  ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy approach', 'Used in control(s)'],
    ...R.map(([r, name, s, type, tech, con]) => ['RPT-' + r, name, SYS[s], type === 'customised' ? 'Customised' : type === 'query' ? 'Query' : 'Standard',
      (PARAMS[r]?.[0] ?? 'The period and company codes 1100 and 2100') + (tech ? ` (${tech})` : ''), PARAMS[r]?.[1] ?? 'Row count or total agreed to the source system', con])],
    [10, 46, 26, 12, 70, 50, 14]]
])

// ── 5. Scoping FY2026 ──
const IN = { RUK: ['Revenue', 'Trade receivables', 'Accrued liabilities', 'Cash & cash equivalents'], BEU: ['Revenue', 'Trade receivables', 'Accrued liabilities'] }
book('05 Scoping FY2026.xlsx', [
  readMe('ABC plc – FY2026 scoping (fictional)', ['Upload in Scope and risk → Scoping summary → Load the scope from a file (choose FY2026). Needs the Scope and risk add-on.', 'Each row names an entity and an FSLI. In scope: Y or N. No financial data.']),
  ['Scoping FY2026', [['ABC plc – FY2026 scope'], [], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'], ...Object.entries(IN).flatMap(([e, list]) => list.map(f => ['Consumer', e, f, '', 'Y']))], [12, 10, 30, 12, 10]]
])

// ── 6. FSLIs as filed ──
book('06 FSLIs as filed.xlsx', [
  readMe('ABC plc – FSLIs as presented in the annual report (fictional)', ['Type these under Master data → FSLIs as filed.']),
  ['FSLIs as filed', [['FSLI', 'Filing'], ...[...new Set(ACC.map(a => a[0]))].map(f => [f, 'Annual report'])], [30, 16]]
])
