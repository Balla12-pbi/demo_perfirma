// Thornbury Valve Works plc: a second, fictional company to test Perfirma from a standing start, with a
// different process (procure to pay) from ABC plc's order to cash. Everything a new client would bring:
// the master data and RCM to upload (01–06), the company's own inventories in its own IDs and columns
// (07–13), and the documents the workflows, flowchart, sign-offs and confirmations are built from (14–22).
// Run: node samples/thornbury/generate.js   (writes the files next to this script)
// Every person, ID and email is invented; all emails end in @thornbury.example and reach nobody.
const XLSX = require('xlsx')
const fs = require('fs')
const path = require('path')
const { docx } = require('../abc/test-pack/mkdocx')
const here = (...p) => path.join(__dirname, ...p)

function book (file, sheets) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows, widths] of sheets) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, name) }
  XLSX.writeFile(wb, here(file)); console.log('wrote', file)
}
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [120]]
const put = (file, blocks) => { fs.writeFileSync(here(file), docx(blocks)); console.log('wrote', file) }
const mail = n => n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@thornbury.example'
const FICT = 'Illustrative: Thornbury Valve Works plc is fictional.'

// ── The company ──
// [employee id, name, title, department (team), manager id]
const people = [
  ['T001', 'Erin McAllister', 'Chief Financial Officer', 'Group Finance', null],
  ['T010', 'Grace Holt', 'Head of Risk & Controls', 'Risk & Controls', 'T001'],
  ['T011', 'Yusuf Demir', 'Controls Analyst', 'Risk & Controls', 'T010'],
  ['T020', 'Owen Pryce', 'Group Financial Controller', 'Group Finance', 'T001'],
  ['T021', 'Sophie Laurent', 'GL Accountant', 'Record to Report', 'T020'],
  ['T022', 'Victor Hahn', 'Finance Manager – Germany', 'Thornbury Flow Finance', 'T020'],
  ['T030', 'Nadia Kowalski', 'Accounts Payable Manager', 'Accounts Payable', 'T020'],
  ['T031', 'Chloe Brennan', 'AP Supervisor', 'Accounts Payable', 'T030'],
  ['T032', 'Liam Foster', 'AP Analyst', 'Accounts Payable', 'T031'],
  ['T033', 'Hannah Liu', 'Supplier Master Data Analyst', 'Accounts Payable', 'T031'],
  ['T034', 'Marta Silva', 'AP Analyst', 'Accounts Payable', 'T031'],
  ['T040', 'Ahmed Siddiqui', 'Procurement Director', 'Procurement', 'T001'],
  ['T041', 'Ruth Ellison', 'Procurement Manager', 'Procurement', 'T040'],
  ['T042', 'Tomasz Nowak', 'Senior Buyer', 'Procurement', 'T041'],
  ['T050', 'Daniel Price', 'Treasury Manager', 'Treasury', 'T020'],
  ['T051', 'Priya Nair', 'Treasury Analyst', 'Treasury', 'T050'],
  ['T060', 'Ian Whitlock', 'Head of IT Applications', 'IT Applications', 'T070'],
  ['T061', 'Megan Carter', 'Automation & AI Lead', 'IT Applications', 'T060'],
  ['T062', 'Kwame Boateng', 'Data & BI Lead', 'IT Applications', 'T060'],
  ['T070', 'Paul Dempsey', 'Chief Information Officer', 'IT', 'T001'],
  ['T080', 'Fiona Reid', 'Warehouse Operations Manager', 'Operations', 'T001']
]
const byName = Object.fromEntries(people.map(p => [p[1], p]))

// ── 1. Group structure ──
const ENT = [['TVW', 'Thornbury Valve Works plc', 'Group', 'Group functions', 'Europe', 'United Kingdom', ''], ['TVU', 'Thornbury Valves UK Ltd', 'Industrial', 'Industrial valves', 'Europe', 'United Kingdom', 'TVW'], ['TFG', 'Thornbury Flow GmbH', 'Industrial', 'Flow systems', 'Europe', 'Germany', 'TVW']]
book('01 Group structure.xlsx', [
  readMe('Thornbury Valve Works plc – group structure (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Group structure.', 'Three entities: the group company and the two trading companies the procure-to-pay controls cover, each with its segment, business unit and region. No financial data.']),
  ['Group structure', [['Thornbury Valve Works plc – group structure (fictional)'], [], ['Entity code', 'Entity name', 'Segment', 'Business unit', 'Region', 'Country', 'Parent entity'], ...ENT], [12, 30, 12, 20, 10, 18, 14]]
])

// ── 2. FSLI × chart of accounts × business process ──
const PROC = { P2P: 'Procure to pay', TRS: 'Treasury & cash management', R2R: 'Record to report', ELC: 'Entity-level controls', ITGC: 'IT general controls' }
const ACC = [
  ['Cash & cash equivalents', 'Balance sheet', '1010', 'Bank – operating accounts', 'TRS', 'P2P'],
  ['Inventories', 'Balance sheet', '1300', 'Raw materials and components', 'P2P', 'R2R'],
  ['Trade payables', 'Balance sheet', '2100', 'Trade creditors control', 'P2P', 'R2R'],
  ['Accrued liabilities', 'Balance sheet', '2210', 'Goods received not invoiced (GRNI)', 'P2P', 'R2R'],
  ['Cost of sales', 'Income statement', '5000', 'Materials purchased', 'P2P', ''],
  ['Operating expenses', 'Income statement', '6200', 'Indirect purchases and services', 'P2P', '']
]
const matrix = ACC.flatMap(([f, st, no, name, p, s]) => [[f, st, no, name, PROC[p], p, 'P'], ...(s ? [[f, st, no, name, PROC[s], s, 'S']] : [])])
for (const f of [...new Set(ACC.map(a => a[0]))]) { const st = ACC.find(a => a[0] === f)[1]; matrix.push([f, st, '', '', PROC.ELC, 'ELC', 'Pv'], [f, st, '', '', PROC.ITGC, 'ITGC', 'Pv']) }
book('02 FSLI matrix.xlsx', [
  readMe('Thornbury – FSLI × chart of accounts × business process (fictional)', ['Upload under Master data → Load or replace a whole list from a file → FSLI matrix.', 'P = primary, S = secondary, Pv = pervasive (entity-level controls and ITGC, one row per FSLI). No financial data.']),
  ['FSLI x CoA x process', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Process code', 'Relation'], ...matrix], [28, 16, 15, 38, 30, 13, 9]]
])

// ── 3. Active Directory ──
book('03 Active Directory.xlsx', [
  readMe('Thornbury – Active Directory extract (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Active Directory.',
    'Twenty-one people. Department becomes each person’s team (Accounts Payable, Procurement, Treasury…): the flowchart’s lanes and “My team” use it. Manager ID draws the reporting lines.',
    'All emails end in @thornbury.example and reach nobody.']),
  ['Directory', [['Employee ID', 'Display name', 'Email', 'Title', 'Department', 'Manager ID', 'Status'],
    ...people.map(([id, name, title, team, mgr]) => [id, name, mail(name), title, team, mgr ?? '', 'Active'])], [12, 20, 34, 34, 24, 12, 9]]
])

