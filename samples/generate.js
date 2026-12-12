// Builds the Senegal Corp sample files, in the formats Perfirma's
// uploads read. Run: node samples/generate.js   (writes samples/*.xlsx)
//
// The data hangs together across files: entities, FSLIs, accounts and
// processes in the RCM and the scoping file are the ones in the structure and
// the matrix. A few things are deliberately wrong so the checks have
// something to find (listed in samples/README.md).
const XLSX = require('xlsx')
const fs = require('fs')
const path = require('path')
const here = (...p) => path.join(__dirname, ...p)

// Read as UTF-8 text (with or without a byte-order mark), so dashes and accents survive.
const readCsv = f => XLSX.utils.sheet_to_json(XLSX.read(fs.readFileSync(here('source', f), 'utf8').replace(/^\uFEFF/, ''), { type: 'string' }).Sheets.Sheet1, { defval: '' })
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
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [110]]

// ── 1. Group structure: segment and entities only, no financial data ──
const ENTITIES = [
  ['SC01', 'Senegal Corp SA', 'Group', 'West Africa', 'Senegal', ''],
  ['SN01', 'Senegal Corp Distribution SA', 'Consumer', 'West Africa', 'Senegal', 'SC01'],
  ['CI01', 'Senegal Corp Côte d’Ivoire SA', 'Consumer', 'West Africa', 'Côte d\'Ivoire', 'SC01'],
  ['SN02', 'Senegal Corp Logistique SARL', 'Industrial', 'West Africa', 'Senegal', 'SC01'],
  ['SN03', 'Senegal Corp Assurances SA', 'Financial services', 'West Africa', 'Senegal', 'SC01'],
  ['ML01', 'Senegal Corp Industries Mali SA', 'Industrial', 'West Africa', 'Mali', 'SC01']
]
book('01 Group structure.xlsx', [
  readMe('Senegal Corp – group structure', ['Upload under Master data → Group structure.', 'Segment and entities only, each with a unique entity code. No financial data.',
    'Each entity is in exactly one segment; the parent is given by its code.']),
  ['Group structure', [['Senegal Corp – group structure (illustrative)'], [], ['Entity code', 'Entity name', 'Segment', 'Region', 'Country', 'Parent entity'], ...ENTITIES],
    [12, 24, 20, 10, 18, 14]]
])

// ── 2. FSLI × chart of accounts × business process ──
const PROCESSES = { OTC: 'Order-to-Cash', P2P: 'Procure-to-Pay', INV: 'Inventory & Cost Accounting', FA: 'Fixed Assets & Capitalised Costs', LSE: 'Leases',
  PAY: 'Payroll & Benefits', SBC: 'Equity & Stock-Based Comp', TRS: 'Treasury & Cash Mgmt', DEBT: 'Debt & Financing', TAX: 'Income Taxes',
  BCG: 'Business Combinations, Goodwill & Intangibles', FCR: 'Financial Close & Reporting', ELC: 'Entity-Level Controls', ITGC: 'IT General Controls' }
