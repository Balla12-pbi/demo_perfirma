// Builds the Halden Group demo files, in the formats Perfirma's uploads read.
// Run: node samples/halden/generate.js   (writes the files next to this script)
//
// Halden Group is fictional: a UK-listed group with a US listing and entities in
// the United Kingdom, Ireland, the United States and Canada. The files hang
// together (the entities, FSLIs, accounts, processes and people in the RCM are
// the ones in the other files), and a few things are wrong on purpose so the
// checks, the owners page and the analytics have something to show. See README.md.
const XLSX = require('xlsx')
const fs = require('fs')
const path = require('path')
const here = (...p) => path.join(__dirname, ...p)

const readCsv = f => XLSX.utils.sheet_to_json(XLSX.read(fs.readFileSync(path.join(__dirname, '..', 'source', f), 'utf8').replace(/^﻿/, ''), { type: 'string' }).Sheets.Sheet1, { defval: '' })
function book (file, sheets) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows, widths] of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(rows)
    if (widths) ws['!cols'] = widths.map(w => ({ wch: w }))
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  XLSX.writeFile(wb, here(file))
  console.log('wrote', file)
}
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [120]]

// ── 1. Group structure ──
const ENTITIES = [
  ['HG01', 'Halden Group plc', 'Corporate', 'Global', 'United Kingdom', ''],
  ['UK01', 'Halden Retail UK Ltd', 'Consumer', 'EMEA', 'United Kingdom', 'HG01'],
  ['IE01', 'Halden Ireland DAC', 'Consumer', 'EMEA', 'Ireland', 'HG01'],
  ['US01', 'Halden Industrial Inc', 'Industrial', 'Americas', 'United States', 'HG01'],
  ['CA01', 'Halden Canada Ltd', 'Industrial', 'Americas', 'Canada', 'US01'],
  ['UK02', 'Halden Shared Services Ltd', 'Corporate', 'EMEA', 'United Kingdom', 'HG01']
]
book('01 Group structure.xlsx', [
  readMe('Halden Group – group structure (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Group structure.',
    'Six entities in four countries and three segments, each with a unique entity code. No financial data.']),
  ['Group structure', [['Halden Group – group structure (fictional)'], [], ['Entity code', 'Entity name', 'Segment', 'Region', 'Country', 'Parent entity'], ...ENTITIES], [12, 30, 14, 10, 18, 14]]
])

// ── 2. FSLI × chart of accounts × business process ──
const PROCESSES = { OTC: 'Order-to-Cash', P2P: 'Procure-to-Pay', INV: 'Inventory & Cost Accounting', FA: 'Fixed Assets & Capitalised Costs', LSE: 'Leases',
  PAY: 'Payroll & Benefits', SBC: 'Equity & Stock-Based Comp', TRS: 'Treasury & Cash Mgmt', DEBT: 'Debt & Financing', TAX: 'Income Taxes',
  BCG: 'Business Combinations, Goodwill & Intangibles', FCR: 'Financial Close & Reporting', ELC: 'Entity-Level Controls', ITGC: 'IT General Controls' }