// ── 4. RCM extract, with its Reports (IPE) tab ──
const SYS = { ORA: 'Oracle ERP Cloud', WMS: 'StoreTrack WMS', CAP: 'CaptureIQ AP automation', RPA: 'RPA platform', BANK: 'Bank portal', DW: 'Finance data warehouse', REC: 'ReconCloud', HUB: 'SupplierHub portal' }
const R = [
  ['P01', 'Supplier master change audit report', 'ORA', 'customised', 'Custom BI Publisher report XX_SUPP_CHG_AUDIT', 'P2P-01'],
  ['P02', 'Supplier bank account change log', 'ORA', 'standard', 'Payments: Supplier bank account audit', 'P2P-01'],
  ['P03', 'Invoices on hold – match exceptions', 'ORA', 'standard', 'Invoice on Hold Report', 'P2P-02'],
  ['P04', 'Invoice capture exception queue', 'CAP', 'standard', 'Exceptions queue export', 'P2P-03'],
  ['P05', 'Payment process request (payment proposal) report', 'ORA', 'standard', 'Payment Process Request Status Report', 'P2P-04'],
  ['P06', 'GRNI by supplier and PO', 'DW', 'query', 'Query FIN_GRNI_BY_PO', 'P2P-05'],
  ['P07', 'Uninvoiced receipts report', 'ORA', 'standard', 'Uninvoiced Receipts Report', 'P2P-05'],
  ['P08', 'Payables trial balance (supplier open balances)', 'ORA', 'standard', 'Payables Trial Balance Report', 'P2P-06'],
  ['P09', 'General ledger trial balance (account 2100)', 'ORA', 'standard', 'Trial Balance – account 2100', 'P2P-06'],
  ['P10', 'PO approval history', 'ORA', 'standard', 'Purchase Order Approval History', 'P2P-07']
]
const report = Object.fromEntries(R.map(([r, name, s, type, tech, con]) => [r, { name, s, type, tech, con }]))
const C = [
  { ref: 'P2P-01', name: 'Weekly supplier master data change review', risk: 'R-P2P-01', riskText: 'Unauthorised changes to supplier details, especially bank accounts, divert payments to a fraudulent account.', assertions: 'Occurrence; Existence',
    objective: 'Every change to supplier master data, including bank details, is authorised and supported.', description: 'Weekly, the Supplier Master Data Analyst runs the supplier master change audit report and the supplier bank account change log for the previous week and agrees every change to an approved SupplierHub request. Every bank account change is also agreed to a call-back to a known contact at the supplier. Unmatched changes are investigated and reversed. The AP Supervisor reviews the completed checklist, the report parameters and every exception and signs off.',
    kind: 'detective', nature: 'it_dependent', freq: 'weekly', owner: 'Nadia Kowalski', prep: 'Hannah Liu', rev: 'Chloe Brennan', reports: ['P01', 'P02'], systems: ['ORA', 'HUB'], evidence: 'Signed change checklist with report parameters; call-back log.', due: 'Every Monday', interfaces: '' },
  { ref: 'P2P-02', name: 'Automated three-way match', risk: 'R-P2P-02', riskText: 'Suppliers are paid for goods not received or at prices not agreed, overstating costs and payables.', assertions: 'Occurrence; Accuracy',
    objective: 'Only invoices that agree to the purchase order and the goods received are released for payment.', description: 'Oracle ERP Cloud matches every PO invoice to the purchase order and the goods receipt. Invoices outside the tolerance (2% or £500 per line, whichever is lower) are placed on hold automatically and cannot be paid until released by an AP Supervisor. Goods receipts come from StoreTrack WMS through the goods receipt interface.',
    kind: 'preventive', nature: 'automated', freq: 'continuous', owner: 'Nadia Kowalski', prep: null, rev: 'Ian Whitlock', reports: ['P03'], systems: ['ORA', 'WMS'], evidence: 'Match and tolerance configuration snapshot; test of one; change tickets.', interfaces: 'Goods receipts (StoreTrack WMS → Oracle ERP Cloud)' },
  { ref: 'P2P-03', name: 'AI-assisted invoice capture with exception review', risk: 'R-P2P-03', riskText: 'Supplier invoices are recorded inaccurately or twice, misstating payables and costs.', assertions: 'Accuracy; Completeness; Occurrence',
    objective: 'Supplier invoices are recorded once, accurately, from the invoice received.', description: 'Daily, an AI model in CaptureIQ reads every supplier invoice received by email and extracts supplier, invoice number, date, amounts and tax. Items below its confidence threshold go to an exception queue. The AP Analyst checks every exception against the invoice image and corrects it, and checks a daily sample of 10 invoices the AI passed. The AP Supervisor reviews the exception log and the sample weekly.',
    kind: 'detective', nature: 'it_dependent', freq: 'daily', owner: 'Nadia Kowalski', prep: 'Liam Foster', rev: 'Chloe Brennan', reports: ['P04'], systems: ['CAP', 'ORA'], evidence: 'Exception log with corrections; daily sample sheet; weekly sign-off.', due: 'Same day', interfaces: 'Invoice data (CaptureIQ AP automation → Oracle ERP Cloud)' },
  { ref: 'P2P-04', name: 'Weekly payment run approval', risk: 'R-P2P-04', riskText: 'Unauthorised, duplicate or inaccurate payments are made to suppliers.', assertions: 'Occurrence; Accuracy',
    objective: 'Each payment run pays only approved, due invoices, once, to the right account.', description: 'Weekly, a BOT builds the payment proposal in Oracle ERP Cloud from invoices due and approved. The AP Analyst reviews the proposal against the payment register, removes anything on hold, and investigates items above £25,000. The payment file is sent to the bank portal through the payment file interface, where the Treasury Manager and a second signatory approve it. Treasury agrees the file total in the bank portal to the proposal total before approving.',
    kind: 'preventive', nature: 'manual', freq: 'weekly', owner: 'Owen Pryce', prep: 'Marta Silva', rev: 'Daniel Price', reports: ['P05'], systems: ['ORA', 'RPA', 'BANK'], threshold: 'Items above £25,000 are investigated individually.', evidence: 'Approved payment proposal; bank portal approval log; file total tie-out.', due: 'Every Thursday', interfaces: 'Payment file (Oracle ERP Cloud → Bank portal)' },
  { ref: 'P2P-05', name: 'Monthly GRNI accrual review', risk: 'R-P2P-05', riskText: 'Goods and services received but not invoiced are not accrued, understating liabilities and costs.', assertions: 'Completeness; Cut-off; Valuation',
    objective: 'Goods received not invoiced are accrued completely and at the right value at each month end.', description: 'Monthly, the GL Accountant runs the GRNI by supplier and PO report from the finance data warehouse and agrees its total to the receipts not invoiced report in Oracle and to account 2210. Lines older than 90 days and lines above £10,000 are investigated with the buyer and released or kept with a reason. The Finance Manager – Germany reviews the reconciliation and the aged lines and signs off.',
    kind: 'detective', nature: 'it_dependent', freq: 'monthly', owner: 'Owen Pryce', prep: 'Sophie Laurent', rev: 'Victor Hahn', reports: ['P06', 'P07'], systems: ['DW', 'ORA'], threshold: 'Lines above £10,000 or older than 90 days are investigated.', evidence: 'Signed GRNI reconciliation; aged lines with outcomes.', due: 'Working day 4', interfaces: 'AP and PO data to the data warehouse (Oracle ERP Cloud → Finance data warehouse)' },
  { ref: 'P2P-06', name: 'Monthly AP sub-ledger to GL reconciliation', risk: 'R-P2P-06', riskText: 'The payables sub-ledger and the general ledger disagree, misstating trade payables.', assertions: 'Completeness; Accuracy; Existence',
    objective: 'Trade payables in the GL agree to the supplier balances, with every difference explained.', description: 'Monthly, the GL Accountant reconciles the payables trial balance to GL account 2100 for each entity in ReconCloud. Unexplained differences above £2,000 are investigated and cleared before the close. The Finance Manager – Germany approves each reconciliation in ReconCloud.',
    kind: 'detective', nature: 'it_dependent', freq: 'monthly', owner: 'Owen Pryce', prep: 'Sophie Laurent', rev: 'Victor Hahn', reports: ['P08', 'P09'], systems: ['ORA', 'REC'], threshold: 'Unexplained differences above £2,000 are investigated.', evidence: 'Approved reconciliation in ReconCloud with supporting reports.', due: 'Working day 5', interfaces: 'Balances to ReconCloud (Oracle ERP Cloud → ReconCloud)' },
  { ref: 'P2P-07', name: 'Purchase order approval', risk: 'R-P2P-07', riskText: 'Purchases are committed without authority, leading to unauthorised spend.', assertions: 'Occurrence',
    objective: 'Every purchase order is approved within delegated authority before it is sent.', description: 'Every purchase order is approved in the Oracle ERP Cloud approval workflow by the budget holder within the delegated authority matrix before it can be sent to the supplier. Purchase orders are raised and approved by many people across the business, item by item.',
    kind: 'preventive', nature: 'it_dependent', freq: 'event', owner: 'Ahmed Siddiqui', prep: 'Various', rev: 'Various', reports: ['P10'], systems: ['ORA'], evidence: 'Approval history on each purchase order.', interfaces: '' }
]
const FSLI = { 'P2P-01': 'Trade payables; Cash & cash equivalents', 'P2P-02': 'Trade payables; Cost of sales; Inventories', 'P2P-03': 'Trade payables; Operating expenses', 'P2P-04': 'Cash & cash equivalents; Trade payables', 'P2P-05': 'Accrued liabilities; Cost of sales', 'P2P-06': 'Trade payables', 'P2P-07': 'Operating expenses; Cost of sales' }
const FREQ = { continuous: 'Continuous', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', event: 'Event driven' }
const TYPE = { automated: 'Automated', it_dependent: 'IT-dependent', manual: 'Manual' }
const PARAMS = {
  P01: ['Business units TVU and TFG; last Monday to Sunday; all suppliers; all changed attributes', 'Row count agreed to the audit table count; custom report, C&A tested on 12 May 2026'],
  P02: ['Last Monday to Sunday; all suppliers', 'Every row agreed to P01'],
  P06: ['Receipt date to the month end; entities TVU and TFG; open PO lines only', 'Total agreed to P07 and to account 2210'],
  P08: ['Ledger TVW Primary; period = closing month; liability account 2100', 'Total agreed to the GL (P09)'],
  P09: ['Account 2100 per entity; closing period', 'Agreed to the trial balance']
}
const rcm = C.map(c => [c.ref, c.name, c.description, c.objective, c.risk, c.riskText, PROC.P2P, mail(c.owner), c.prep ?? 'N/A', c.rev, FREQ[c.freq], TYPE[c.nature], c.kind === 'preventive' ? 'Preventive' : 'Detective', 'Yes',
  c.threshold ?? '', 'TVU; TFG', FSLI[c.ref], c.assertions, c.evidence, c.due ?? '', c.systems.map(s => SYS[s]).join('; '),
  c.reports.map(r => `RPT-${r}: ${report[r].name}`).join('; '), c.interfaces])
book('04 RCM extract.xlsx', [
  readMe('Thornbury – procure-to-pay RCM (as from the GRC tool; fictional)', ['Upload under Master data → Load or replace a whole list from a file → RCM extract. Load the directory first: owners are matched by email, preparers and reviewers by name.',
    'P2P-02 is automated with an interface (goods receipts): it becomes an automated control and an interface. P2P-04 is manual with a BOT and an interface (the payment file): it gets a workflow and an interface.',
    'P2P-03 describes an AI model: its owner is asked to name it when confirming. P2P-07 is performed by many people (purchase orders): Control Execution should suggest leaving it out.',
    'P2P-04, P2P-05 and P2P-06 have thresholds, so a risk assessment is created for each.']),
  ['RCM', [['Control ID', 'Control name', 'Control description', 'Control objective', 'Risk ID', 'Risk description', 'Process', 'Control owner', 'Preparer', 'Reviewer', 'Frequency', 'Control type',
    'Preventive/Detective', 'Key control', 'Threshold', 'Entities', 'FSLIs', 'Assertions', 'Evidence retained', 'Due by', 'Source systems', 'Key reports used', 'Interfaces'], ...rcm],
    [9, 40, 80, 44, 10, 50, 16, 32, 16, 16, 12, 13, 12, 10, 36, 12, 34, 30, 44, 14, 44, 60, 40]],
  ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy approach', 'Used in control(s)'],
    ...R.map(([r, name, s, type, tech, con]) => ['RPT-' + r, name, SYS[s], type === 'customised' ? 'Customised' : type === 'query' ? 'Query' : 'Standard',
      (PARAMS[r]?.[0] ?? 'The period; entities TVU and TFG') + ` (${tech})`, PARAMS[r]?.[1] ?? 'Row count or total agreed to the source system', con])],
    [10, 44, 26, 12, 70, 50, 14]]
])