// For each FSLI: the primary process(es) that initiate or record it, and the secondary ones that feed, estimate or present it.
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
// Entity-level controls and IT general controls are pervasive: one row per FSLI, no account.
for (const f of Object.keys(MAP)) {
  const t = accounts.find(a => a.FSLI === f)['Account type']
  matrix.push([f, STATEMENT(t), '', '', PROCESSES.ELC, 'ELC', 'Pv'], [f, STATEMENT(t), '', '', PROCESSES.ITGC, 'ITGC', 'Pv'])
}
book('02 FSLI matrix.xlsx', [
  readMe('Senegal Corp – FSLI × chart of accounts × business process', ['Upload under Master data → FSLI matrix.', 'One row per account and process: P = primary (initiates or records the balance),',
    'S = secondary (feeds, estimates or presents it), Pv = pervasive (entity-level controls and ITGC, one row per FSLI).', 'Each account sits under one FSLI. No financial data.']),
  ['FSLI x CoA x process', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Process code', 'Relation'], ...matrix], [44, 16, 15, 40, 40, 13, 9]]
])

// ── 3. Active Directory ──
const names = readCsv('directory_names.csv')
const ids = new Map(names.map((p, i) => [p.Name, 'E' + String(1001 + i)]))
const email = n => n.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@senegalcorp.example'
const LEAVER = 'Mamadou Cisse'
const directory = names.map(p => [ids.get(p.Name), p.Name, email(p.Name), p.Title, p.Department, p.Manager ? ids.get(p.Manager) : '', p.Name === LEAVER ? 'Leaver' : 'Active'])
book('03 Active Directory.xlsx', [
  readMe('Senegal Corp – Active Directory extract', ['Upload under Master data → Active Directory.', 'Unique employee ID and email per person; managers by employee ID.',
    `${LEAVER} is marked as a leaver, so the controls they still own are flagged.`]),
  ['Directory', [['Employee ID', 'Display name', 'Email', 'Title', 'Department', 'Manager ID', 'Status'], ...directory], [12, 20, 40, 40, 20, 12, 9]]
])

// ── 4. RCM extract from the GRC ──
const e = n => email(n)
const RCM = [
  // id, name, description, objective, risk id, risk, process code, owner email, frequency, type, key, threshold, entities, FSLIs
  ['OTC-01', 'Revenue cut-off review', 'At each month end, the revenue accountant reviews deliveries in the last and first five days of the month against invoicing and confirms revenue is recorded in the right period.',
    'Revenue is recorded in the correct period.', 'R-OTC-01', 'Revenue is recorded in the wrong period around month end.', 'OTC', e('Mariama Ba'), 'Monthly', 'Manual', 'Yes', 'No', 'SN01; CI01', 'Revenue'],
  ['OTC-02', 'Credit limit approval', 'New and increased customer credit limits are approved in the ERP by the credit control manager before orders are released.',
    'Sales are made only to customers within approved credit.', 'R-OTC-02', 'Goods are shipped to customers who cannot pay, and receivables are overstated.', 'OTC', e('Ousmane Faye'), 'When it happens', 'IT-dependent', 'Yes', 'No', 'SN01; CI01; SN02', 'Accounts receivable, net (incl. allowance)'],
  ['OTC-03', 'Bad debt provision review', 'Each quarter the AR supervisor reviews aged debt over 90 days and adjusts the bad debt provision; balances over XOF 30,000,000 are assessed individually.',
    'Receivables are stated at their recoverable amount.', 'R-OTC-03', 'The bad debt provision is understated.', 'OTC', e('Mamadou Cisse'), 'Quarterly', 'Manual', 'Yes', 'Over XOF 30,000,000 assessed individually', 'SN01; CI01', 'Accounts receivable, net (incl. allowance)'],
  ['OTC-04', 'Three-way match on sales invoices', 'The ERP matches each sales invoice to the order and the delivery note and blocks unmatched invoices.',
    'Only goods delivered are invoiced.', 'R-OTC-04', 'Customers are invoiced for goods not delivered.', 'OTC', e('Babacar Gaye'), 'Continuous', 'Automated', 'Yes', 'No', 'SN02', 'Revenue'],
  ['OTC-05', 'Deferred revenue roll-forward', 'The revenue controller reconciles the deferred revenue balance each month and reviews releases against contract milestones.',
    'Contract liabilities are complete and released correctly.', 'R-OTC-05', 'Revenue is recognised before it is earned.', 'OTC', e('Babacar Gaye'), 'Monthly', 'Manual', 'Yes', 'No', 'SN02', 'Deferred revenue / contract liabilities'],
  ['P2P-01', 'Supplier bank detail change review', 'Every change to a supplier’s bank details is verified by a call-back to the supplier and approved by someone other than the requester; the monthly change report is reviewed.',
    'Payments go only to genuine supplier accounts.', 'R-P2P-01', 'A fraudster changes a supplier’s bank account and payments go to the wrong place.', 'P2P', e('Seynabou Toure'), 'Monthly', 'IT-dependent', 'Yes', 'No', 'SN01; CI01; SN02; SN03', 'Accounts payable; Cash & cash equivalents'],
  ['P2P-02', 'Purchase invoice three-way match', 'The ERP matches each purchase invoice to the purchase order and goods receipt within tolerance before payment.',
    'Only goods and services received are paid for.', 'R-P2P-02', 'Invoices are paid for goods not received.', 'P2P', e('Alioune Mendy'), 'Continuous', 'Automated', 'Yes', 'No', 'SN01; CI01; SN02; SN03', 'Accounts payable'],
  ['P2P-03', 'Accruals review', 'At month end the financial controller reviews goods received not invoiced and other accruals over XOF 15,000,000 against supporting evidence.',
    'Liabilities are complete at period end.', 'R-P2P-03', 'Accrued liabilities are understated.', 'P2P', e('Rokhaya Sy'), 'Monthly', 'Manual', 'Yes', 'Over XOF 15,000,000', 'SN01; CI01; SN02; SN03', 'Accrued liabilities'],
  ['INV-01', 'Inventory count reconciliation', 'Cycle count results are reconciled to the stock ledger and differences over XOF 6,000,000 are investigated and approved before adjustment.',
    'Inventory quantities in the ledger exist.', 'R-INV-01', 'Inventory is overstated.', 'INV', e('Ibrahima Sow'), 'Quarterly', 'Manual', 'Yes', 'Over XOF 6,000,000', 'SN01; CI01; SN02', 'Inventory, net (incl. reserves); Cost of sales'],
  ['FA-01', 'Capital expenditure approval', 'Capital purchases over XOF 3,000,000 are approved against the capex budget before the order is raised.',
    'Only approved assets are capitalised.', 'R-FA-01', 'Expenses are capitalised as assets.', 'FA', e('Rokhaya Sy'), 'When it happens', 'Manual', 'No', 'Over XOF 3,000,000', 'SN03', 'Property, plant & equipment, net'],
  ['FA-02', 'Depreciation run review', 'The monthly depreciation run is reviewed against the prior month and asset additions and disposals.',
    'Depreciation is complete and accurate.', 'R-FA-02', 'Depreciation is misstated.', 'FA', e('Ndeye Thiam'), 'Monthly', 'IT-dependent', 'No', 'No', 'SN01; CI01', 'Depreciation & amortisation'],
  ['LSE-01', 'New lease review', 'Each new lease is reviewed for IFRS 16 / SYSCOHADA recognition and the right-of-use asset and liability calculated and approved.',
    'Leases are recognised completely and accurately.', 'R-LSE-01', 'Leases are not recognised.', 'LSE', e('Nafissatou Dia'), 'When it happens', 'Manual', 'Yes', 'No', 'SN03', 'Right-of-use assets; Lease liabilities'],
  ['PAY-01', 'Payroll variance review', 'Each month the payroll is compared with the prior month and budget; movements over 5% are explained before payment.',
    'Payroll is paid only to valid employees at the right amounts.', 'R-PAY-01', 'Ghost employees or wrong pay rates.', 'PAY', e('Aminata Diallo'), 'Monthly', 'Manual', 'Yes', 'Movements over 5%', 'SN01; CI01; SN02; SN03', 'Compensation & benefits expense'],
  ['TRS-01', 'Bank reconciliations', 'All bank accounts are reconciled monthly and reconciling items over 30 days are investigated.',
    'Cash is complete and exists.', 'R-TRS-01', 'Cash is misstated or misappropriated.', 'TRS', e('Serigne Mbacke'), 'Monthly', 'Manual', 'Yes', 'No', 'SN01; CI01; SN02; SN03', 'Cash & cash equivalents'],
  ['TRS-02', 'Payment run approval', 'Each payment run is approved by two authorised signatories in the banking portal.',
    'Only authorised payments are made.', 'R-TRS-02', 'Unauthorised payments.', 'TRS', e('Sokhna Diouf'), 'Weekly', 'IT-dependent', 'Yes', 'No', 'SN01; CI01; SN02; SN03', 'Cash & cash equivalents; Accounts payable'],
  ['DEBT-01', 'Covenant compliance review', 'Each quarter the treasury team calculates covenant ratios and the CFO reviews them against the facility agreement.',
    'Borrowings are correctly classified and covenant breaches identified.', 'R-DEBT-01', 'A covenant breach is missed and debt is misclassified.', 'DEBT', e('Marie Sagna'), 'Quarterly', 'Manual', 'Yes', 'No', 'SN03', 'Borrowings / debt (current & non-current); Interest income / expense'],
  ['TAX-01', 'Tax provision review', 'The quarterly tax provision is prepared by the tax adviser and reviewed by the group financial controller.',
    'Income tax balances are accurate.', 'R-TAX-01', 'Tax balances are misstated.', 'TAX', 'j.smith@taxadvisers.example', 'Quarterly', 'Manual', 'Yes', 'No', 'SN01', 'Income taxes payable / receivable; Income tax expense / provision'],
  ['BCG-01', 'Goodwill impairment test', 'Each year the goodwill impairment model is prepared and the key assumptions are reviewed and approved by the Group CFO.',
    'Goodwill is not carried above its recoverable amount.', 'R-BCG-01', 'Goodwill is impaired but not written down.', 'BCG', e('Aminata Diallo'), 'Yearly', 'Manual', 'Yes', 'No', 'SN01; CI01; SN02; SN03', 'Goodwill'],
  ['FCR-01', 'Journal entry review', 'Manual journals over XOF 60,000,000 are reviewed and approved by someone other than the preparer before posting.',
    'Only valid, approved journals are posted.', 'R-FCR-01', 'Erroneous or fraudulent journals are posted.', 'FCR', e('Moussa Ndiaye'), 'Monthly', 'IT-dependent', 'Yes', 'Over XOF 60,000,000', 'SN01; CI01; SN02; SN03', 'Accrued liabilities; Provisions, reserves & contingencies'],
  ['FCR-02', 'Provisions review', 'Each quarter legal and other provisions are reviewed with the legal team and updated.',
    'Provisions are complete and measured correctly.', 'R-FCR-02', 'Provisions are understated.', 'FCR', e('Fatou Sarr'), 'Quarterly', 'Manual', 'Yes', 'No', 'SN03', 'Provisions, reserves & contingencies'],
  ['SBC-01', 'Equity movements reconciliation', 'Share capital and reserve movements are reconciled to the share register and board minutes each quarter.',
    'Equity is complete and accurate.', 'R-SBC-01', 'Equity movements are misstated.', 'SBC', e('Aminata Diallo'), 'Quarterly', 'Manual', 'No', 'No', 'SC01', 'Equity (share capital, APIC, RE, AOCI)'],
  ['ELC-01', 'Code of conduct attestation', 'All finance staff confirm each year that they have read and follow the code of conduct.',
    'Tone at the top is set and acknowledged.', 'R-ELC-01', 'Staff are unaware of expected conduct.', 'ELC', e('Aminata Diallo'), 'Yearly', 'Manual', 'Yes', 'No', 'SC01', ''],
  ['ITGC-01', 'ERP user access review', 'Each quarter application owners review ERP user access and remove access that is no longer needed.',
    'Only authorised users can access the ERP.', 'R-ITGC-01', 'Unauthorised access to financial data and transactions.', 'ITGC', e('Cheikh Fall'), 'Quarterly', 'Manual', 'Yes', 'No', 'SC01', '']
]
// What each control relies on: its system, and a report if it is IT-dependent.
const SYSTEM_OF = { TRS: 'Banking portal', PAY: 'Payroll system' }
const itOf = r => r[9] === 'Manual' ? ['', ''] : [SYSTEM_OF[r[6]] ?? 'ERP (SAP)', r[9] === 'IT-dependent' ? 'RPT-' + r[0] : '']
book('04 RCM extract.xlsx', [
  readMe('Senegal Corp – RCM extract (as from the GRC tool)', ['Upload under Master data → RCM extract. The GRC stays the source of truth: refresh by uploading a new extract.',
    'Owners are given by email and matched to the directory. Processes are the business processes of the FSLI matrix.',
    'Entities are entity codes; FSLIs are separated by semicolons (FSLI names contain commas).',
    'Controls with a threshold get a risk assessment created automatically, to be completed under RCM.', 'Source systems and Key reports used fill the IT landscape as drafts. The Reports (IPE) tab adds their details.']),
  ['RCM', [['Control ID', 'Control name', 'Control description', 'Control objective', 'Risk ID', 'Risk description', 'Process', 'Control owner', 'Frequency', 'Control type',
    'Key control', 'Threshold', 'Entities', 'FSLIs', 'Source systems', 'Key reports used'], ...RCM.map(r => [...r.slice(0, 6), PROCESSES[r[6]], ...r.slice(7), ...itOf(r)])], [9, 34, 70, 40, 10, 50, 30, 38, 15, 13, 11, 30, 24, 50, 22, 12]],
  ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy approach', 'Used in control(s)'],
    ...RCM.filter(r => itOf(r)[1]).map(r => [itOf(r)[1], r[1] + ' report', itOf(r)[0], 'Standard', 'Period under review', 'Row count agreed to the on-screen total', r[0]])], [10, 40, 20, 12, 24, 40, 12]]
])