const MAP = {
  'Cash & cash equivalents': ['TRS', 'OTC P2P'], 'Short-term investments / marketable securities': ['TRS', ''], 'Accounts receivable, net (incl. allowance)': ['OTC', 'FCR'],
  'Inventory, net (incl. reserves)': ['INV', 'P2P'], 'Prepaid expenses & other current assets': ['P2P', 'FCR'], 'Property, plant & equipment, net': ['FA', 'P2P'],
  'Right-of-use assets': ['LSE', ''], 'Goodwill': ['BCG', ''], 'Intangible assets, net (incl. capitalised software)': ['BCG', 'FA'], 'Other long-term assets': ['FCR', ''],
  'Deferred tax assets & liabilities (incl. VA)': ['TAX', ''], 'Income taxes payable / receivable': ['TAX', ''], 'Accounts payable': ['P2P', 'TRS'],
  'Accrued liabilities': ['P2P', 'FCR'], 'Accrued compensation & benefits': ['PAY', ''], 'Deferred revenue / contract liabilities': ['OTC', ''], 'Lease liabilities': ['LSE', ''],
  'Borrowings / debt (current & non-current)': ['DEBT', 'TRS'], 'Provisions, reserves & contingencies': ['FCR', ''], 'Equity (share capital, APIC, RE, AOCI)': ['SBC', 'FCR'],
  'Revenue': ['OTC', ''], 'Cost of sales': ['INV', 'P2P'], 'Selling, general & administrative expenses': ['P2P', 'PAY'], 'Research & development expenses': ['P2P', 'PAY'],
  'Compensation & benefits expense': ['PAY', ''], 'Stock-based compensation expense': ['SBC', ''], 'Depreciation & amortisation': ['FA', 'LSE'],
  'Impairment charges': ['BCG', ''], 'Interest income / expense': ['DEBT', 'TRS'], 'FX gains/losses & derivatives': ['TRS', ''], 'Income tax expense / provision': ['TAX', '']
}
const STATEMENT = t => /asset|liabilit|equity/i.test(t) ? 'Balance sheet' : 'Income statement'
const accounts = readCsv('chart_of_accounts.csv')
const matrix = []
for (const a of accounts) {
  const [p, s] = MAP[a.FSLI] ?? [null, null]
  if (!p) throw new Error('No process mapping for ' + a.FSLI)
  for (const code of p.split(' ')) matrix.push([a.FSLI, STATEMENT(a['Account type']), a['Account number'], a['Account name'], PROCESSES[code], code, 'P'])
  for (const code of s.split(' ').filter(Boolean)) matrix.push([a.FSLI, STATEMENT(a['Account type']), a['Account number'], a['Account name'], PROCESSES[code], code, 'S'])
}
for (const f of Object.keys(MAP)) {
  const t = accounts.find(a => a.FSLI === f)['Account type']
  matrix.push([f, STATEMENT(t), '', '', PROCESSES.ELC, 'ELC', 'Pv'], [f, STATEMENT(t), '', '', PROCESSES.ITGC, 'ITGC', 'Pv'])
}
book('02 FSLI matrix.xlsx', [
  readMe('Halden Group – FSLI × chart of accounts × business process', ['Upload under Master data → Load or replace a whole list from a file → FSLI matrix.',
    'P = primary, S = secondary, Pv = pervasive (entity-level controls and ITGC, one row per FSLI). No financial data.']),
  ['FSLI x CoA x process', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Process code', 'Relation'], ...matrix], [44, 16, 15, 40, 40, 13, 9]]
])

// ── 3. Active Directory: teams and managers draw the owners chart and the 1st line team view ──
// name, title, department (team), manager name, status
const PEOPLE = [
  ['Eleanor Hart', 'Group Chief Financial Officer', 'Executive', '', 'Active'],
  ['Marcus Doyle', 'Group Financial Controller', 'Controllership', 'Eleanor Hart', 'Active'],
  ['Daniel Mensah', 'Financial Controller, Consumer', 'Controllership', 'Marcus Doyle', 'Active'],
  ['Chloe Barker', 'Accounts Receivable Manager, UK', 'Controllership', 'Daniel Mensah', 'Active'],
  ['Ravi Patel', 'Accounts Payable Manager, UK', 'Controllership', 'Daniel Mensah', 'Active'],
  ['Aoife Brennan', 'Country Controller, Ireland', 'Controllership', 'Daniel Mensah', 'Active'],
  ['Owen Price', 'Accounts Payable Supervisor, UK', 'Controllership', 'Ravi Patel', 'Leaver'],
  ['Sofia Alvarez', 'Financial Controller, Industrial', 'Controllership', 'Marcus Doyle', 'Active'],
  ['Jordan Blake', 'Revenue Accountant, US', 'Controllership', 'Sofia Alvarez', 'Active'],
  ['Emily Tremblay', 'Country Controller, Canada', 'Controllership', 'Sofia Alvarez', 'Active'],
  ['Nathan Okoro', 'Inventory Accountant, US', 'Controllership', 'Sofia Alvarez', 'Active'],
  ['Hannah Cole', 'Shared Services Finance Manager', 'Controllership', 'Marcus Doyle', 'Active'],
  ['Liam Foster', 'General Ledger Accountant', 'Controllership', 'Hannah Cole', 'Active'],
  ['Isabelle Grant', 'Fixed Assets Accountant', 'Controllership', 'Hannah Cole', 'Active'],
  ['Tom Hughes', 'Head of Group Reporting', 'Controllership', 'Marcus Doyle', 'Active'],
  ['Grace Liu', 'Consolidation Accountant', 'Controllership', 'Tom Hughes', 'Active'],
  ['Victoria Shaw', 'Group Treasurer', 'Tax & Treasury', 'Eleanor Hart', 'Active'],
  ['Samuel Reid', 'Treasury Manager', 'Tax & Treasury', 'Victoria Shaw', 'Active'],
  ['Megan Fraser', 'Head of Tax', 'Tax & Treasury', 'Victoria Shaw', 'Active'],
  ['Peter Walsh', 'Head of Payroll', 'HR & Payroll', 'Eleanor Hart', 'Active'],
  ['Amelia Wright', 'Payroll Manager, UK & Ireland', 'HR & Payroll', 'Peter Walsh', 'Active'],
  ['Carlos Mendes', 'Payroll Manager, Americas', 'HR & Payroll', 'Peter Walsh', 'Active'],
  ['Ben Carter', 'Head of IT', 'IT', 'Eleanor Hart', 'Active'],
  ['Nadia Hussain', 'ERP Application Owner', 'IT', 'Ben Carter', 'Active'],
  ['Kieran Moss', 'IT Security Manager', 'IT', 'Ben Carter', 'Active'],
  ['Laura Bennett', 'Head of Internal Controls (SOX lead)', 'Internal Controls', 'Eleanor Hart', 'Active'],
  ['Joseph Adeyemi', 'Internal Controls Analyst', 'Internal Controls', 'Laura Bennett', 'Active'],
  ['Rachel Kim', 'Legal Counsel', 'Legal', 'Eleanor Hart', 'Active']
]
const ID = new Map(PEOPLE.map((p, i) => [p[0], 'E' + String(2001 + i)]))
const mail = n => n.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@halden.example'
book('03 Active Directory.xlsx', [
  readMe('Halden Group – Active Directory extract (fictional)', ['Upload under Master data → Load or replace a whole list from a file → Active Directory.',
    'Department becomes the team, and Manager ID the reporting line: together they draw the Control owners chart and the 1st line view’s “My team”.',
    'Owen Price is a leaver who still owns a control, so it is flagged.', 'All emails end in @halden.example and reach nobody.']),
  ['Directory', [['Employee ID', 'Display name', 'Email', 'Title', 'Department', 'Manager ID', 'Status'],
    ...PEOPLE.map(p => [ID.get(p[0]), p[0], mail(p[0]), p[1], p[2], p[3] ? ID.get(p[3]) : '', p[4]])], [12, 20, 34, 40, 18, 12, 9]]
])

// ── 4. RCM extract ──
const e = mail
// id, name, description, objective, risk id, risk, process, owner, preparers, reviewers, frequency, type, prev/det, key, threshold, entities, FSLIs, assertions, evidence, due, systems, reports, interfaces
const RCM = [
  ['OTC-01', 'Revenue cut-off review', 'At each month end the AR manager reviews deliveries in the last and first five days of the month against invoicing and confirms revenue is recorded in the right period.', 'Revenue is recorded in the correct period.', 'R-OTC-01', 'Revenue is recorded in the wrong period around month end.', 'OTC', e('Chloe Barker'), 'Chloe Barker', 'Daniel Mensah', 'Monthly', 'IT-dependent', 'Detective', 'Yes', '', 'UK01; IE01', 'Revenue', 'Cut-off; Occurrence', 'Cut-off workbook with deliveries ticked to invoices', 'WD+5', 'ERP (SAP S/4HANA)', 'RPT-0161: Delivery and invoice listing', ''],
  ['OTC-02', 'Credit limit change review', 'New and increased customer credit limits are approved in the ERP by the AR manager before orders are released; each month the credit limit change log is reviewed.', 'Sales are made only to customers within approved credit.', 'R-OTC-02', 'Goods are shipped to customers who cannot pay, and receivables are overstated.', 'OTC', e('Chloe Barker'), 'Chloe Barker', 'Daniel Mensah', 'Monthly', 'IT-dependent', 'Preventive', 'Yes', '', 'UK01; IE01', 'Accounts receivable, net (incl. allowance)', 'Valuation', 'Signed credit limit change log', 'WD+5', 'ERP (SAP S/4HANA)', 'RPT-0150: Credit limit change log', ''],
  ['OTC-03', 'Bad debt provision review', 'Each quarter the AR manager reviews debt aged over 90 days and adjusts the provision; balances over £250,000 are assessed individually. A judgemental estimate.', 'Receivables are stated at their recoverable amount.', 'R-OTC-03', 'The bad debt provision is understated.', 'OTC', e('Daniel Mensah'), 'Chloe Barker', 'Daniel Mensah', 'Quarterly', 'IT-dependent', 'Detective', 'Yes', 'Over £250,000 assessed individually', 'UK01; IE01', 'Accounts receivable, net (incl. allowance)', 'Valuation', 'Provision workbook and aged debt report', 'WD+8', 'ERP (SAP S/4HANA)', 'RPT-0151: Aged debtors report', ''],
  ['OTC-04', 'Cash application matching', 'Each day the cash matching agent (AI) suggests matches between bank receipts and open invoices; the AR team reviews every suggestion before posting, and unmatched items are investigated.', 'Customer receipts are applied to the right invoices.', 'R-OTC-04', 'Receipts are applied to the wrong customer and receivables are misstated.', 'OTC', e('Chloe Barker'), 'Liam Foster', 'Chloe Barker', 'Daily', 'IT-dependent', 'Detective', 'Yes', '', 'UK01', 'Accounts receivable, net (incl. allowance); Cash & cash equivalents', 'Existence; Accuracy', 'Agent run log and reviewed exceptions', 'Daily', 'ERP (SAP S/4HANA)', '', 'Bank statement feed'],
  ['OTC-05', 'Revenue recognition for long-term contracts', 'Each month the US revenue accountant reviews contract milestones and releases deferred revenue only for milestones met.', 'Revenue is recognised when earned.', 'R-OTC-05', 'Revenue is recognised before it is earned.', 'OTC', e('Jordan Blake'), 'Jordan Blake', 'Sofia Alvarez', 'Monthly', 'Manual', 'Detective', 'Yes', '', 'US01; CA01', 'Revenue; Deferred revenue / contract liabilities', 'Occurrence; Cut-off', 'Milestone tracker signed off', 'WD+6', '', '', ''],
  ['P2P-01', 'Supplier bank detail change review', 'Every change to a supplier’s bank details is verified by a call-back to the supplier and approved by someone other than the requester; the monthly change report is reviewed.', 'Payments go only to genuine supplier accounts.', 'R-P2P-01', 'A fraudster changes a supplier’s bank account and payments go to the wrong place.', 'P2P', e('Daniel Mensah'), 'Ravi Patel', 'Daniel Mensah', 'Monthly', 'IT-dependent', 'Preventive', 'Yes', '', 'UK01; IE01; UK02', 'Accounts payable; Cash & cash equivalents', 'Existence', 'Call-back log and approved change report', 'WD+3', 'ERP (SAP S/4HANA)', 'RPT-0170: Vendor master change report', ''],
  ['P2P-02', 'Purchase invoice three-way match', 'The ERP matches each purchase invoice to the purchase order and goods receipt within tolerance and blocks the rest from payment.', 'Only goods and services received are paid for.', 'R-P2P-02', 'Invoices are paid for goods not received.', 'P2P', e('Ravi Patel'), '', '', 'Continuous', 'Automated', 'Preventive', 'Yes', '', 'UK01; IE01; US01; CA01', 'Accounts payable', 'Occurrence; Accuracy', 'System configuration and blocked invoice listing', '', 'ERP (SAP S/4HANA)', '', ''],
  ['P2P-03', 'Accruals review', 'At month end the controller reviews goods received not invoiced and other accruals over £100,000 against supporting evidence.', 'Liabilities are complete at period end.', 'R-P2P-03', 'Accrued liabilities are understated.', 'P2P', e('Hannah Cole'), 'Liam Foster', 'Hannah Cole', 'Monthly', 'IT-dependent', 'Detective', 'Yes', 'Over £100,000', 'UK01; IE01; UK02', 'Accrued liabilities', 'Completeness', 'Accruals schedule with evidence', 'WD+4', 'ERP (SAP S/4HANA)', 'RPT-0172: GRNI report', ''],
  ['P2P-04', 'Duplicate payment review', 'Each week an RPA bot lists possible duplicate invoices; the AP supervisor reviews each before the payment run.', 'Suppliers are not paid twice.', 'R-P2P-04', 'Duplicate payments are made.', 'P2P', e('Owen Price'), 'Owen Price', 'Ravi Patel', 'Weekly', 'IT-dependent', 'Preventive', 'No', '', 'UK01', 'Accounts payable', 'Occurrence', 'Bot output reviewed and signed', 'Weekly', 'ERP (SAP S/4HANA)', '', ''],
  ['INV-01', 'Inventory count reconciliation', 'Cycle count results are reconciled to the stock ledger and differences over £50,000 are investigated and approved before adjustment.', 'Inventory quantities in the ledger exist.', 'R-INV-01', 'Inventory is overstated.', 'INV', e('Nathan Okoro'), 'Nathan Okoro', 'Sofia Alvarez', 'Quarterly', 'IT-dependent', 'Detective', 'Yes', 'Over £50,000', 'US01; CA01', 'Inventory, net (incl. reserves); Cost of sales', 'Existence', 'Count sheets and reconciliation', 'WD+10', 'ERP (SAP S/4HANA)', 'RPT-0180: Stock ledger by location', ''],
  ['INV-02', 'Inventory obsolescence provision', 'Each quarter slow-moving stock is reviewed and the obsolescence provision estimated using ageing and sales forecasts. A judgemental estimate.', 'Inventory is stated at the lower of cost and net realisable value.', 'R-INV-02', 'Obsolete inventory is not provided for.', 'INV', e('Nathan Okoro'), 'Nathan Okoro', 'Sofia Alvarez; Marcus Doyle', 'Quarterly', 'Manual', 'Detective', 'Yes', '', 'US01; CA01', 'Inventory, net (incl. reserves)', 'Valuation', 'Provision memo', 'WD+10', '', '', ''],
  ['FA-01', 'Capital expenditure approval', 'Capital purchases over £25,000 are approved against the capex budget before the order is raised.', 'Only approved assets are capitalised.', 'R-FA-01', 'Expenses are capitalised as assets.', 'FA', e('Isabelle Grant'), 'Isabelle Grant', 'Hannah Cole', 'When it happens', 'Manual', 'Preventive', 'No', 'Over £25,000', 'UK02', 'Property, plant & equipment, net', 'Existence', 'Approved capex form', '', '', '', ''],
  ['FA-02', 'Depreciation run review', 'The monthly depreciation run is reviewed against the prior month and asset additions and disposals.', 'Depreciation is complete and accurate.', 'R-FA-02', 'Depreciation is misstated.', 'FA', e('Hannah Cole'), 'Isabelle Grant', 'Hannah Cole', 'Monthly', 'IT-dependent', 'Detective', 'Yes', '', 'UK01; IE01; UK02', 'Depreciation & amortisation', 'Accuracy', 'Depreciation analytics signed', 'WD+4', 'ERP (SAP S/4HANA)', 'RPT-0142: GL account balance report', ''],
  ['LSE-01', 'New lease review', 'Each new lease is reviewed for IFRS 16 and the right-of-use asset and liability calculated and approved.', 'Leases are recognised completely and accurately.', 'R-LSE-01', 'Leases are not recognised.', 'LSE', e('Hannah Cole'), 'Isabelle Grant', 'Hannah Cole', 'When it happens', 'Manual', 'Detective', 'Yes', '', 'UK02', 'Right-of-use assets; Lease liabilities', 'Completeness; Valuation', 'Lease calculation', '', '', '', ''],
  ['PAY-01', 'Payroll variance review', 'Each month the payroll prepared by the outsourced provider (PayFirst, a service organisation) is compared with the prior month and budget; movements over 5% are explained before payment.', 'Payroll is paid only to valid employees at the right amounts.', 'R-PAY-01', 'Ghost employees or wrong pay rates.', 'PAY', e('Amelia Wright'), 'Amelia Wright', 'Peter Walsh', 'Monthly', 'IT-dependent', 'Detective', 'Yes', 'Movements over 5%', 'UK01; IE01; UK02', 'Compensation & benefits expense; Accrued compensation & benefits', 'Occurrence; Accuracy', 'Variance analysis signed', 'Before pay day', 'PayFirst payroll', 'RPT-0190: Payroll register', 'Payroll to GL interface'],
  ['PAY-02', 'Payroll variance review, Americas', 'Each month payroll is compared with the prior month and budget; movements over 5% are explained before payment.', 'Payroll is paid only to valid employees at the right amounts.', 'R-PAY-01', 'Ghost employees or wrong pay rates.', 'PAY', e('Carlos Mendes'), 'Carlos Mendes', 'Peter Walsh', 'Monthly', 'IT-dependent', 'Detective', 'Yes', 'Movements over 5%', 'US01; CA01', 'Compensation & benefits expense', 'Occurrence; Accuracy', 'Variance analysis signed', 'Before pay day', 'Workday', 'RPT-0191: Payroll register (Workday)', ''],
  ['TRS-01', 'Bank reconciliations', 'All bank accounts are reconciled monthly using the GL account balance report and bank statements; reconciling items over 30 days are investigated.', 'Cash is complete and exists.', 'R-TRS-01', 'Cash is misstated or misappropriated.', 'TRS', e('Samuel Reid'), 'Samuel Reid', 'Victoria Shaw', 'Monthly', 'IT-dependent', 'Detective', 'Yes', '', 'HG01; UK01; IE01; US01; CA01; UK02', 'Cash & cash equivalents', 'Existence; Completeness', 'Signed reconciliations', 'WD+5', 'ERP (SAP S/4HANA)', 'RPT-0142: GL account balance report', 'Bank statement feed'],
  ['TRS-02', 'Payment run approval', 'Each payment run is approved by two authorised signatories in the banking portal after review of the payment proposal.', 'Only authorised payments are made.', 'R-TRS-02', 'Unauthorised payments.', 'TRS', e('Victoria Shaw'), 'Samuel Reid', 'Victoria Shaw; Marcus Doyle; Eleanor Hart', 'Weekly', 'IT-dependent', 'Preventive', 'Yes', '', 'HG01; UK01; IE01; UK02', 'Cash & cash equivalents; Accounts payable', 'Occurrence', 'Approval record from the banking portal', 'Weekly', 'Banking portal', '', ''],
  ['DEBT-01', 'Covenant compliance review', 'Each quarter treasury calculates covenant ratios and the CFO reviews them against the facility agreement.', 'Borrowings are correctly classified and covenant breaches identified.', 'R-DEBT-01', 'A covenant breach is missed and debt is misclassified.', 'DEBT', e('Victoria Shaw'), 'Samuel Reid', 'Victoria Shaw', 'Quarterly', 'Manual', 'Detective', 'Yes', '', 'HG01', 'Borrowings / debt (current & non-current); Interest income / expense', 'Presentation', 'Covenant calculation signed by the CFO', 'WD+15', '', '', ''],
  ['TAX-01', 'Tax provision review', 'The quarterly tax provision is prepared by the external tax adviser and reviewed by the Head of Tax.', 'Income tax balances are accurate.', 'R-TAX-01', 'Tax balances are misstated.', 'TAX', 'adviser@taxpartners.example', 'External tax adviser', 'Megan Fraser', 'Quarterly', 'Manual', 'Detective', 'Yes', '', 'HG01; UK01; US01', 'Income taxes payable / receivable; Income tax expense / provision', 'Accuracy; Valuation', 'Provision pack reviewed', 'WD+12', '', '', ''],
  ['BCG-01', 'Goodwill impairment test', 'Each year the impairment model is prepared and the key assumptions (growth, discount rate) are reviewed by the Group CFO. A judgemental estimate.', 'Goodwill is not carried above its recoverable amount.', 'R-BCG-01', 'Goodwill is impaired but not written down.', 'BCG', e('Tom Hughes'), 'Grace Liu', 'Tom Hughes; Eleanor Hart', 'Yearly', 'Manual', 'Detective', 'Yes', '', 'HG01', 'Goodwill; Impairment charges', 'Valuation', 'Impairment model and approval', 'Year end', '', '', ''],
  ['FCR-01', 'Manual journal entry review', 'Manual journals over £500,000 are reviewed and approved by someone other than the preparer before posting.', 'Only valid, approved journals are posted.', 'R-FCR-01', 'Erroneous or fraudulent journals are posted.', 'FCR', e('Hannah Cole'), 'Liam Foster', 'Hannah Cole; Marcus Doyle; Tom Hughes', 'Monthly', 'IT-dependent', 'Preventive', 'Yes', 'Over £500,000', 'HG01; UK01; IE01; US01; CA01; UK02', 'Accrued liabilities; Provisions, reserves & contingencies', 'Occurrence; Accuracy', 'Journal listing with approvals', 'WD+3', 'ERP (SAP S/4HANA)', 'RPT-0142: GL account balance report', ''],
  ['FCR-02', 'Provisions review', 'Each quarter legal and other provisions are reviewed with Legal and updated. A judgemental estimate.', 'Provisions are complete and measured correctly.', 'R-FCR-02', 'Provisions are understated.', 'FCR', e('Tom Hughes'), 'Grace Liu', 'Tom Hughes', 'Quarterly', 'Manual', 'Detective', 'Yes', '', 'HG01; US01', 'Provisions, reserves & contingencies', 'Completeness; Valuation', 'Provisions memo with Legal sign-off', 'WD+10', '', '', ''],
  ['FCR-03', 'Balance sheet reconciliations review', 'Every month balance sheet accounts are reconciled to supporting evidence and reviewed; unreconciled differences over £50,000 are escalated.', 'Balance sheet accounts are supported.', 'R-FCR-03', 'Balances are misstated and not detected.', 'FCR', e('Hannah Cole'), 'Liam Foster; Isabelle Grant', 'Hannah Cole', 'Monthly', 'IT-dependent', 'Detective', 'Yes', 'Over £50,000', 'UK01; IE01; UK02', 'Prepaid expenses & other current assets; Accrued liabilities', 'Existence; Completeness', 'Reconciliation tool sign-offs', 'WD+8', 'Reconciliation tool', 'RPT-0142: GL account balance report', ''],
  ['FCR-05', 'Ireland month-end close checklist', 'Each month the Ireland country controller completes the close checklist and reviews the entity trial balance against the prior month before submission to the group.', 'The Ireland entity accounts are complete when submitted.', 'R-FCR-05', 'Errors in the Ireland accounts reach the consolidation.', 'FCR', e('Aoife Brennan'), 'Aoife Brennan', 'Daniel Mensah', 'Monthly', 'Manual', 'Detective', 'Yes', '', 'IE01', 'Accrued liabilities; Prepaid expenses & other current assets', 'Completeness', 'Signed close checklist', 'WD+4', '', '', ''],
  ['FCR-04', 'Consolidation review', 'Each quarter the consolidation is reviewed: eliminations, FX translation and the disclosure checklist.', 'The consolidated accounts are complete and accurate.', 'R-FCR-04', 'Consolidation errors misstate the group accounts.', 'FCR', e('Tom Hughes'), 'Grace Liu', 'Tom Hughes', 'Quarterly', 'IT-dependent', 'Detective', 'Yes', '', 'HG01', 'FX gains/losses & derivatives', 'Presentation', 'Consolidation pack signed', 'WD+12', 'Consolidation tool', '', ''],
  ['SBC-01', 'Equity movements reconciliation', 'Share capital and reserve movements are reconciled to the share register and board minutes each quarter.', 'Equity is complete and accurate.', 'R-SBC-01', 'Equity movements are misstated.', 'SBC', e('Tom Hughes'), 'Grace Liu', 'Tom Hughes', 'Quarterly', 'Manual', 'Detective', 'No', '', 'HG01', 'Equity (share capital, APIC, RE, AOCI)', 'Accuracy', 'Reconciliation to the register', 'WD+10', '', '', ''],
  ['ELC-01', 'Code of conduct attestation', 'All finance staff confirm each year that they have read and follow the code of conduct.', 'Tone at the top is set and acknowledged.', 'R-ELC-01', 'Staff are unaware of expected conduct.', 'ELC', e('Laura Bennett'), 'Joseph Adeyemi', 'Laura Bennett', 'Yearly', 'Manual', 'Preventive', 'Yes', '', 'HG01', '', '', 'Attestation records', 'Year end', '', '', ''],
  ['ITGC-01', 'ERP user access review', 'Each quarter application owners review ERP user access and remove access that is no longer needed.', 'Only authorised users can access the ERP.', 'R-ITGC-01', 'Unauthorised access to financial data and transactions.', 'ITGC', e('Nadia Hussain'), 'Nadia Hussain', 'Kieran Moss', 'Quarterly', 'IT-dependent', 'Detective', 'Yes', '', 'HG01', '', '', 'Signed access review', 'Quarter end + 15 days', 'ERP (SAP S/4HANA)', 'RPT-0200: ERP user access listing', '']
]
const reportOf = s => s ? (s.match(/^([A-Z0-9-]+):\s*(.+)$/) || []) : []
book('04 RCM extract.xlsx', [
  readMe('Halden Group – RCM extract (as from the GRC tool; fictional)', ['Upload under Master data → Load or replace a whole list from a file → RCM extract.',
    'Owners are given by email and matched to the directory; preparers and reviewers by name.',
    'Entities are entity codes; FSLIs are separated by semicolons. Controls with a threshold get a risk assessment created automatically.',
    'Source systems, Key reports used and Interfaces fill the IT dependencies as drafts, each linked to its control. The Reports (IPE) tab adds their details.',
    'OTC-04 mentions an AI agent and P2P-04 an RPA bot, so the owner is prompted to name them when confirming.']),
  ['RCM', [['Control ID', 'Control name', 'Control description', 'Control objective', 'Risk ID', 'Risk description', 'Process', 'Control owner', 'Preparer', 'Reviewer', 'Frequency', 'Control type',
    'Preventive/Detective', 'Key control', 'Threshold', 'Entities', 'FSLIs', 'Assertions', 'Evidence retained', 'Due by', 'Source systems', 'Key reports used', 'Interfaces'],
    ...RCM.map(r => [...r.slice(0, 6), PROCESSES[r[6]], ...r.slice(7)])], [9, 32, 70, 40, 10, 46, 28, 36, 24, 34, 15, 13, 12, 10, 26, 30, 44, 22, 34, 14, 22, 36, 22]],
  ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy approach', 'Used in control(s)'],
    ['RPT-0142', 'GL account balance report', 'ERP (SAP S/4HANA)', 'Customised', 'Period and legal entity', 'Baselined; total agreed to the trial balance', 'TRS-01; FA-02; FCR-01; FCR-03'],
    ['RPT-0150', 'Credit limit change log', 'ERP (SAP S/4HANA)', 'Standard', 'Date range and company code', 'Row count agreed to the on-screen total', 'OTC-02'],
    ['RPT-0151', 'Aged debtors report', 'ERP (SAP S/4HANA)', 'Standard', 'Ageing date and company code', 'Total agreed to the AR control account', 'OTC-03'],
    ['RPT-0152', 'AR ageing by customer', 'ERP (SAP S/4HANA)', 'Query', 'Ageing date', 'Total agreed to the AR control account', 'OTC-03'],
    ['RPT-0161', 'Delivery and invoice listing', 'ERP (SAP S/4HANA)', 'Standard', 'Delivery dates', 'Row count agreed to the on-screen total', 'OTC-01'],
    ['RPT-0170', 'Vendor master change report', 'ERP (SAP S/4HANA)', 'Standard', 'Change date range', 'Row count agreed to the change log', 'P2P-01'],
    ['RPT-0172', 'GRNI report', 'ERP (SAP S/4HANA)', 'Standard', 'Period', 'Total agreed to the GRNI account', 'P2P-03'],
    ['RPT-0180', 'Stock ledger by location', 'ERP (SAP S/4HANA)', 'Standard', 'Period and plant', 'Total agreed to the inventory account', 'INV-01'],
    ['RPT-0190', 'Payroll register', 'PayFirst payroll', 'Standard', 'Pay period', 'Gross pay agreed to the payroll journal', 'PAY-01'],
    ['RPT-0191', 'Payroll register (Workday)', 'Workday', 'Standard', 'Pay period', 'Gross pay agreed to the payroll journal', 'PAY-02'],
    ['RPT-0200', 'ERP user access listing', 'ERP (SAP S/4HANA)', 'Standard', 'All users, roles', 'Row count agreed to the user table', 'ITGC-01']], [10, 32, 22, 12, 26, 44, 24]]
])