// ── 5. Scoping FY2026 ──
const IN = { TVU: ['Trade payables', 'Accrued liabilities', 'Cost of sales', 'Cash & cash equivalents', 'Inventories'], TFG: ['Trade payables', 'Accrued liabilities', 'Cost of sales'] }
book('05 Scoping FY2026.xlsx', [
  readMe('Thornbury – FY2026 scoping (fictional)', ['Upload in Scope and risk → Scoping summary → Load the scope from a file (choose FY2026). Needs the Scope and risk add-on.', 'Each row names an entity and an FSLI. In scope: Y or N. Operating expenses are out of scope at TFG. No financial data.']),
  ['Scoping FY2026', [['Thornbury – FY2026 scope'], [], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'],
    ...Object.entries(IN).flatMap(([e, list]) => list.map(f => ['Industrial', e, f, '', 'Y'])), ['Industrial', 'TFG', 'Operating expenses', '', 'N']], [12, 10, 30, 12, 10]]
])

// ── 6. FSLIs as filed ──
book('06 FSLIs as filed.xlsx', [
  readMe('Thornbury – FSLIs as presented in the annual report (fictional)', ['Type these under Master data → FSLIs as filed.']),
  ['FSLIs as filed', [['FSLI', 'Filing'], ...[...new Set(ACC.map(a => a[0]))].map(f => [f, 'Annual report'])], [30, 16]]
])