// ── 5. Scoping for FY2026 ──
const IN = {
  SN01: ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Goodwill', 'Accounts payable', 'Accrued liabilities', 'Income taxes payable / receivable',
    'Equity (share capital, APIC, RE, AOCI)', 'Cost of sales', 'Compensation & benefits expense', 'Depreciation & amortisation'],
  CI01: ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Goodwill', 'Accounts payable', 'Accrued liabilities', 'Equity (share capital, APIC, RE, AOCI)',
    'Cost of sales', 'Compensation & benefits expense', 'Depreciation & amortisation'],
  SN02: ['Cash & cash equivalents', 'Accounts receivable, net (incl. allowance)', 'Goodwill', 'Accounts payable', 'Accrued liabilities', 'Deferred revenue / contract liabilities',
    'Equity (share capital, APIC, RE, AOCI)', 'Revenue', 'Cost of sales', 'Compensation & benefits expense'],
  SN03: ['Cash & cash equivalents', 'Property, plant & equipment, net', 'Right-of-use assets', 'Goodwill', 'Accounts payable', 'Accrued liabilities', 'Borrowings / debt (current & non-current)',
    'Provisions, reserves & contingencies', 'Equity (share capital, APIC, RE, AOCI)', 'Compensation & benefits expense', 'Lease liabilities']
}
const revenueAccount = accounts.find(a => a.FSLI === 'Revenue')['Account number']
const scoping = [
  // A whole segment at once: revenue for every Consumer entity.
  ['Consumer', '', 'Revenue', '', 'Y'],
  ...Object.entries(IN).flatMap(([code, fs]) => fs.map(f => ['', code, f, '', 'Y'])),
  // An account in scope: brings its FSLI in at that entity.
  ['', 'SN01', '', revenueAccount, 'Y'],
  // Out of scope this year: kept in the file, marked N.
  ['', 'ML01', 'Inventory, net (incl. reserves)', '', 'N']
]
book('05 Scoping FY2026.xlsx', [
  readMe('Senegal Corp – FY2026 scoping', ['Upload in Scope and risk → Scoping summary → Load the scope from a file (choose FY2026). It replaces the year’s scope.',
    'Each row names an entity (or a whole segment, region or country) and an FSLI or an account. In scope: Y or N.', 'NO FINANCIAL DATA: the amounts behind the scoping stay in the company’s scoping workpaper.',
    'Some cells in scope have no control in the RCM on purpose: the coverage gap report shows them.']),
  ['Scoping FY2026', [['Senegal Corp – FY2026 scope'], [], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'], ...scoping], [20, 10, 50, 12, 10]]
])

// ── 6. FSLIs as filed (typed in under Master data → FSLIs as filed) ──
const filed = Object.keys(MAP).filter(f => f !== 'Short-term investments / marketable securities').concat(['Assets held for sale'])
book('06 FSLIs as filed in the 20-F.xlsx', [
  readMe('Senegal Corp – FSLIs as presented in the FY2025 20-F (Senegal Corp is a foreign private issuer)', ['Enter these under Master data → FSLIs as filed (one record each, filing 20-F).',
    'Two differences with the FSLI matrix on purpose: "Short-term investments" is in the matrix but not filed, and "Assets held for sale" is filed but not in the matrix.']),
  ['FSLIs as filed', [['FSLI', 'Filing'], ...filed.map(f => [f, '20-F'])], [50, 10]]
])