// ── 5. Scoping FY2026 ──
const IN = {
  UK01: ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Accounts payable', 'Accrued liabilities', 'Revenue', 'Compensation & benefits expense', 'Depreciation & amortisation'],
  IE01: ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Accounts payable', 'Revenue', 'Compensation & benefits expense'],
  US01: ['Cash & cash equivalents', 'Inventory, net (incl. reserves)', 'Cost of sales', 'Revenue', 'Deferred revenue / contract liabilities', 'Provisions, reserves & contingencies', 'Equity (share capital, APIC, RE, AOCI)'],
  CA01: ['Cash & cash equivalents', 'Inventory, net (incl. reserves)', 'Revenue', 'Equity (share capital, APIC, RE, AOCI)'],
  HG01: ['Goodwill', 'Borrowings / debt (current & non-current)', 'Income taxes payable / receivable', 'Equity (share capital, APIC, RE, AOCI)'],
  UK02: ['Property, plant & equipment, net', 'Right-of-use assets', 'Lease liabilities', 'Accrued liabilities']
}
book('05 Scoping FY2026.xlsx', [
  readMe('Halden Group – FY2026 scoping (fictional)', ['Upload in Scope and risk → Scoping summary → Load the scope from a file (choose FY2026). Needs the Scope and risk add-on.',
    'Each row names an entity and an FSLI. In scope: Y or N. No financial data.', 'Equity is in scope at US01 and CA01, but its only control (SBC-01) covers HG01 alone: a coverage gap on purpose.']),
  ['Scoping FY2026', [['Halden Group – FY2026 scope'], [], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'], ...Object.entries(IN).flatMap(([code, list]) => list.map(f => ['', code, f, '', 'Y']))], [14, 10, 50, 12, 10]]
])

// ── 6. FSLIs as filed ──
const filed = Object.keys(MAP).filter(f => f !== 'Short-term investments / marketable securities').concat(['Assets held for sale'])
book('06 FSLIs as filed.xlsx', [
  readMe('Halden Group – FSLIs as presented in the annual report and 20-F (fictional)', ['Type these under Master data → FSLIs as filed.',
    'On purpose: "Short-term investments" is in the matrix but not filed, and "Assets held for sale" is filed but not in the matrix.']),
  ['FSLIs as filed', [['FSLI', 'Filing'], ...filed.map(f => [f, '20-F'])], [50, 10]]
])

// ── 7. Records to complete by hand: what the uploads cannot carry ──
book('07 Records to complete by hand.xlsx', [
  readMe('Halden Group – values to type in Perfirma for the demo', ['The uploads create these records as drafts; type these values on each record (Edit) so the record pages and operator views are full.',
    'Tab "Key report RPT-0142": IT Dependencies → Reports (IPE) → RPT-0142 → Edit.', 'Tab "AI agent AGT-007": confirm OTC-04 with “AI used? Yes”, add a new AI use “Cash matching agent”, then open it under IT Dependencies → AI in controls → Edit.',
    'Tab "Service organisation": confirm PAY-01 with “Service organisation involved? Yes” and add PayFirst.', 'Tab "Regulations": on each control, Edit → Additional regulation covered.']),
  ['Key report RPT-0142', [['Field', 'Value'],
    ['Business owner', 'Victoria Shaw'], ['IT owner', 'Nadia Hussain'], ['Key report', 'Yes'], ['What it is for', 'The closing balance of every GL account, by legal entity, for one month. Used to reconcile cash and review balances.'],
    ['Technical name', 'ZFGL_ACCT_BAL_01'], ['Nature', 'IT system-generated'], ['Source system', 'ERP (SAP S/4HANA)'], ['Uses a reporting tool', 'No'], ['Key parameters', 'the period and the legal entity'],
    ['In scope for ITGCs', 'Yes'], ['Type of report', 'Customised'], ['Last modification date', '14/03/2025'], ['Baselined report', 'Yes'],
    ['Can be extracted to PDF', 'Yes'], ['Total visible on screen', 'Yes'], ['Row count visible on screen', 'Yes'], ['Data tables', 'GL_ACCOUNTS, GL_BALANCES, GL_PERIODS'], [],
    ['Key fields (Data → Add a field)', ''], ['Field | Key | Type | Source | Controls ensuring accuracy', ''],
    ['Account number | Yes | Raw | GL_ACCOUNTS | New accounts approved by the controller', ''], ['Legal entity | Yes | Raw | GL_BALANCES | Entity set-up approved', ''],
    ['Period | Yes | Raw | GL_PERIODS | Period close controls', ''], ['Closing balance | Yes | Calculated | GL_BALANCES | Baseline test of the report logic', ''],
    ['Account description | No | Raw | GL_ACCOUNTS |', ''], ['Currency | No | Raw | GL_BALANCES |', '']], [50, 90]],
  ['AI agent AGT-007', [['Field', 'Value'],
    ['AI ID', 'AGT-007'], ['Name', 'Cash matching agent'], ['Type of AI use', 'Agent'], ['Model', '[the model the vendor names]'], ['Provider', '[vendor]'], ['Owner', 'Nadia Hussain'], ['Business owner', 'Victoria Shaw'],
    ['What it is for', 'Suggests which bank receipts match open invoices and flags the ones it cannot match. It never posts or approves anything.'],
    ['How much it does on its own', 'Suggest only'], ['Inputs, one per line', 'Bank statement feed\nOpen AR items from the ERP\nMatching rules'],
    ['Outputs, one per line', 'Proposed matches\nConfidence score\nExceptions with a reason\nRun log ID'], ['Version relied on', '3.2'], ['Hosted', 'Vendor'], ['In scope for ITGCs', 'Yes'],
    ['Validated on', '15/09/2026'], ['How it was validated', 'Run on 400 past items and compared with manual matching'], ['How it is monitored', 'A monthly sample is re-checked by the AR manager'],
    ['Inputs, outputs and overrides logged', 'Yes, Yes, Yes'], ['Guardrails, one per line', 'No write access to the ERP\nAmounts must match exactly\nA person approves every match\nEvery run is logged'],
    ['Used in', 'OTC-04 (link it from the control)']], [36, 100]],
  ['Service organisation', [['Field', 'Value'], ['Name', 'PayFirst'], ['What they do', 'Run payroll for the UK and Ireland'], ['SOC report', 'SOC 1 Type II'], ['SOC period end', '30/09/2026'],
    ['Bridge letter until', '31/12/2026'], ['Used in', 'PAY-01']], [30, 60]],
  ['Regulations', [['Control', 'Additional regulation covered'], ['TRS-01', 'SOX; UK Corporate Governance Code Provision 29'], ['FCR-01', 'SOX; Provision 29'], ['P2P-01', 'SOX; Fraud'],
    ['PAY-01', 'SOX; UK GDPR'], ['OTC-04', 'SOX; EU AI Act'], ['ITGC-01', 'SOX; DORA']], [12, 60]]
])

// ── 8. Documents for the control workflow (step 1, then Draft steps) ──
fs.writeFileSync(here('08 TRS-01 Bank reconciliation SOP.txt'), [
  'Halden Group – TRS-01 Monthly bank reconciliation – standard operating procedure (fictional)', '',
  '1. On working day 3, run the GL account balance report (RPT-0142) in SAP for the month and each legal entity, and save it as a PDF.',
  '2. Download the month-end statement for each bank account from the banking portal.',
  '3. Agree the closing balance of each cash account in the report to the bank statement.',
  '4. List every difference on the reconciliation template, with its date and reason.',
  '5. Investigate any reconciling item older than 30 days and record the action taken.',
  '6. Attach the report PDF, the statements and the template to the evidence folder.',
  '7. The Treasury Manager signs the reconciliation as preparer by working day 5.',
  '8. The Group Treasurer reviews the reconciliation and the old items, and signs off or sends it back with questions.', ''].join('\n'))
const t = (s, who, line) => `${s} --> ${s.replace(/:(\d\d)\.000$/, (m, x) => ':' + String(Math.min(59, +x + 6)).padStart(2, '0') + '.000')}\n<v ${who}>${line}\n`
fs.writeFileSync(here('09 P2P-01 walkthrough call.vtt'), 'WEBVTT\n\n' + [
  ['00:00:02.000', 'Joseph Adeyemi', 'Thanks Ravi. Can you walk me through how a supplier bank change is handled?'],
  ['00:00:09.000', 'Ravi Patel', 'Sure. The request comes in by email or the supplier portal. We never act on the email alone.'],
  ['00:00:16.000', 'Ravi Patel', 'First we call the supplier back on the number we already hold in SAP, not the one in the email.'],
  ['00:00:24.000', 'Ravi Patel', 'If they confirm, the AP clerk enters the change in SAP and attaches the call-back note.'],
  ['00:00:31.000', 'Ravi Patel', 'Then someone other than the clerk approves the change in the workflow. Usually me.'],
  ['00:00:38.000', 'Joseph Adeyemi', 'And is there a check after the fact?'],
  ['00:00:42.000', 'Ravi Patel', 'Yes, at month end I run the vendor master change report and tick every change to its call-back note.'],
  ['00:00:50.000', 'Ravi Patel', 'Anything without a note I escalate to Daniel and we block the supplier until it is cleared.'],
  ['00:00:57.000', 'Joseph Adeyemi', 'Where is the evidence kept?'],
  ['00:01:01.000', 'Ravi Patel', 'The signed report and the call-back notes go in the P2P-01 folder on SharePoint.']
].map(([s, w, l]) => t(s, w, l)).join('\n'))
console.log('wrote 08 TRS-01 Bank reconciliation SOP.txt, 09 P2P-01 walkthrough call.vtt')