// ── 7. IT's application inventory (its own IDs and columns) ──
const APPS = [
  ['IT-APP-01', 'Oracle Fusion ERP (production)', 'Oracle', 'SaaS', 'Ian Whitlock', 'Owen Pryce', 'Yes', 'In scope', 'In scope', 'In scope', 'Purchasing, payables, GL. All P2P controls.'],
  ['IT-APP-04', 'StoreTrack', 'StoreTrack Ltd', 'Hosted by the 3PL', 'Ian Whitlock', 'Fiona Reid', 'Yes', 'In scope', 'In scope', 'Out', 'Goods receipts at the Leeds and Bremen warehouses. Run by the logistics provider.'],
  ['IT-APP-07', 'CaptureIQ (AP automation)', 'CaptureIQ Software', 'SaaS', 'Megan Carter', 'Nadia Kowalski', 'Yes', 'In scope', 'In scope', 'In scope', 'Invoice capture by AI; exceptions queue.'],
  ['IT-APP-09', 'Automation platform (RPA)', 'RPA vendor', 'Cloud', 'Megan Carter', 'Owen Pryce', 'Yes', 'In scope', 'In scope', 'In scope', 'Runs the payment proposal BOT.'],
  ['IT-APP-12', 'Bank portal', 'Northgate Bank (fictional)', 'SaaS', 'Daniel Price', 'Daniel Price', 'Yes', 'In scope', 'Out', 'Out', 'Payment approval and statements.'],
  ['IT-APP-15', 'Finance data warehouse (DWH)', 'In-house', 'Cloud', 'Kwame Boateng', 'Owen Pryce', 'Yes', 'In scope', 'In scope', 'In scope', 'Reporting over Oracle: GRNI.'],
  ['IT-APP-18', 'ReconCloud', 'ReconCloud Inc (fictional)', 'SaaS', 'Ian Whitlock', 'Owen Pryce', 'Yes', 'In scope', 'Out', 'Out', 'Account reconciliations. Vendor-run: see the provider register.'],
  ['IT-APP-21', 'SupplierHub', 'In-house', 'Cloud', 'Ian Whitlock', 'Ruth Ellison', 'Yes', 'In scope', 'In scope', 'Out', 'Supplier onboarding and change requests.'],
  ['IT-APP-30', 'HR system', 'HR vendor', 'SaaS', 'Ian Whitlock', 'Erin McAllister', 'No', '', '', '', 'Not used by a P2P control.'],
  ['IT-APP-33', 'Expenses app', 'Expenses vendor', 'SaaS', 'Ian Whitlock', 'Owen Pryce', 'No', '', '', '', 'Employee expenses. Not in P2P scope this year.']
]
book('07 IT application inventory.xlsx', [
  readMe('Thornbury – IT application inventory, December 2026 (fictional)', [
    'IT’s own list, in its own IDs and column names. Upload it in IT systems & interfaces → Upload your inventory.',
    'Eight applications are used by the P2P controls; the HR system and the expenses app are not, so they should not be linked to one.',
    'Perfirma should suggest which IT system each row is: "Oracle Fusion ERP (production)" is the "Oracle ERP Cloud" the RCM names, "StoreTrack" is "StoreTrack WMS", "Finance data warehouse (DWH)" is "Finance data warehouse".']),
  ['Applications', [['App ref', 'Application name', 'Vendor', 'Hosting', 'IT owner', 'Business owner', 'SOX', 'ITGC – access', 'ITGC – change', 'ITGC – operations', 'Notes'], ...APPS],
    [10, 30, 26, 18, 14, 16, 6, 12, 12, 14, 56]]
])

// ── 8. IT's interface register ──
const IFS = [
  ['IFC-01', 'Goods receipts to Oracle', 'StoreTrack', 'Oracle Fusion ERP (production)', 'Inbound', 'Every 30 minutes', 'REST API', 'PO number; PO line; quantity received; receipt date; warehouse', 'P2P-02', 'Ian Whitlock', 'Fiona Reid', '2026-02-10', 'Automated control with an interface: P2P-02 is in both inventories.'],
  ['IFC-02', 'Invoice data to Oracle', 'CaptureIQ (AP automation)', 'Oracle Fusion ERP (production)', 'Inbound', 'Hourly', 'Oracle import (FBDI)', 'Supplier ID; invoice number; invoice date; invoice amount; tax amount; PO number', 'P2P-03', 'Megan Carter', 'Nadia Kowalski', '2026-06-01', ''],
  ['IFC-03', 'Payment file to bank', 'Oracle Fusion ERP (production)', 'Bank portal', 'Outbound', 'Weekly, Thursday', 'Host-to-host (ISO 20022 pain.001)', 'Supplier ID; bank account number; payment amount; payment date', 'P2P-04', 'Daniel Price', 'Owen Pryce', '2025-11-03', 'Manual control with an interface: P2P-04 has a workflow and this interface.'],
  ['IFC-04', 'Oracle to the data warehouse', 'Oracle Fusion ERP (production)', 'Finance data warehouse (DWH)', 'Outbound', 'Nightly', 'ETL', 'PO number; PO line; quantity received; quantity invoiced; GRNI amount', 'P2P-05', 'Kwame Boateng', 'Owen Pryce', '2026-04-22', 'Carries the GRNI data P2P-05 relies on.'],
  ['IFC-05', 'Balances to ReconCloud', 'Oracle Fusion ERP (production)', 'ReconCloud', 'Outbound', 'Daily during the close', 'SFTP connector', 'Entity; GL account; period; balance', 'P2P-06', 'Ian Whitlock', 'Owen Pryce', '2025-09-15', ''],
  ['IFC-06', 'Approved suppliers to Oracle', 'SupplierHub', 'Oracle Fusion ERP (production)', 'Inbound', 'On approval', 'REST API', 'Supplier ID; supplier name; bank account number; payment terms', 'P2P-01', 'Ian Whitlock', 'Ruth Ellison', '2026-01-12', 'Not named in the RCM: the review should find it.'],
  ['IFC-09', 'HR leavers to IT', 'HR system', 'Active Directory', 'Outbound', 'Daily', 'API', 'Employee ID; leave date', '', 'Ian Whitlock', 'Erin McAllister', '2025-03-01', 'Not used by a P2P control.']
]
book('08 IT interface register.xlsx', [
  readMe('Thornbury – IT interface register, December 2026 (fictional)', [
    'IT’s list of interfaces between applications, in its own IDs (IFC-xx). Upload it in IT systems & interfaces → Interfaces → Upload your inventory.',
    'IFC-01: P2P-02 is automated with an interface. IFC-03: P2P-04 is manual with an interface. IFC-04 carries the GRNI data: Data should show the lineage Oracle → IFC-04 → data warehouse → RPT-P06 → P2P-05.',
    'IFC-06 feeds supplier bank details into Oracle but the RCM does not name it. IFC-09 is used by no P2P control.']),
  ['Interfaces', [['Interface ref', 'Interface name', 'From', 'To', 'Direction', 'Schedule', 'Technology', 'Data carried', 'Controls', 'IT owner', 'Business owner', 'Last change', 'Comments'], ...IFS],
    [10, 30, 26, 28, 10, 20, 26, 60, 10, 14, 16, 12, 56]]
])

// ── 9. IT's report inventory ──
const REPORTS = [
  ['ORA-RPT-118', 'XX Supplier Change Audit', 'Oracle Fusion ERP (production)', 'Custom', 'BI Publisher XX_SUPP_CHG_AUDIT', 'AP', '2026-05-12', 'RPT-P01'],
  ['ORA-RPT-020', 'Supplier Bank Account Audit', 'Oracle Fusion ERP (production)', 'Standard', 'Payments: Supplier bank account audit', 'AP', '2024-01-08', ''],
  ['ORA-RPT-031', 'Invoice on Hold Report', 'Oracle Fusion ERP (production)', 'Standard', 'Payables: Invoice on Hold Report', 'AP', '2024-01-08', ''],
  ['CIQ-02', 'Exceptions queue export', 'CaptureIQ (AP automation)', 'Standard', 'Queue export (CSV)', 'AP', '2026-06-01', ''],
  ['ORA-RPT-044', 'Payment Process Request Status Report', 'Oracle Fusion ERP (production)', 'Standard', 'Payables: PPR status', 'AP', '2024-01-08', ''],
  ['DWH-FIN-07', 'GRNI by PO', 'Finance data warehouse (DWH)', 'Query', 'FIN_GRNI_BY_PO', 'R2R', '2026-04-22', ''],
  ['ORA-RPT-052', 'Uninvoiced Receipts Report', 'Oracle Fusion ERP (production)', 'Standard', 'Procurement: Uninvoiced Receipts', 'R2R', '2024-01-08', ''],
  ['ORA-RPT-060', 'Payables Trial Balance', 'Oracle Fusion ERP (production)', 'Standard', 'Payables Trial Balance Report', 'R2R', '2024-01-08', ''],
  ['ORA-RPT-061', 'General Ledger Trial Balance', 'Oracle Fusion ERP (production)', 'Standard', 'General Ledger Trial Balance', 'R2R', '2024-01-08', ''],
  ['ORA-RPT-075', 'PO Approval History', 'Oracle Fusion ERP (production)', 'Standard', 'Purchasing: Approval history', 'Procurement', '2024-01-08', ''],
  ['ORA-RPT-090', 'Supplier spend by category', 'Oracle Fusion ERP (production)', 'Standard', 'Spend analysis', 'Procurement', '2025-02-01', 'Management information; no key control.']
]
// The key fields IT records for each report: they feed Data and its lineage straight from the upload.
const KEYF = {
  'ORA-RPT-118': 'Supplier ID; bank account number; changed by; changed on', 'ORA-RPT-020': 'Supplier ID; bank account number',
  'ORA-RPT-031': 'Invoice number; supplier ID; hold reason; invoice amount', 'CIQ-02': 'Supplier ID; invoice number; invoice amount; confidence score',
  'ORA-RPT-044': 'Supplier ID; payment amount; due date', 'DWH-FIN-07': 'PO number; supplier ID; quantity received; GRNI amount',
  'ORA-RPT-052': 'PO number; quantity received; GRNI amount', 'ORA-RPT-060': 'Supplier ID; AP balance', 'ORA-RPT-061': 'GL account; AP balance', 'ORA-RPT-075': 'PO number; approver; approval date'
}
book('09 IT report inventory.xlsx', [
  readMe('Thornbury – IT report inventory, December 2026 (fictional)', [
    'IT’s own list of reports. Upload it in IT dependencies → Reports → Upload your inventory.',
    'Ten are the RCM’s RPT-P01 to P10, under other names: Perfirma should suggest which from the name, system and report program. ORA-RPT-090 is used by no key control.', 'Key fields fill each report’s key fields, so the Data page shows what each report holds and where it comes from.']),
  ['Reports', [['Report ref', 'Title', 'Application', 'Type', 'Program / query', 'Owning team', 'Last modified', 'Comments', 'Key fields'], ...REPORTS.map(r => [...r, KEYF[r[0]] ?? ''])], [12, 38, 30, 10, 40, 14, 12, 34, 50]]
])

// ── 10. AI register ──
// AIR-05 is used in P2P-04 but the RCM does not say so: the preparer adds it from the workflow chat.
const AIS = [
  ['AIR-03', 'Invoice data extraction model', 'CaptureIQ (AP automation)', 'Model (vendor)', 'Accounts Payable', 'Reads supplier invoices and extracts supplier, number, date, amounts and tax, with a confidence score per field.', 'Suggest only: below 92% confidence goes to a person', 'Model 4.2', '2026-06-01', 'Megan Carter', 'Nadia Kowalski', 'Yes – P2P-03', 'High'],
  ['AIR-05', 'Duplicate payment detection', 'Automation platform (RPA)', 'Model (in-house)', 'Accounts Payable', 'Scores each line of the payment proposal for likely duplicates (same supplier, similar amount and date, near-identical invoice numbers).', 'Flags only', 'v1.1', '2026-03-18', 'Megan Carter', 'Owen Pryce', 'Yes – payment run', 'High'],
  ['AIR-09', 'Procurement chat assistant', 'Microsoft 365', 'Assistant', 'Procurement', 'Answers buyers’ questions on the purchasing policy.', 'Assist', 'Vendor-managed', '', 'Megan Carter', 'Ahmed Siddiqui', 'No', 'Low']
]
book('10 AI register.xlsx', [
  readMe('Thornbury – AI register, December 2026 (fictional)', [
    'The register of AI in use. Upload it in AI in controls → Upload your inventory.',
    'AIR-03 is the model in P2P-03. AIR-05 is used in the payment run (P2P-04), though the RCM does not say so: the payment run procedure (file 17) mentions it, so the preparer adds it from the workflow chat. AIR-09 is in no control.']),
  ['AI', [['Ref', 'AI system', 'Platform', 'Type', 'Business area', 'Purpose', 'Human oversight', 'Current version', 'Validated on', 'Technical owner', 'Business owner', 'Used in a SOX control', 'Risk', 'Key data'], ...AIS.map(a => [...a, a[0] === 'AIR-03' ? 'Supplier ID; invoice number; invoice amount; tax amount' : ''])],
    [8, 30, 24, 16, 16, 70, 32, 14, 12, 14, 16, 18, 8]]
])

// ── 11. Third-party provider register ──
// Year end 31 December 2026.
const TP = [
  ['V-1001', 'ReconCloud Inc', 'Account reconciliation platform (SaaS)', 'TVU; TFG', 'P2P-06', 'Owen Pryce', 'SOC 1 Type 2', '2025-10-01', '2026-09-30', '2026-12-31', 'Unqualified', 'None', 'Hosting provider (carved out)', '', ''],
  ['V-1002', 'CaptureIQ Software', 'Invoice capture and the AI extraction model', 'TVU; TFG', 'P2P-03', 'Nadia Kowalski', 'SOC 1 Type 2', '2025-07-01', '2026-06-30', '', 'Qualified', 'Change management: 2 model releases without approval evidence', '', '', 'Bridge letter asked for on 28 Nov; not received.'],
  ['V-1003', 'RPA vendor', 'Hosts the automation platform the payment BOT runs on', 'TVU; TFG', 'P2P-04', 'Megan Carter', 'SOC 2 Type 2', '2025-10-01', '2026-09-30', '', 'Unqualified', 'None', '', 'BOT run logs reviewed weekly by AP; changes to the BOT go through IT change management.', 'Only a SOC 2.'],
  ['V-1004', 'Carrow Logistics (3PL)', 'Runs the Leeds and Bremen warehouses and records goods receipts in StoreTrack', 'TVU; TFG', 'P2P-02', 'Fiona Reid', 'None', '', '', '', '', '', '', 'Monthly: cycle counts observed by Operations; quarterly: 25 receipts agreed to delivery notes.', ''],
  ['V-1005', 'Northgate Bank', 'Bank accounts and the bank portal', 'Group', 'P2P-04', 'Daniel Price', 'None', '', '', '', '', '', '', 'Dual approval in the portal; monthly bank reconciliations reviewed by the Treasury Manager.', ''],
  ['V-1006', 'Payroll bureau', 'Monthly payroll', 'Group', '', 'Erin McAllister', 'SOC 1 Type 2', '2026-01-01', '2026-12-31', '', 'Unqualified', 'None', '', '', 'Payroll, not P2P.']
]
const CUECS = [
  ['V-1001', 'CUEC-01', 'User access to ReconCloud is approved and reviewed quarterly by the client.', 'ITGC access review'],
  ['V-1001', 'CUEC-02', 'Balances loaded are complete and accurate.', 'P2P-06'],
  ['V-1001', 'CUEC-03', 'Preparer and approver are different people (configured by the client).', 'P2P-06'],
  ['V-1002', 'CUEC-01', 'The client reviews items below the confidence threshold.', 'P2P-03'],
  ['V-1002', 'CUEC-02', 'The client approves each new model version before use.', '']
]
book('11 Third-party provider register.xlsx', [
  readMe('Thornbury – third-party provider register, December 2026 (fictional)', [
    'Procurement’s register of outsourced services. Upload it in Service organisations → Upload your inventory.',
    'An inventory, not a SOC review. FY ends 31 December 2026. ReconCloud: covered with a bridge letter. CaptureIQ: a gap from 1 July and a qualified opinion. The RPA vendor: SOC 2 only. Carrow and the bank: no SOC, controls in place instead. Payroll: outside P2P.',
    'The relationship owner signs off first, then the second line reviews it for scoping.']),
  ['Register', [['Vendor ref', 'Provider', 'Service', 'Entities', 'Controls relying', 'Relationship owner', 'Assurance report', 'SOC period from', 'SOC period to', 'Bridge letter to', 'Opinion', 'Exceptions noted', 'Subservice orgs', 'Compensating controls', 'Notes'], ...TP],
    [10, 22, 50, 12, 12, 16, 16, 12, 12, 12, 11, 44, 26, 70, 36]],
  ['CUECs', [['Vendor ref', 'CUEC', 'What Thornbury must do', 'Thornbury control'], ...CUECS], [10, 10, 80, 22]]
])

// ── 11a. Automation team's BOT register, and 11b. IT's automated controls list ──
book('11a BOT register.xlsx', [
  readMe('Thornbury – BOT register, December 2026 (fictional)', ['The automation team’s list of BOTs. Upload it in IT dependencies → BOTs → Upload your inventory.',
    'RB-001 is the payment proposal BOT in P2P-04. RB-004 is in no control, so it should not be added.']),
  ['BOTs', [['BOT ID', 'BOT name', 'What it does', 'Platform', 'IT owner', 'Business owner', 'SOX relevant', 'Last changed', 'Controls'],
    ['RB-001', 'Payment proposal BOT', 'Every Thursday builds the payment proposal in Oracle from invoices due and approved, and runs the duplicate payment detection model over it.', 'Automation platform (RPA)', 'Megan Carter', 'Owen Pryce', 'Yes', '2026-03-18', 'P2P-04'],
    ['RB-004', 'Supplier statement chaser', 'Emails suppliers for missing statements each month.', 'Automation platform (RPA)', 'Megan Carter', 'Nadia Kowalski', 'No', '2025-08-01', '']], [8, 26, 80, 26, 14, 16, 8, 12, 10]]
])
book('11b Automated controls list.xlsx', [
  readMe('Thornbury – automated controls, December 2026 (fictional)', ['IT’s list of the automated controls it configures. Upload it in IT dependencies → Automated controls → Upload your inventory.',
    'ITAC-01 is P2P-02, the three-way match the RCM upload drafted: it is matched, and its blanks (how it works, inputs, outputs, exceptions) filled in. ITAC-07 is in no P2P control.']),
  ['Automated controls', [['ITAC ref', 'Technical name', 'Application', 'How it works', 'Inputs used', 'Type of automation', 'What it produces', 'Exception handling', 'IT owner', 'Last changed', 'Controls'],
    ['ITAC-01', 'Invoice match tolerances – TVW standard (3-way match)', 'Oracle Fusion ERP (production)', 'Every PO invoice is matched to the PO price and the goods received; outside 2% or £500 per line it is put on hold and cannot be paid until an AP Supervisor releases it.', 'Goods receipts from StoreTrack through IFC-01; PO lines; invoice lines.', 'Configuration (tolerance set and hold rules)', 'Matched invoices released for payment; held invoices on the Invoice on Hold Report.', 'AP works the hold report daily; holds over 30 days reported monthly.', 'Ian Whitlock', '2026-02-10', 'P2P-02'],
    ['ITAC-07', 'Automatic bank reconciliation matching rules', 'Oracle Fusion ERP (production)', 'Matches bank statement lines to payments.', 'Bank statements.', 'Configuration', 'Reconciled lines.', 'Treasury reviews unmatched lines.', 'Daniel Price', '2025-06-01', '']], [9, 40, 30, 70, 40, 26, 40, 40, 14, 12, 10]]
])

// ── 12. Data dictionary ──
const DD = [
  ['Supplier ID', 'The supplier number in Oracle (one per legal entity supplying us).', 'Oracle ERP Cloud', 'POZ_SUPPLIERS.SEGMENT1', 'P2P-01; P2P-04', 'Hannah Liu'],
  ['Supplier ID', 'The onboarding request number in SupplierHub, one per request, not per supplier.', 'SupplierHub portal', 'Request.Id', 'P2P-01', 'Ruth Ellison'],
  ['Bank account number', 'The supplier’s IBAN or UK account number paid to.', 'Oracle ERP Cloud', 'IBY_EXT_BANK_ACCOUNTS', 'P2P-01; P2P-04', ''],
  ['Invoice amount', 'Gross invoice value in invoice currency, including tax.', 'Oracle ERP Cloud', 'AP_INVOICES_ALL.INVOICE_AMOUNT', 'P2P-03; P2P-04', 'Nadia Kowalski'],
  ['Quantity received', 'Quantity booked in at the warehouse against a PO line.', 'StoreTrack WMS', 'Receipt.Qty', 'P2P-02; P2P-05', 'Fiona Reid'],
  ['GRNI amount', 'Received quantity not yet invoiced × PO price, per PO line.', 'Finance data warehouse', 'FIN_GRNI_BY_PO.AMOUNT', 'P2P-05', 'Sophie Laurent'],
  ['Match tolerance', '2% or £500 per invoice line, whichever is lower.', 'Oracle ERP Cloud', 'Invoice tolerances: TVW standard', 'P2P-02', 'Nadia Kowalski'],
  ['Payment amount', 'The amount in the payment file for each supplier.', 'Bank portal', 'pain.001 InstdAmt', 'P2P-04', 'Daniel Price'],
  ['AP balance', 'Supplier open balances at period end, account 2100.', 'Oracle ERP Cloud', 'Payables Trial Balance', 'P2P-06', 'Sophie Laurent']
]
book('12 Finance data dictionary.xlsx', [
  readMe('Thornbury – Finance data dictionary, key fields (fictional)', [
    'Finance’s definitions of the key data the P2P controls rely on. Use them to fill the key fields on reports, interfaces and AI uses, then check Data.',
    '"Supplier ID" is defined twice, differently: Data should flag it. "Bank account number" has no owner. "Quantity received" comes in through IFC-01 and "GRNI amount" through IFC-04: Data should show their lineage.']),
  ['Data dictionary', [['Field', 'Meaning', 'Held in', 'Technical name', 'Controls using it', 'Data owner'], ...DD], [22, 70, 26, 32, 18, 16]]
])

// ── 13. Input datasets (Thornbury's own list, to compare with Perfirma's drafts) ──
book('13 Input datasets.xlsx', [
  readMe('Thornbury – input datasets the controls rely on (fictional)', [
    'Thornbury’s own list. Perfirma drafts the input datasets from the records the controls rely on (Data → Draft the input data from the records): compare its drafts with this list, and add any it does not find. Each needs the 2nd line’s approval: the Data page counts how many are signed off.']),
  ['Datasets', [['Dataset ID', 'Dataset', 'Feeds', 'Owner'],
    ['DS-01', 'Weekly supplier change extract', 'ipe', 'Hannah Liu'], ['DS-02', 'Goods receipts feed', 'interface', 'Fiona Reid'], ['DS-03', 'Invoice images and extracted fields', 'ai_input', 'Nadia Kowalski'],
    ['DS-04', 'Weekly payment proposal', 'ipe', 'Marta Silva'], ['DS-05', 'GRNI by PO (month end)', 'ipe', 'Sophie Laurent'], ['DS-06', 'Tolerance configuration', 'automated_control', 'Ian Whitlock']], [10, 40, 20, 18]]
])

// ── Documents ──
put('14 Thornbury – procure-to-pay process narrative (for the flowchart).docx', [
  ['title', 'Procure to pay – process narrative, FY2026'],
  ['p', `Prepared by Yusuf Demir, Controls Analyst, 1 December 2026. ${FICT}`],
  ['h1', 'Teams'],
  ['p', 'Procurement, Operations (the warehouses, run by Carrow Logistics), Accounts Payable, Treasury, Record to Report, and IT Applications.'],
  ['h1', 'The process'],
  ['num', 'A budget holder raises a requisition; Procurement turns it into a purchase order in Oracle ERP Cloud. The PO is approved in the Oracle workflow within the delegated authority matrix before it is sent (P2P-07).'],
  ['num', 'New suppliers and changes to supplier details, including bank accounts, are requested in SupplierHub and flow into Oracle through IFC-06 once approved. Accounts Payable reviews every change weekly (P2P-01).'],
  ['num', 'Goods arrive at the Leeds or Bremen warehouse. Carrow Logistics books the receipt in StoreTrack, which sends it to Oracle through IFC-01.'],
  ['num', 'Suppliers email invoices to the AP mailbox. CaptureIQ’s AI model extracts the data; low-confidence items go to an exception queue that Accounts Payable works daily (P2P-03). Invoices go to Oracle through IFC-02.'],
  ['num', 'Oracle matches each invoice to the PO and the receipt. Invoices outside tolerance are held automatically (P2P-02); an AP Supervisor releases them once resolved.'],
  ['num', 'Every Thursday a BOT builds the payment proposal; Accounts Payable reviews it, with the duplicate payment detection model’s flags; Treasury approves the file in the bank portal (P2P-04).'],
  ['num', 'At month end Record to Report accrues goods received not invoiced (P2P-05) and reconciles the AP sub-ledger to the GL in ReconCloud (P2P-06).'],
  ['h1', 'Decisions'],
  ['bullet', 'Is the invoice within tolerance? Yes: available for payment. No: on hold until AP resolves it with the buyer or the supplier.'],
  ['bullet', 'Is a payment flagged as a likely duplicate? Yes: removed from the run and investigated. No: paid.']
])

put('15 P2P-01 supplier master data change review – desk procedure.docx', [
  ['title', 'P2P-01 Weekly supplier master data change review – desk procedure'],
  ['table', [['Control', 'P2P-01 Weekly supplier master data change review'], ['Owner', 'Nadia Kowalski, Accounts Payable Manager'], ['Preparer', 'Hannah Liu, Supplier Master Data Analyst'], ['Reviewer', 'Chloe Brennan, AP Supervisor'],
    ['When', 'Every Monday, for the week before'], ['Systems', 'Oracle ERP Cloud, SupplierHub portal']]],
  ['p', `Version 3, 25 November 2026. ${FICT}`],
  ['h1', 'Before you start'],
  ['bullet', 'You need the AP Supplier Audit role in Oracle and read access to SupplierHub.'],
  ['h1', 'Steps'],
  ['num', 'Run the supplier master change audit report (RPT-P01, custom) for last Monday to Sunday, business units TVU and TFG. Screenshot the parameters. About 10 minutes.'],
  ['num', 'Run the supplier bank account change log (RPT-P02) for the same week; every bank change on it must also be on RPT-P01. About 5 minutes.'],
  ['num', 'Agree every change to an approved SupplierHub request: field, old and new value, approver. About 45 minutes.'],
  ['num', 'For every bank account change, call the supplier on the number held before the change and record the call-back. About 30 minutes.'],
  ['num', 'Investigate and reverse any change with no approved request; tell the AP Manager the same day. About 20 minutes.'],
  ['h1', 'Review'],
  ['p', 'Chloe Brennan checks the parameters, that RPT-P01 and RPT-P02 agree, every call-back and every exception, and signs the checklist.'],
  ['h1', 'Evidence'],
  ['p', 'SharePoint: https://thornbury.example/sites/finance/AP/P2P-01/2026 (one folder per week). Perfirma keeps the link, not the files.']
])

put('16 P2P-02 three-way match – automated control description (IT).docx', [
  ['title', 'P2P-02 Automated three-way match – automated control description'],
  ['p', `Prepared by Ian Whitlock, Head of IT Applications, for Nadia Kowalski. Version 1, 2 December 2026. ${FICT}`],
  ['p', 'P2P-02 is an **automated** control: Oracle performs it on every PO invoice. It has no desk procedure and no workflow. It is documented as an automated control, and the goods receipt interface it depends on (IFC-01) is in the interfaces inventory.'],
  ['h1', 'How it works'],
  ['bullet', 'Every PO invoice is matched three ways: invoice line to PO line (price) and to the goods receipt (quantity).'],
  ['bullet', 'Tolerances: 2% or £500 per line, whichever is lower (the TVW standard tolerance set). Outside tolerance, Oracle places a Qty Rec or Price hold.'],
  ['bullet', 'Payment cannot be made on an invoice with an open hold. Only the AP Supervisor role can release a hold.'],
  ['h1', 'What goes in'],
  ['p', 'Goods receipts from StoreTrack WMS through IFC-01 Goods receipts to Oracle (REST API, every 30 minutes). Key fields: PO number; PO line; quantity received; receipt date.'],
  ['h1', 'What it produces'],
  ['p', 'Matched invoices available for payment; held invoices on the Invoice on Hold Report (RPT-P03).'],
  ['h1', 'Exceptions'],
  ['p', 'Accounts Payable works the hold report daily with the buyer; holds older than 30 days are reported to the AP Manager monthly.'],
  ['h1', 'How it is tested'],
  ['bullet', 'Configuration: tolerance and hold settings agree to the baseline of 10 February 2026.'],
  ['bullet', 'Test of one: an invoice 3% over the PO price is held; one 1% over is not.'],
  ['bullet', 'ITGCs over Oracle: change management and access to the tolerance set-up.']
])

put('17 P2P-04 payment run – desk procedure (manual control with a BOT, an AI model and an interface).docx', [
  ['title', 'P2P-04 Weekly payment run approval – desk procedure'],
  ['table', [['Control', 'P2P-04 Weekly payment run approval'], ['Owner', 'Owen Pryce, Group Financial Controller'], ['Preparer', 'Marta Silva, AP Analyst'], ['Reviewer', 'Daniel Price, Treasury Manager'],
    ['When', 'Every Thursday, by 12:00'], ['Systems', 'Oracle ERP Cloud, automation platform (RPA), bank portal'], ['BOT', 'BOT-01 Payment proposal BOT'], ['AI', 'AIR-05 Duplicate payment detection, v1.1'], ['Interface', 'IFC-03 Payment file to bank']]],
  ['p', `Version 2, 27 November 2026. ${FICT}`],
  ['h1', 'Steps'],
  ['num', 'Check in the automation platform that BOT-01 ran this morning without error. If not, build the proposal by hand in Oracle. About 5 minutes.'],
  ['num', 'Open the payment process request report (RPT-P05). Check no invoice on hold is in it. About 10 minutes.'],
  ['num', 'Open the duplicate payment detection results (AIR-05, version v1.1). Remove every line it flags as a likely duplicate and investigate it with the supplier. About 20 minutes.'],
  ['num', 'Investigate every payment above £25,000 against its invoice and PO. About 30 minutes.'],
  ['num', 'Release the payment file. It goes to the bank portal through IFC-03. About 5 minutes.'],
  ['h1', 'Review'],
  ['p', 'Daniel Price agrees the file total in the bank portal to the proposal total, checks the items above £25,000 and the removed duplicates, and approves with a second signatory.'],
  ['p', 'What the reviewer checks: the totals agree; nothing on hold is paid; every flagged duplicate is removed or explained; every item above £25,000 is supported.'],
  ['h1', 'Evidence'],
  ['p', 'SharePoint: https://thornbury.example/sites/finance/AP/P2P-04/2026 (one folder per run).']
])

put('18 P2P-03 invoice capture – AI-assisted procedure.docx', [
  ['title', 'P2P-03 AI-assisted invoice capture with exception review – procedure'],
  ['table', [['Control', 'P2P-03 AI-assisted invoice capture with exception review'], ['Owner', 'Nadia Kowalski'], ['Preparer', 'Liam Foster, AP Analyst'], ['Reviewer', 'Chloe Brennan, AP Supervisor'],
    ['When', 'Daily; review weekly on Fridays'], ['AI', 'Invoice data extraction model (AIR-03), model 4.2, validated 1 June 2026'], ['Interface', 'IFC-02 Captured invoices to Oracle']]],
  ['p', `Version 1, 20 November 2026. ${FICT}`],
  ['h1', 'Steps'],
  ['num', 'Check CaptureIQ shows model 4.2. If not, stop and tell Megan Carter’s team. About 2 minutes.'],
  ['num', 'Work every item in the exception queue (RPT-P04) against the invoice image: supplier, invoice number, date, net, tax, gross. Correct and release. About 1 hour.'],
  ['num', 'Pick 10 invoices the model passed today and check each against its image. Record any error. About 20 minutes.'],
  ['num', 'Check yesterday’s count in Oracle equals the count CaptureIQ sent through IFC-02. About 5 minutes.'],
  ['h1', 'Review'],
  ['p', 'Every Friday Chloe Brennan reviews the week’s exception log and samples. Two or more errors in a week’s sample: she raises it with Megan Carter for the model to be checked.']
])

put('19 P2P-05 GRNI accrual review – desk procedure.docx', [
  ['title', 'P2P-05 Monthly GRNI accrual review – desk procedure'],
  ['table', [['Control', 'P2P-05 Monthly GRNI accrual review'], ['Owner', 'Owen Pryce'], ['Preparer', 'Sophie Laurent, GL Accountant'], ['Reviewer', 'Victor Hahn, Finance Manager – Germany'], ['When', 'Monthly, by working day 4']]],
  ['p', `Version 2, 30 November 2026. ${FICT}`],
  ['h1', 'Steps'],
  ['num', 'Run GRNI by supplier and PO (RPT-P06) in the data warehouse for receipts to the month end. Check the warehouse load finished last night (IFC-04). About 10 minutes.'],
  ['num', 'Agree its total to the uninvoiced receipts report in Oracle (RPT-P07) and to account 2210. About 15 minutes.'],
  ['num', 'For every line over 90 days old or above £10,000, ask the buyer whether the goods were received and whether the invoice is coming. Release or keep with the reason. About 1 hour 30 minutes.'],
  ['num', 'Post any adjustment and save the reconciliation. About 15 minutes.'],
  ['h1', 'Review'],
  ['p', 'Victor Hahn reviews the tie-out, every aged or large line and its outcome, and any adjustment, and signs.']
])

put('20 P2P-06 AP reconciliation – desk procedure.docx', [
  ['title', 'P2P-06 Monthly AP sub-ledger to GL reconciliation – desk procedure'],
  ['table', [['Control', 'P2P-06 Monthly AP sub-ledger to GL reconciliation'], ['Owner', 'Owen Pryce'], ['Preparer', 'Sophie Laurent'], ['Reviewer', 'Victor Hahn, Finance Manager – Germany'], ['When', 'Monthly, by working day 5'], ['Systems', 'Oracle ERP Cloud, ReconCloud']]],
  ['p', `Version 3, 30 November 2026. ${FICT}`],
  ['h1', 'Steps'],
  ['num', 'Check the balances loaded into ReconCloud through IFC-05 for TVU and TFG match the Oracle trial balance (RPT-P09). About 10 minutes.'],
  ['num', 'Attach the Payables Trial Balance (RPT-P08) and agree it to account 2100. About 15 minutes.'],
  ['num', 'Explain every difference; investigate anything unexplained above £2,000. About 45 minutes.'],
  ['num', 'Submit the reconciliation in ReconCloud. About 5 minutes.'],
  ['h1', 'Review'],
  ['p', 'Victor Hahn reviews and approves each reconciliation in ReconCloud. He cannot approve one he prepared.']
])

put('21 ReconCloud – service organisation relationship note.docx', [
  ['title', 'ReconCloud – service organisation relationship note, FY2026'],
  ['p', `Relationship owner: Owen Pryce, Group Financial Controller. Reviewed for scoping by: Grace Holt, Head of Risk & Controls. 3 December 2026. ${FICT}`],
  ['h1', 'Where it is used'],
  ['p', 'ReconCloud runs the account reconciliation platform for TVU and TFG. P2P-06 is prepared and approved in it; balances come from Oracle through IFC-05.'],
  ['h1', 'Assurance'],
  ['table', [['Item', 'Detail'], ['Report', 'SOC 1 Type 2'], ['Period', '1 October 2025 to 30 September 2026'], ['Bridge letter', 'To 31 December 2026, received 26 November 2026'], ['Opinion', 'Unqualified'], ['Subservice', 'Hosting provider, carved out']]],
  ['p', 'This note records that there is a SOC 1 and that it covers the year. The report itself is not reviewed in Perfirma.'],
  ['h1', 'Sign-off'],
  ['num', 'Owen Pryce, relationship owner: the service, where it is used and the assurance are right.'],
  ['num', 'Grace Holt, 2nd line: reviewed for scoping.']
])

put('22 P2P-06 November 2026 – evidence location and confirmation notes.docx', [
  ['title', 'P2P-06 AP reconciliation, November 2026 – evidence and confirmation notes'],
  ['p', `For confirming P2P-06 for November 2026 in Control Execution. ${FICT}`],
  ['h1', 'Evidence'],
  ['p', 'Link: https://thornbury.example/sites/finance/R2R/P2P-06/2026-11'],
  ['bullet', 'ReconCloud reconciliations 2100 for TVU and TFG, prepared 5 December (working day 4), approved 8 December (working day 5).'],
  ['h1', 'How long it took'],
  ['p', 'Estimated 1 hour 15 minutes. It took 2 hours: explaining the differences took 45 minutes longer, because of a £6,300 supplier credit posted in TFG after the cut-off.'],
  ['h1', 'A change, outside this confirmation'],
  ['p', 'From January 2027 TFG’s payables move onto the UK AP team; Victor Hahn stops reviewing and Chloe Brennan takes over.']
])

console.log('done')
