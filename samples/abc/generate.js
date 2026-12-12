// Builds "ABC plc demo.sql": the ABC plc Consumer order-to-cash demo, from the OTC RCM
// and process narrative (6 key controls, 17 reports, 9 systems, 2 AI agents, a BOT, an
// automated control), with the flowchart signed by four of its five teams, CON-06's
// workflow, control runs for 2026 and three questions from the first line.
// Illustrative only: every email ends in @abc.example.
//
//   node samples/abc/generate.js
//
// Then: create a company called exactly "ABC plc" in Perfirma, and run the .sql file in
// the Supabase SQL editor. It fills that company; it refuses if the company has controls.
const fs = require('fs')
const path = require('path')

const q = v => v === null || v === undefined ? 'null' : typeof v === 'boolean' || typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`
const j = v => `${q(JSON.stringify(v))}::jsonb`
const id = k => `pg_temp.i(${q(k)})`
const ORG = 'pg_temp.org()'; const UID = 'pg_temp.uid()'
const out = []
const ins = (table, rows) => { if (!rows.length) return
  const cols = Object.keys(rows[0])
  out.push(`insert into public.${table} (${cols.join(', ')}) values\n` + rows.map(r => '  (' + cols.map(c => r[c] && r[c].raw ? r[c].raw : q(r[c])).join(', ') + ')').join(',\n') + ';\n') }
const raw = s => ({ raw: s })
const ref = k => raw(id(k))
const P = e => ref('P:' + e)
// Every prepared record is approved by the company's administrator (single-admin waiver).
const approved = (at = '2026-11-10') => ({ status: 'approved', prepared_by: raw(UID), prepared_at: `${at} 09:00+00`, approved_by: raw(UID), approved_at: `${at} 15:00+00`, sod_waived: true })

// ── people and teams ──
// From "ABC plc OTC_Org_Chart_People.xlsx": every person, title and reporting line as given.
// The chart has no teams, so each is put in the team of the area they work in, named as the
// flowchart's lanes are; Amelia Ross (the second line) is added to answer consultations.
const people = [
  ['E100', 'Amelia Ross', 'Head of Internal Controls', 'SOX office', 'E001'],
  ['E001', 'Helen Marsh', 'Group CFO', 'Group Finance', null],
  ['E002', 'James Holloway', 'Financial Controller – Consumer', 'Consumer Finance', 'E001'],
  ['E003', 'Richard Hale', 'Segment CFO – Industrial', 'Industrial Finance', 'E001'],
  ['E004', 'David Chen', 'Head of Finance – Financial services', 'Financial Services Finance', 'E001'],
  ['E005', 'Rachel Moore', 'Group Head of IT Applications', 'Group IT', 'E001'],
  ['E006', 'Sarah Whitfield', 'Head of Commercial Finance', 'Commercial Finance', 'E002'],
  ['E007', 'Priya Raman', 'Pricing Manager', 'Commercial Finance', 'E006'],
  ['E008', 'Tom Okafor', 'Pricing Analyst', 'Commercial Finance', 'E007'],
  ['E009', 'Oliver Grant', 'Commercial Finance Manager', 'Commercial Finance', 'E006'],
  ['E010', 'Hannah Patel', 'Commercial Finance Analyst', 'Commercial Finance', 'E009'],
  ['E011', 'Laura Bennett', 'Revenue Accounting Lead', 'Revenue Accounting', 'E002'],
  ['E012', 'Daniel Mensah', 'Credit Control Manager', 'Credit Control', 'E002'],
  ['E013', 'Emma Clarke', 'Credit Control Analyst', 'Credit Control', 'E012'],
  ['E014', 'Ben Cartwright', 'AR Supervisor', 'Accounts Receivable', 'E012'],
  ['E015', 'Sofia Martins', 'AR Analyst', 'Accounts Receivable', 'E014'],
  ['E016', 'Fiona Gallagher', 'Financial Controller – Industrial', 'Industrial Finance', 'E003'],
  ['E017', 'Michael Brandt', 'Revenue Controller', 'Industrial Revenue', 'E016'],
  ['E018', 'Chloe Dubois', 'Revenue Accountant', 'Industrial Revenue', 'E017'],
  ['E019', 'Jonas Becker', 'Billing Supervisor', 'Industrial Revenue', 'E017'],
  ['E020', 'Katrin Weber', 'Credit Manager', 'Industrial Credit', 'E016'],
  ['E021', 'Nadia Volkova', 'Credit Risk Analyst', 'Industrial Credit', 'E020'],
  ['E022', 'Aisha Khan', 'Master Data Lead', 'Master Data', 'E016'],
  ['E023', 'Lukas Fischer', 'Master Data Specialist', 'Master Data', 'E022'],
  ['E024', 'Elena Rossi', 'Head of Lending Finance', 'Lending Finance', 'E004'],
  ['E025', 'George Turner', 'Credit Accounting Manager', 'Lending Finance', 'E024'],
  ['E026', 'Ana Kowalski', 'Credit Accountant', 'Lending Finance', 'E025'],
  ['E027', 'Claire Moreau', 'CFO – Insurance SA', 'Insurance Finance', 'E004'],
  ['E028', 'Isabelle Fontaine', 'Insurance Finance Manager', 'Insurance Finance', 'E027'],
  ['E029', 'Pierre Laurent', 'Insurance Finance Analyst', 'Insurance Finance', 'E028'],
  ['E030', 'Mohammed Ali', 'Operational Risk Manager', 'Operational Risk', 'E004'],
  ['E031', 'Grace Thompson', 'Operational Risk Analyst', 'Operational Risk', 'E030'],
  ['E032', 'Kwame Asante', 'Cash Operations Supervisor', 'Cash Operations', 'E004'],
  ['E033', 'Lucy Evans', 'Cash Operations Analyst', 'Cash Operations', 'E032'],
  ['E034', 'Marc de Vries', 'ERP Application Owner (IT)', 'Group IT', 'E005'],
  ['E035', 'Ravi Sharma', 'ERP Application Owner (IT)', 'Group IT', 'E005'],
  ['E036', 'Samuel Adeyemi', 'Loan System Owner (IT)', 'Group IT', 'E005']
]
const byName = Object.fromEntries(people.map(p => [p[1], p[0]]))
const email = n => n.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@abc.example'
ins('people', people.map(([e, n, t, team, m]) => ({ id: P(e), org_id: raw(ORG), employee_id: e, email: email(n), full_name: n, title: t, team, manager_employee_id: m, active: true })))

ins('entities', [
  { id: ref('E:ABC'), org_id: raw(ORG), code: 'ABC', name: 'ABC plc', segment: 'Group', business_unit: 'Group functions', region: 'Europe', country: 'United Kingdom', parent_code: null },
  { id: ref('E:RUK'), org_id: raw(ORG), code: 'RUK', name: 'Retail UK Ltd', segment: 'Consumer', business_unit: 'UK retail', region: 'Europe', country: 'United Kingdom', parent_code: 'ABC' },
  { id: ref('E:BEU'), org_id: raw(ORG), code: 'BEU', name: 'Brands Europe BV', segment: 'Consumer', business_unit: 'European brands', region: 'Europe', country: 'Netherlands', parent_code: 'ABC' }
])
ins('processes', [{ id: ref('PR:OTC'), org_id: raw(ORG), code: 'OTC', name: 'Order to cash' }])

// ── the service organisation and the systems ──
ins('service_orgs', [{ id: ref('V:BL'), org_id: raw(ORG), ref: 'VEN-BL', name: 'BlackLine', services: 'Account reconciliation platform (SaaS), hosted and run by the vendor',
  soc_report: 'soc1_type2', soc_period_start: '2025-10-01', soc_period_end: '2026-09-30', bridge_letter_until: '2026-12-31', opinion: 'unqualified', exceptions: 'None noted',
  subservice_orgs: 'Cloud hosting provider (carved out): physical security and infrastructure', soc_url: null, ...approved('2026-10-20') }])
const sys = [
  // ref, name, vendor, hosting, type, category, it owner, business owner, itgc [access, change, ops], extra
  ['SAP', 'SAP S/4HANA', 'SAP', 'hybrid', 'packaged', 'it_system', 'Marc de Vries', 'James Holloway', [1, 1, 1], { technical_name: 'S4P (production client 100)', version: 'S/4HANA 2023 FPS02', database_note: 'SAP HANA 2.0, hosted in the group data centre', sign_in: 'Single sign-on (Azure AD) with SAP role-based access', environments: 'DEV → QA → PRD, transports through ChaRM', user_count: '1,450', live_since: '2021-04-01',
    description: 'The core ERP for pricing, deliveries, billing, receivables and the general ledger.', scope_reason: 'Records revenue, receivables and the general ledger; every OTC control relies on it.' }],
  ['PWT', 'Pricing workflow tool', 'Pricing software vendor', 'saas', 'third_party', 'cloud_application', 'Ravi Sharma', 'Sarah Whitfield', [1, 1, 0], { description: 'Requests and approves list and promotional price changes before they are keyed into SAP.', scope_reason: 'The approved price change register (RPT-C02) comes from it.' }],
  ['WMS', 'Warehouse management system', 'WMS vendor', 'on_premise', 'packaged', 'it_system', 'Marc de Vries', 'Laura Bennett', [1, 1, 0], { description: 'Receives returned goods against an approved RMA and raises goods return notes.', scope_reason: 'Goods return notes support credit notes in CON-02.' }],
  ['CLM', 'Contract repository', 'CLM vendor', 'saas', 'third_party', 'cloud_application', 'Ravi Sharma', 'Sarah Whitfield', [1, 0, 0], { description: 'Holds the executed customer trade agreements and their rebate terms.', scope_reason: 'The rebate agent reads agreements from it (RPT-C10).' }],
  ['BI', 'BI / data warehouse', 'In-house', 'cloud', 'in_house', 'it_system', 'Ravi Sharma', 'Sarah Whitfield', [1, 1, 1], { description: 'Reporting layer over SAP: YTD net sales by customer.', scope_reason: 'YTD net sales (RPT-C09) drives the rebate recalculation.' }],
  ['BANK', 'Banking portal', 'Relationship bank', 'saas', 'third_party', 'cloud_application', 'Ravi Sharma', 'James Holloway', [1, 0, 0], { description: 'Daily bank statements (MT940) and remittance advices.', scope_reason: 'The bank statement is the starting point of cash application (CON-05).' }],
  ['RPA', 'RPA platform', 'RPA vendor', 'cloud', 'packaged', 'middleware', 'Rachel Moore', 'James Holloway', [1, 1, 1], { description: 'Runs the cash application BOT.', scope_reason: 'BOT-01 applies receipts automatically in CON-05.' }],
  ['AIP', 'AI agent platform', 'AI platform vendor', 'cloud', 'third_party', 'cloud_application', 'Rachel Moore', 'James Holloway', [1, 1, 1], { description: 'Hosts the credit note review and rebate recalculation agents, their prompts, versions and run logs.', scope_reason: 'Two key controls (CON-02, CON-04) rely on agents running here.' }],
  ['BL', 'BlackLine', 'BlackLine', 'saas', 'third_party', 'cloud_application', 'Marc de Vries', 'James Holloway', [1, 0, 0], { description: 'Account reconciliations: preparation, review and approval.', scope_reason: 'CON-06 is prepared and approved in it.', is_service_org: true, service_org_id: ref('V:BL') }]
]
ins('it_systems', sys.map(([r, name, vendor, hosting, type, category, it, biz, [a, c, o], x]) => ({
  id: ref('S:' + r), org_id: raw(ORG), ref: 'SYS-' + r, name, vendor, hosting, system_type: type, category, owner_person_id: P(byName[it]), business_owner_person_id: P(byName[biz]),
  itgc_in_scope: true, itgc_access: !!a, itgc_change: !!c, itgc_operations: !!o, segment: 'Consumer', region: 'Europe', country: 'United Kingdom',
  technical_name: null, version: null, database_note: null, sign_in: null, environments: null, user_count: null, live_since: null, description: null, scope_reason: null, is_service_org: false, service_org_id: null,
  ...x, ...approved('2026-11-03') })))

// ── the controls, as in the RCM ──
const C = [
  { ref: 'CON-01', name: 'Weekly price change review', sub: 'Pricing & promotions master data', risk: 'R-CON-01', riskText: 'Unauthorised or inaccurate changes to list or promotional prices lead to incorrect invoicing and misstated revenue.', assertions: 'Accuracy; Occurrence',
    objective: 'Price changes in the ERP are authorised and agree to the approved price list.', description: 'Weekly, the Pricing Analyst runs the ERP price condition change log and the price-changes-by-user report and agrees every change to an approved request in the pricing workflow (price, validity dates, customer/material). Any unmatched change, value difference or change made by a user outside the pricing team is investigated and corrected. The Pricing Manager reviews the completed reconciliation, report parameters and resolutions and signs off.',
    kind: 'detective', nature: 'it_dependent', freq: 'weekly', owner: 'Sarah Whitfield', ownerFn: 'Head of Commercial Finance', prep: 'Tom Okafor', prepFn: 'Pricing Analyst', rev: 'Priya Raman', revFn: 'Pricing Manager',
    reports: ['C01', 'C02', 'C03'], systems: ['SAP', 'PWT'], evidence: 'Signed reconciliation workpaper with report parameter screenshots; corrections evidenced in ERP.' },
  { ref: 'CON-02', name: 'AI-assisted credit note review', sub: 'Sales returns & credit notes', risk: 'R-CON-02', riskText: 'Invalid, duplicate or unauthorised credit notes reduce revenue and receivables inappropriately or conceal misappropriation.', assertions: 'Occurrence; Accuracy; Cut-off',
    objective: 'Credit notes are supported by a valid return or claim and approved within delegated authority.', description: "Monthly, an AI agent reviews every credit note above £5k against the goods return note, customer claim, approved RMA and original invoice. It rates each item and records its rationale, flagging missing support, duplicates, credits exceeding the original invoice, approvals outside delegated authority and unusual patterns by customer or user. The Credit Control Manager reviews all flagged items, re-performs the agent's conclusion on a random sample of 10 cleared items, and documents the outcome of each.",
    kind: 'detective', nature: 'it_dependent', freq: 'monthly', owner: 'James Holloway', ownerFn: 'Financial Controller – Consumer', prep: 'Emma Clarke', prepFn: 'Credit Control Analyst', rev: 'Daniel Mensah', revFn: 'Credit Control Manager',
    reports: ['C04', 'C05', 'C06'], systems: ['SAP', 'WMS', 'AIP'], ai: ['AI-01'], threshold: 'Credit notes above £5,000 are reviewed by the agent.', evidence: 'AI output log with reviewer annotations; sample re-performance workpaper; sign-off.' },
  { ref: 'CON-03', name: 'POD billing block', sub: 'Shipment & revenue cut-off', risk: 'R-CON-03', riskText: 'Revenue is recognised before control of goods passes to the customer, misstating revenue at period end.', assertions: 'Cut-off; Occurrence',
    objective: 'Revenue is only recognised when proof of delivery has been recorded.', description: 'The ERP is configured so a billing document can only be created once proof of delivery (POD) is posted against the delivery, and revenue is recorded in the period of the POD date. Deliveries without POD stay billing-blocked.',
    kind: 'preventive', nature: 'automated', freq: 'continuous', owner: 'Laura Bennett', ownerFn: 'Revenue Accounting Lead', prep: null, rev: 'Marc de Vries', revFn: 'ERP Application Owner (IT)',
    reports: ['C07'], systems: ['SAP'], evidence: 'Configuration snapshot; test-of-one evidence; change tickets for any configuration change.' },
  { ref: 'CON-04', name: 'AI-assisted rebate accrual recalculation', sub: 'Trade rebates & promotional accruals', risk: 'R-CON-04', riskText: 'Rebate and promotional accruals are incomplete or inaccurate, overstating net revenue.', assertions: 'Completeness; Accuracy; Valuation',
    objective: 'Rebate accruals reflect the terms of executed customer agreements and actual sales volumes.', description: 'Monthly, an AI agent reads executed trade agreements in the contract repository, extracts rebate tiers, rates and periods with clause references, and recalculates the expected accrual using YTD sales by customer. It compares this with the booked accrual and flags variances above 5% or £10k and agreements with no accrual. The Commercial Finance Manager checks the extracted terms against the source contract for 100% of new or amended agreements and 5 others, reviews every flagged variance, and approves any adjusting journal.',
    kind: 'detective', nature: 'it_dependent', freq: 'monthly', owner: 'Sarah Whitfield', ownerFn: 'Head of Commercial Finance', prep: 'Hannah Patel', prepFn: 'Commercial Finance Analyst', rev: 'Oliver Grant', revFn: 'Commercial Finance Manager',
    reports: ['C08', 'C09', 'C10', 'C11'], systems: ['SAP', 'BI', 'CLM', 'AIP'], ai: ['AI-02'], threshold: 'Variances above 5% or £10,000 are flagged.', evidence: 'Reviewed AI output with term verification ticks; variance explanations; approved journals.' },
  { ref: 'CON-05', name: 'BOT cash application with exception review', sub: 'Cash application', risk: 'R-CON-05', riskText: 'Customer receipts are not applied, or are applied to the wrong customer or invoice, misstating receivables.', assertions: 'Existence; Accuracy; Completeness',
    objective: 'All receipts are applied accurately to customer accounts on a timely basis.', description: 'Daily, a BOT loads the bank statement and remittances and auto-applies receipts that exactly match open items on invoice reference and amount. All other receipts (partial, short-paid, unidentified) go to an exception report. The AR Supervisor reviews the exceptions daily and agrees receipts in = auto-applied + exceptions to the bank statement total. Weekly, the AR Supervisor reviews a sample of 15 auto-applied items.',
    kind: 'detective', nature: 'it_dependent', freq: 'daily', owner: 'James Holloway', ownerFn: 'Financial Controller – Consumer', prep: 'Sofia Martins', prepFn: 'AR Analyst', rev: 'Ben Cartwright', revFn: 'AR Supervisor',
    reports: ['C12', 'C13', 'C14'], systems: ['BANK', 'SAP', 'RPA'], bot: true, evidence: 'Daily tie-out and exception sign-off; weekly sample checklist; BOT run log.' },
  { ref: 'CON-06', name: 'Monthly AR sub-ledger to GL reconciliation', sub: 'AR reconciliation', risk: 'R-CON-07', riskText: 'The AR balance is not transferred completely and accurately to the GL.', assertions: 'Accuracy; Completeness; Disclosures',
    objective: 'The AR balance is transferred accurately and completely to the GL.', description: 'Monthly, by working day 4, the AR Accountant reconciles the AR sub-ledger balance (SAP report S_ALR_87012178) to the trade receivables GL account (FAGLB03) in BlackLine. Before relying on the reports, the AR Accountant checks they are complete and accurate. Any difference is investigated, documented and supported, and errors are corrected by journal. The unexplained difference must be £1,000 or less, with no item older than 60 days. Items over £10,000 or older than 60 days are escalated to the control owner. By working day 5, an independent Finance Manager reviews the reconciliation and approves or rejects it in BlackLine.',
    kind: 'detective', nature: 'it_dependent', freq: 'monthly', owner: 'James Holloway', ownerFn: 'Financial Controller – Consumer', prep: 'Sofia Martins', prepFn: 'AR Analyst', rev: 'Ben Cartwright', revFn: 'AR Supervisor',
    reports: ['C15', 'C16', 'C17'], systems: ['SAP', 'BL'], threshold: 'Unexplained difference of £1,000 or less; items over £10,000 or older than 60 days escalated.', evidence: 'Monthly reconciliation in BlackLine, prepared by working day 4 and approved by working day 5.', due: 'Working day 5' }
]
ins('rcm_controls', C.map(c => ({ id: ref('C:' + c.ref), org_id: raw(ORG), control_ref: c.ref, name: c.name, description: c.description, objective: c.objective, risk_ref: c.risk, risk_description: c.riskText,
  process_id: ref('PR:OTC'), owner_person_id: P(byName[c.owner]), owner_ref: c.owner, owner_function: c.ownerFn, frequency: c.freq, nature: c.nature, key_control: true,
  uses_threshold: !!c.threshold, threshold_note: c.threshold ?? null, status: 'active', source: 'manual', sub_process: c.sub, segment: 'Consumer', assertions: c.assertions, control_kind: c.kind,
  evidence_retained: c.evidence, due_by: c.due ?? null, uses_reports: true, uses_ai: !!c.ai, uses_bot: !!c.bot, uses_it: true, team: people.find(x => x[1] === c.owner)[3],
  business_unit: 'Consumer', system_id: ref('S:SAP'), confirmed_at: '2026-11-05 10:00+00', confirmed_by: raw(UID) })))
ins('control_people', C.flatMap(c => [
  ...(c.prep ? [{ org_id: raw(ORG), control_id: ref('C:' + c.ref), role: 'preparer', person_id: P(byName[c.prep]), person_ref: c.prep, function: c.prepFn }] : []),
  { org_id: raw(ORG), control_id: ref('C:' + c.ref), role: 'reviewer', person_id: P(byName[c.rev]), person_ref: c.rev, function: c.revFn }]))
ins('control_scope', C.flatMap(c => ['RUK', 'BEU'].map(e => ({ org_id: raw(ORG), control_id: ref('C:' + c.ref), entity_id: ref('E:' + e), fsli_id: null, account_id: null }))))

// ── the reports (IPE). CON-06's are taken from its description: the RCM repeats CON-05's ids there. ──
const sapRun = 'Run in SAP S/4HANA by the preparer'
const R = [
  ['C01', 'Price condition change log', 'SAP', 'standard', null, 'CON-01'], ['C02', 'Approved price change register', 'PWT', 'standard', null, 'CON-01'],
  ['C03', 'Price changes by user report', 'SAP', 'customised', null, 'CON-01'], ['C04', 'Credit note register', 'SAP', 'standard', null, 'CON-02'],
  ['C05', 'Returns receipt report (goods return notes)', 'WMS', 'standard', null, 'CON-02'], ['C06', 'AI agent credit note review output', 'AIP', 'customised', null, 'CON-02'],
  ['C07', 'Billing relevance / copy-control configuration report', 'SAP', 'standard', null, 'CON-03'], ['C08', 'Rebate accrual account detail', 'SAP', 'standard', null, 'CON-04'],
  ['C09', 'YTD net sales by customer', 'BI', 'query', null, 'CON-04'], ['C10', 'Customer trade agreement extract', 'CLM', 'standard', null, 'CON-04'],
  ['C11', 'AI agent rebate recalculation output', 'AIP', 'customised', null, 'CON-04'], ['C12', 'Bank statement file (MT940)', 'BANK', 'standard', null, 'CON-05'],
  ['C13', 'Open AR items report', 'SAP', 'standard', 'FBL5N', 'CON-05'], ['C14', 'BOT cash application log & exception report', 'RPA', 'customised', null, 'CON-05'],
  ['C15', 'AR sub-ledger report', 'SAP', 'standard', 'S_ALR_87012178', 'CON-06'], ['C16', 'GL account balance', 'SAP', 'standard', 'FAGLB03', 'CON-06'],
  ['C17', 'AR reconciliation', 'BL', 'standard', null, 'CON-06']
]
const f = (field, key, type, definition, source, system, controls, external = false) => ({ field, key, type, definition, source, system, external, controls })
const richReport = {
  C16: { owner: 'Marc de Vries', biz: 'James Holloway', purpose: 'The trade receivables balance in the general ledger at month end, for each company code. CON-06 reconciles it to the AR sub-ledger.',
    parameters: 'Company codes 1100 (Retail UK Ltd) and 2100 (Brands Europe BV); GL account 140000 Trade receivables; fiscal year 2026; periods 1 to the month being closed; ledger 0L.',
    data_tables: 'FAGLFLEXT (GL totals), SKA1 / SKB1 (GL account master), T001 (company codes)', ca_procedure: 'Standard SAP transaction, not modified. Each month: check the parameters on the screenshot (company code, account, period, ledger); agree the closing balance to the trial balance; check the run date and user on the header.',
    baselined: true, last_modified: '2023-06-12', extract_pdf: true, total_visible: true, row_count_visible: true,
    fields: [
      f('Company code', true, 'raw', 'The legal entity the balance belongs to (1100 Retail UK Ltd, 2100 Brands Europe BV).', 'T001-BUKRS', 'SAP S/4HANA', 'CON-06 – the reconciliation is done per company code\nITGC-ACC-01 – access to company code data'),
      f('GL account', true, 'raw', 'Trade receivables control account 140000. Posted only from the AR sub-ledger.', 'SKA1-SAKNR', 'SAP S/4HANA', 'CON-06 – agreed to the AR sub-ledger\nITGC-CHG-01 – changes to GL account master data'),
      f('Fiscal year and period', true, 'raw', 'The year and the last period included in the balance.', 'FAGLFLEXT-RYEAR / RPMAX', 'SAP S/4HANA', 'Parameter check – on the run screenshot'),
      f('Ledger', false, 'raw', 'Leading ledger 0L, the one the accounts are prepared from.', 'FAGLFLEXT-RLDNR', 'SAP S/4HANA', ''),
      f('Debits in the period', false, 'calculated', 'Total debits posted in each period.', 'FAGLFLEXT-HSLxx (debit)', 'SAP S/4HANA', ''),
      f('Credits in the period', false, 'calculated', 'Total credits posted in each period.', 'FAGLFLEXT-HSLxx (credit)', 'SAP S/4HANA', ''),
      f('Closing balance', true, 'calculated', 'Opening balance plus debits less credits to the period end. The figure CON-06 reconciles.', 'FAGLFLEXT (totals table)', 'SAP S/4HANA', 'CON-06 – reconciled to the AR sub-ledger total\nBaseline – standard calculation, not modified\nITGC-CHG-01 – change management over SAP'),
      f('Currency', true, 'raw', 'Company code currency: GBP for 1100, EUR for 2100.', 'T001-WAERS', 'SAP S/4HANA', 'CON-06 – both sides in the same currency'),
      f('Run date, time and user', true, 'system', 'Added when the report is run: shows when and by whom, so the evidence can be dated.', 'Report header', '', 'CON-06 – evidence the report was run at month end')
    ] },
  C15: { owner: 'Marc de Vries', biz: 'James Holloway', purpose: 'Customer balances in the AR sub-ledger at month end, the other side of CON-06.',
    parameters: 'Company codes 1100 and 2100; reconciliation account 140000; open items at key date = last day of the month; all customers.', data_tables: 'BSID / BSAD (customer items), KNA1 (customer master)',
    ca_procedure: 'Standard SAP report. Check the key date and company codes on the screenshot; check the total agrees to the customer balances (FD10N) for two customers chosen at random.', baselined: true, last_modified: '2023-06-12', extract_pdf: false, total_visible: true, row_count_visible: true,
    fields: [
      f('Customer', true, 'raw', 'Customer account number and name.', 'KNA1-KUNNR / NAME1', 'SAP S/4HANA', 'CON-06 – the detail behind the total'),
      f('Open item amount', true, 'raw', 'Each invoice, credit note and payment not yet cleared.', 'BSID-DMBTR', 'SAP S/4HANA', 'CON-06 – summed to the sub-ledger total'),
      f('Days overdue', false, 'calculated', 'Days between the net due date and the key date.', 'BSID-ZFBDT + ZBD1T', 'SAP S/4HANA', ''),
      f('Sub-ledger total', true, 'calculated', 'Total of all open items for the company code.', 'Report total', 'SAP S/4HANA', 'CON-06 – reconciled to the GL balance'),
      f('Key date and user', true, 'system', 'The date the open items are taken at, and who ran it.', 'Report header', '', 'CON-06 – evidence of the period')
    ] }
}
ins('reports', R.map(([r, name, s, type, tech, con]) => { const x = richReport[r]
  return { id: ref('R:' + r), org_id: raw(ORG), ref: 'RPT-' + r, name, system_id: ref('S:' + s), report_type: type, key_report: true, technical_name: tech,
    nature: s === 'BL' ? 'it_system_generated' : 'it_system_generated', owner_person_id: P(byName[x?.owner ?? (s === 'SAP' || s === 'WMS' || s === 'BL' ? 'Marc de Vries' : 'Ravi Sharma')]),
    business_owner_person_id: P(byName[x?.biz ?? C.find(c => c.ref === con).owner]), itgc_in_scope: true, purpose: x?.purpose ?? `Used in ${con}.`,
    parameters: x?.parameters ?? null, data_tables: x?.data_tables ?? null, ca_procedure: x?.ca_procedure ?? null, baselined: !!x?.baselined, last_modified: x?.last_modified ?? null,
    extract_pdf: !!x?.extract_pdf, total_visible: !!x?.total_visible, row_count_visible: !!x?.row_count_visible, data_fields: raw(j(x?.fields ?? [])), ...approved('2026-11-06') } }))

// ── AI agents, the BOT and the automated control ──
const AI = [
  { ref: 'AI-01', name: 'Credit note review agent', con: 'CON-02', purpose: 'Reviews every credit note above £5,000 against its support and flags the ones that need a person to look. It never approves, posts or reverses anything.',
    model: 'Large language model, vendor-hosted', provider: 'AI agent platform vendor', version: 'Prompt and configuration v2.1', validated: '2026-09-15',
    validation: 'Tested on 250 credit notes from January to June 2026 that reviewers had already concluded on: it agreed on 97% and flagged all 12 credits known to be invalid.',
    monitoring: 'Monthly: the Credit Control Manager re-performs 10 items the agent cleared. Quarterly: the platform owner reviews agreement rates and overrides for drift.',
    guardrails: 'Read-only access to SAP and the warehouse system\nCannot approve, post or reverse a credit note\nEvery item gets a rating and a written rationale\nA person reviews every flagged item and 10 cleared ones\nEvery run is logged with its version',
    fields: [
      f('Credit note register', true, 'input', 'Every credit note above £5,000 in the month, with amount, customer, approver and reason code.', 'RPT-C04', 'SAP S/4HANA', 'CON-02 – the population the agent reviews\nCompleteness – count agreed to SAP'),
      f('Goods return notes', true, 'input', 'Returned goods received against an approved RMA.', 'RPT-C05', 'Warehouse management system', 'CON-02 – support for each credit'),
      f('Original invoices', true, 'input', 'The invoice each credit note reverses.', 'Billing documents', 'SAP S/4HANA', 'CON-02 – credit not above the invoice'),
      f('Customer claims and RMAs', false, 'input', 'Claims from customers and their approved RMAs.', 'Customer service mailbox', '', '', true),
      f('Delegated authority matrix', true, 'config', 'Who may approve credits of what size.', 'Policy table v2026.1', 'AI agent platform', 'CON-02 – approvals outside authority flagged\nITGC-CHG-02 – changes to the agent configuration'),
      f('Prompt and rules', true, 'config', 'The checks the agent runs and how it rates each item.', 'Prompt v2.1 (locked)', 'AI agent platform', 'Validation – re-validated at any change\nITGC-CHG-02 – change management'),
      f('Rating and rationale', true, 'output', 'Cleared, query or flag, with a sentence of reasoning per credit note.', 'RPT-C06', 'AI agent platform', 'CON-02 – reviewer checks every flag and 10 cleared'),
      f('Run log ID and version', true, 'output', 'Identifies the run and the version that produced it.', 'Run log', 'AI agent platform', 'CON-02 – kept as evidence')
    ] },
  { ref: 'AI-02', name: 'Rebate recalculation agent', con: 'CON-04', purpose: 'Reads executed trade agreements, extracts the rebate terms with clause references and recalculates the expected accrual. A person checks the terms and approves any journal.',
    model: 'Large language model, vendor-hosted', provider: 'AI agent platform vendor', version: 'Prompt and configuration v1.4', validated: '2026-08-28',
    validation: 'Terms extracted from 60 agreements compared with a manual review: 58 exact, 2 with a tier date one day out (prompt corrected in v1.4).',
    monitoring: 'Monthly: 100% of new or amended agreements and 5 others re-checked by the Commercial Finance Manager.',
    guardrails: 'Read-only access to the contract repository and BI\nCannot post journals\nEvery term cites its clause\nVariances above 5% or £10,000 always flagged',
    fields: [
      f('Executed trade agreements', true, 'input', 'Agreements in force, with rebate tiers, rates and periods.', 'RPT-C10', 'Contract repository', 'CON-04 – terms checked against the source'),
      f('YTD net sales by customer', true, 'input', 'Sales the rebate is earned on.', 'RPT-C09', 'BI / data warehouse', 'CON-04 – recalculation base'),
      f('Booked rebate accrual', true, 'input', 'The accrual in the GL.', 'RPT-C08', 'SAP S/4HANA', 'CON-04 – compared with the recalculation'),
      f('Expected accrual and variance', true, 'output', 'Recalculated accrual per agreement and the difference to the booked one.', 'RPT-C11', 'AI agent platform', 'CON-04 – flagged variances reviewed')
    ] }
]
ins('ai_uses', AI.map(a => ({ id: ref('A:' + a.ref), org_id: raw(ORG), ref: a.ref, name: a.name, kind: 'agent', model: a.model, provider: a.provider, owner_person_id: P(byName['Rachel Moore']),
  business_owner_person_id: P(byName['James Holloway']), documentation_url: null, purpose: a.purpose, version: a.version, autonomy: 'suggest_only', hosting: 'vendor', itgc_in_scope: true,
  validated_on: a.validated, validation_note: a.validation, monitoring: a.monitoring, logs_inputs: true, logs_outputs: true, logs_overrides: true, guardrails: a.guardrails,
  inputs: a.fields.filter(x => x.type === 'input').map(x => x.field).join('\n'), outputs: a.fields.filter(x => x.type === 'output').map(x => x.field).join('\n'),
  system_id: ref('S:AIP'), data_fields: raw(j(a.fields)), ...approved('2026-11-10') })))
ins('bots', [{ id: ref('B:01'), org_id: raw(ORG), ref: 'BOT-01', name: 'Cash application BOT', description: 'Loads the daily bank statement and remittances and applies receipts that match an open item exactly on invoice reference and amount. Everything else goes to the exception report.',
  system_id: ref('S:RPA'), business_owner_person_id: P(byName['James Holloway']), it_owner_person_id: P(byName['Rachel Moore']), itgc_in_scope: true, last_modified: '2026-03-02', ...approved('2026-11-04') }])
ins('automated_controls', [{ id: ref('AC:01'), org_id: raw(ORG), ref: 'AC-01', control_id: ref('C:CON-03'), technical_name: 'Copy control delivery → billing (VTFL) with POD relevance on the delivery item category',
  nature: 'standard', system_id: ref('S:SAP'), business_owner_person_id: P(byName['Laura Bennett']), it_owner_person_id: P(byName['Marc de Vries']), itgc_in_scope: true, last_modified: '2024-09-18', ...approved('2026-11-04') }])

// ── what each control relies on ──
const dep = (c, kind, k, how) => ({ org_id: raw(ORG), control_id: ref('C:' + c), kind, target_id: ref(k), source: 'file', owner_status: 'confirmed', how_used: how, owner_confirmed_at: '2026-11-05 10:00+00', owner_confirmed_by: raw(UID) })
ins('control_dependencies', [
  ...C.flatMap(c => c.systems.map(s => dep(c.ref, 'system', 'S:' + s, `${c.ref} runs on or takes data from ${sys.find(x => x[0] === s)[1]}.`))),
  ...C.flatMap(c => c.reports.map(r => dep(c.ref, 'report', 'R:' + r, `${c.ref} relies on RPT-${r} being complete and accurate.`))),
  dep('CON-02', 'ai_use', 'A:AI-01', 'The agent reviews every credit note above £5,000; the reviewer checks every flag and 10 cleared items.'),
  dep('CON-04', 'ai_use', 'A:AI-02', 'The agent extracts terms and recalculates the accrual; the reviewer checks the terms and every flagged variance.'),
  dep('CON-06', 'service_org', 'V:BL', 'The reconciliation is prepared and approved in BlackLine, hosted by the vendor.')
])

// ── the flowchart: Consumer order to cash, one lane per team ──
const lanes = [{ id: 'comm', team: 'Commercial Finance' }, { id: 'wh', team: 'Warehouse and logistics' }, { id: 'rev', team: 'Revenue Accounting' }, { id: 'cc', team: 'Credit Control' }, { id: 'ar', team: 'Accounts Receivable' }]
const nodes = []; const edges = []
const node = (id, lane, kind, label, r) => { nodes.push({ id, lane, kind, label, ...(r ? { ref: r } : {}) }); return id }
const chain = ids => { for (let i = 1; i < ids.length; i++) edges.push({ from: ids[i - 1], to: ids[i] }) }
const risk = (ctl, id, lane, label, r) => { node(id, lane, 'risk', label, r); edges.push({ from: ctl, to: id, label: 'Addresses' }) }
node('s0', 'comm', 'start', 'Price change requested')
node('s1', 'comm', 'step', 'Price change approved in the pricing workflow and keyed into SAP')
node('pwt', 'comm', 'system', 'Pricing workflow tool', 'SYS-PWT'); node('c01', 'comm', 'control', 'Weekly price change review', 'CON-01'); node('r01', 'comm', 'report', 'Price condition change log', 'RPT-C01')
risk('c01', 'k01', 'comm', 'Unauthorised or inaccurate price changes', 'R-CON-01')
node('s2', 'wh', 'step', 'Goods shipped and proof of delivery posted')
node('sap', 'wh', 'system', 'SAP S/4HANA', 'SYS-SAP'); node('c03', 'wh', 'control', 'POD billing block', 'CON-03')
risk('c03', 'k03', 'wh', 'Revenue recognised before delivery', 'R-CON-03')
node('s3', 'rev', 'step', 'Billing document created and revenue recorded')
node('s4', 'comm', 'step', 'Rebate accrual booked on sales to date')
node('c04', 'comm', 'control', 'AI-assisted rebate accrual recalculation', 'CON-04'); node('a02', 'comm', 'ai', 'Rebate recalculation agent', 'AI-02'); node('r08', 'comm', 'report', 'Rebate accrual account detail', 'RPT-C08')
risk('c04', 'k04', 'comm', 'Rebate accruals incomplete or inaccurate', 'R-CON-04')
node('d1', 'cc', 'decision', 'Return or customer claim?')
node('s5', 'cc', 'step', 'Credit note raised against an approved RMA')
node('c02', 'cc', 'control', 'AI-assisted credit note review', 'CON-02'); node('a01', 'cc', 'ai', 'Credit note review agent', 'AI-01'); node('r04', 'cc', 'report', 'Credit note register', 'RPT-C04')
risk('c02', 'k02', 'cc', 'Invalid or unauthorised credit notes', 'R-CON-02')
node('s6', 'ar', 'step', 'Customer pays; bank statement retrieved')
node('bank', 'ar', 'system', 'Banking portal', 'SYS-BANK')
node('s7', 'ar', 'step', 'BOT applies receipts; exceptions reviewed daily')
node('c05', 'ar', 'control', 'BOT cash application with exception review', 'CON-05'); node('r14', 'ar', 'report', 'BOT cash application log & exception report', 'RPT-C14')
risk('c05', 'k05', 'ar', 'Receipts not applied or misapplied', 'R-CON-05')
node('s8', 'ar', 'step', 'Month end: AR sub-ledger reconciled to the GL')
node('c06', 'ar', 'control', 'Monthly AR sub-ledger to GL reconciliation', 'CON-06'); node('r16', 'ar', 'report', 'GL account balance (FAGLB03)', 'RPT-C16'); node('bl', 'ar', 'system', 'BlackLine', 'SYS-BL')
risk('c06', 'k06', 'ar', 'AR balance not transferred completely to the GL', 'R-CON-07')
node('s9', 'ar', 'end', 'Receivables reported in the accounts')
chain(['s0', 's1', 'pwt', 'c01', 'r01', 's2', 'sap', 'c03', 's3', 's4', 'c04', 'a02', 'r08', 'd1'])
edges.push({ from: 'd1', to: 's5', label: 'Yes' }, { from: 'd1', to: 's6', label: 'No' })
chain(['s5', 'c02', 'a01', 'r04', 's6']); chain(['s6', 'bank', 's7', 'c05', 'r14', 's8', 'c06', 'r16', 'bl', 's9'])
ins('flowcharts', [{ id: ref('F:OTC'), org_id: raw(ORG), ref: 'FC-OTC-01', title: 'Order to cash – Consumer', process_id: ref('PR:OTC'), version: 1, graph: raw(j({ lanes, nodes, edges })),
  source_docs: raw(j([{ name: 'ABC plc – Order-to-Cash Process Narrative.docx', kind: 'narrative', added: '2026-11-16' }])), status: 'in_review', prepared_by: raw(UID), prepared_at: '2026-11-17 09:00+00' }])
ins('flowchart_controls', C.map(c => ({ org_id: raw(ORG), flowchart_id: ref('F:OTC'), control_id: ref('C:' + c.ref) })))
// Four of the five teams have signed their part; Accounts Receivable has not yet.
ins('flowchart_signoffs', lanes.filter(l => l.id !== 'ar').map((l, i) => ({ org_id: raw(ORG), flowchart_id: ref('F:OTC'), lane_id: l.id, team: l.team, version: 1, signed_by: raw(UID), signed_at: `2026-11-${18 + i} 1${i}:00+00` })))

// ── CON-06's workflow: how to do it, from the AR reconciliation page ──
const step = (title, role, minutes, category, where, summary, todo, x = {}) => ({ title, role, minutes, where, annotation: '', evidence_needed: x.evidence ?? '', summary, details: x.details ?? '', kind: category, category,
  report_id: null, criteria: { rules: null, data: null, source: null, stable: null, judgement: null }, todo, if_fails: x.if_fails ?? [], estimate_note: '', actual_minutes: null, report: x.report ?? null,
  example: { caption: '', link: null }, why: x.why ?? '', mistake: x.mistake ?? '' })
const workflow = {
  example: false, approach: 'hybrid', automated: { how_it_works: '', inputs: '', automation_type: '', outputs: '', exceptions: '' },
  objective: 'Each month, confirm that the AR sub-ledger (customer balances) agrees to the trade receivables balance in the general ledger, and that every difference is explained, supported and resolved.',
  control: 'By working day 4 the preparer reconciles the AR sub-ledger to GL account 140000 in BlackLine and explains every difference; by working day 5 an independent reviewer approves or rejects it.',
  risk: 'The GL is incomplete or inaccurate (postings missing, duplicated or misposted), so the sub-ledger and GL do not agree and the receivables balance in the accounts is wrong.',
  relied_on_by: [{ name: 'Monthly balance sheet reviews', why: 'They start from a GL balance that may be wrong.' }, { name: 'AR bad debt provision', why: 'It is calculated on aged balances that may be incomplete.' }],
  frequency_note: 'Monthly, by working day 5', system: 'SAP S/4HANA and BlackLine', skillset: 'Accounts receivable and credit control', reviewer_skillset: 'Finance manager (review and judgement)',
  access: { items: ['SAP S/4HANA: run S_ALR_87012178 and FAGLB03 for company codes 1100 and 2100', 'BlackLine: prepare (preparer) or approve (reviewer) the 140000 reconciliations'], request: { label: 'Ask the IT service desk (finance systems)', url: null },
    needs: [{ system: 'SAP S/4HANA', level: 'run_reports', who: 'both' }, { system: 'BlackLine', level: 'edit', who: 'preparer' }, { system: 'BlackLine', level: 'approve', who: 'reviewer' }] },
  guides: [{ label: 'BlackLine: preparing an account reconciliation', url: null }, { label: 'Month-end close calendar 2026', url: null }],
  good: { items: ['Both report screenshots show company code, account, period and run date', 'Unexplained difference of £1,000 or less, noted as rounding', 'Every reconciling item has support, an owner and a date', 'No item older than 60 days without an agreed action', 'Prepared by working day 4, approved by working day 5'], examples: [{ label: 'October 2026 reconciliation, approved', url: null }] },
  templates: [{ label: 'AR reconciliation template (BlackLine)', url: null }],
  // The six steps of the AR reconciliation workflow guide, with the RCM's people, accounts and company codes.
  steps: [
    step('Extract the AR sub-ledger balance', 'preparer', 10, 'Report extraction', 'system', 'Run the customer open items report at the month end and note the total AR balance.',
      ['In SAP, run S_ALR_87012178 (customer open items) with the parameters below', 'Export to Excel and note the total AR balance', 'Save as AR_Subledger_YYYY-MM.xlsx and attach it in BlackLine'],
      { evidence: 'Aged debtors report with the key date, company codes and total visible', report: { technical_name: 'S_ALR_87012178', source: 'SAP S/4HANA', date_field: 'Open items at key date', date_range: 'Last day of the month',
        fields: ['Company codes 1100, 2100', 'Customers: all, including one-time', 'Reconciliation account 140000'], entities: ['RUK', 'BEU'], save_as: 'AR_Subledger_YYYY-MM.xlsx' } }),
    step('Extract the GL balance and run the IPE checks', 'preparer', 15, 'Completeness and accuracy check', 'system', 'Get the GL balance for the same period, then check both reports before relying on them.',
      ['Run FAGLB03 for account 140000, company codes 1100 and 2100, the closing period', 'Record the closing balance', 'Check both reports use the same company codes and period end', 'Agree the GL balance to the trial balance',
        'Agree the AR report total to the sum of customer balances', 'Record the results and screenshots on the IPE template'],
      { evidence: 'IPE template with both parameter screens and the trial balance tie-out', mistake: 'If the period is not closed yet, wait: balances run before the close can change.',
        report: { technical_name: 'FAGLB03', source: 'SAP S/4HANA', date_field: 'Period', date_range: 'Periods 1 to the closing month', fields: ['Account 140000', 'Ledger 0L', 'Closing balance'], entities: ['RUK', 'BEU'], save_as: 'GL_140000_YYYY-MM.pdf' } }),
    step('Compare the balances and calculate the difference', 'preparer', 10, 'Reconciliation', 'system', 'Enter both balances in the BlackLine reconciliation and check the unexplained difference against the threshold.',
      ['Enter the AR sub-ledger and GL balances in the BlackLine reconciliation', 'BlackLine calculates the difference', 'List the known reconciling items carried forward from last month', 'Check the unexplained difference against the threshold'],
      { evidence: 'BlackLine reconciliation showing both balances, the reconciling items and the unexplained difference',
        if_fails: ['The unexplained difference is more than £1,000', 'A reconciling item is not described and supported', 'A reconciling item is older than 60 days'],
        why: 'An unexplained or old difference can hide a misposting or a missing invoice. The threshold keeps rounding from blocking the close, while anything material is investigated.' }),
    step('Investigate and resolve the differences', 'preparer', 30, 'Exception investigation', 'system', 'Find the cause of each difference, correct genuine errors by journal and document every item.',
      ['Look for postings to 140000 made directly in the GL, bypassing the sub-ledger', 'Check timing items, FX revaluation and unapplied cash', 'Raise a journal request for any genuine error', 'Document each item in BlackLine with its support',
        'Escalate items over £10,000 or older than 60 days to James Holloway'],
      { evidence: 'Reconciling items in BlackLine, each with an explanation and a supporting document', mistake: 'Do not post a “plug” journal to force the balances to agree. Every difference must be explained.' }),
    step('Attach the evidence and submit', 'preparer', 5, 'Preparer sign-off', 'system', 'Attach everything and submit the reconciliation for review by working day 4.',
      ['Attach both reports, the IPE template and the support for reconciling items', 'Confirm the unexplained difference is within the threshold', 'Submit the reconciliation for review in BlackLine by working day 4'],
      { evidence: 'Reconciliation in “Submitted” status with all attachments' }),
    step('Review and approve', 'reviewer', 20, 'Independent review and approval', 'system', 'Check the reconciliation, challenge the reconciling items, and approve or reject in BlackLine by working day 5.',
      ['Agree both balances to the attached reports and the trial balance', 'Challenge the reconciling items: are they valid, supported and recent?', 'Check that correcting journals were raised and posted', 'Approve in BlackLine by working day 5, or reject with comments'],
      { evidence: 'Reconciliation in “Approved” status with the reviewer’s name and date', mistake: 'The reviewer must be a different person from the preparer.' })
  ],
  problem: { summary: 'If something does not look right, stop and ask before you sign.', what_to_do: [
    'Rounding: no investigation is needed if the total unexplained difference is within £1,000. Note it as rounding in BlackLine.',
    'An item open over 60 days: escalate to James Holloway (control owner) with your findings, agree an action and a date, and record it in BlackLine.',
    'A manual journal posted directly to the AR control account: not permitted, as the account is posted only from the sub-ledger. Treat it as a reconciling item, find who posted it and why, and tell the control owner.',
    'SAP or BlackLine access: the IT service desk (finance systems). The SOX approach or audit requests: the internal controls team.'] },
  evidence: [{ title: 'AR sub-ledger report', note: 'S_ALR_87012178 with the selection screenshot' }, { title: 'GL balance', note: 'FAGLB03 with the parameters' }, { title: 'BlackLine reconciliation', note: 'Prepared by working day 4, approved by working day 5' }, { title: 'Support for reconciling items', note: 'Journals, remittances, escalation notes' }],
  evidence_folder: null
}
ins('control_workflows', [{ id: ref('W:CON-06'), org_id: raw(ORG), control_id: ref('C:CON-06'), version: 1, steps: raw(j([])), evidence: raw(j([])), content: raw(j(workflow)), reviewer_person_id: P(byName['Ben Cartwright']), ...approved('2026-11-12') }])
out.push(`-- Each step that runs a report points at it in the inventory.
update public.control_workflows w set content = jsonb_set(jsonb_set(w.content, '{steps,0,report_id}', to_jsonb(${id('R:C15')}::text)), '{steps,1,report_id}', to_jsonb(${id('R:C16')}::text)) where w.id = ${id('W:CON-06')};\n`)

// ── control runs in 2026: monthly controls, mostly on time ──
const wd = (y, m, n) => { let seen = 0; for (let d = 1; d <= 31; d++) { const t = new Date(Date.UTC(y, m, d)); if (t.getUTCMonth() !== m) break; const w = t.getUTCDay(); if (w === 0 || w === 6) continue; if (++seen === n) return t } }
const iso = t => t.toISOString().slice(0, 10)
const add = (t, n) => { const x = new Date(t); x.setUTCDate(x.getUTCDate() + n); return x }
const late = { 'CON-04|2026-03': 3, 'CON-02|2026-06': 2 }
const runs = []
for (const c of ['CON-02', 'CON-04', 'CON-06']) for (let m = 0; m <= 10; m++) {
  const period = `2026-${String(m + 1).padStart(2, '0')}`; const due = wd(2026, m + 1, 5)
  const row = { org_id: raw(ORG), control_id: ref('C:' + c), period, due_on: iso(due), status: 'reviewed', checklist: raw(j([])), preparer_note: null, prepared_by: raw(UID), prepared_at: null, reviewed_by: raw(UID), reviewed_at: null, review_note: null, sod_waived: true, created_by: raw(UID) }
  if (m === 10) { runs.push({ ...row, status: 'open', prepared_by: null, reviewed_by: null }); continue } // November: opened, due in December
  const prep = add(due, (late[c + '|' + period] ?? -1)); const rev = add(prep, 1)
  if (m === 9 && c === 'CON-04') { runs.push({ ...row, status: 'open', prepared_by: null, reviewed_by: null }); continue } // October: still open, overdue
  if (m === 9 && c === 'CON-02') { runs.push({ ...row, status: 'prepared', prepared_at: iso(prep) + ' 16:00+00', reviewed_by: null, preparer_note: '3 items flagged, all explained; 10 cleared items re-performed.' }); continue }
  runs.push({ ...row, prepared_at: iso(prep) + ' 16:00+00', reviewed_at: iso(rev) + ' 11:00+00', review_note: 'Reviewed and approved.' })
}
ins('control_runs', runs.map(r => ({ ...r, prepared_by: r.prepared_by ?? null, reviewed_by: r.reviewed_by ?? null })))

// ── consultations from the first line, and a change reported (needs migration 0020) ──
// key, ref, kind, topic, about kind, about, subject, status, urgent, first post, asked on, outcome, taken on
const threads = [
  ['T1', 'CNS-0001', 'consultation', 'threshold', 'control', 'C:CON-06', 'Can the rounding threshold go up to £2,500?', 'open', false, 'Our volumes in Brands Europe BV have doubled and we spend time each month on differences under £2,500. Can we raise the rounding threshold on CON-06, and what would we need to update?', '2026-11-12', null, true],
  ['T2', 'CNS-0002', 'consultation', 'ai', 'ai_use', 'A:AI-01', 'October run showed version 2.2, not 2.1', 'open', true, 'The October run log for the credit note agent says version 2.2. The operator view says to rely on it only at 2.1. We reviewed every item by hand. Was the change approved, and can we rely on it for November?', '2026-11-07', null, false],
  ['T3', 'CNS-0003', 'consultation', 'evidence', 'bot', 'B:01', 'The BOT did not run on 3 November', 'closed', false, 'The cash application BOT failed overnight on 3 November. We applied the receipts by hand. What evidence do we keep for that day?', '2026-11-04', 'Keep the bank statement, the manual application with the receipts in = applied + exceptions tie-out, and the BOT failure ticket, and note the ticket number in the daily sign-off.', true],
  ['T4', 'CNS-0004', 'consultation', 'scope', 'general', null, 'AR for Brands Europe BV moves to the shared service centre in March', 'open', false, 'From 1 March 2027 the shared service centre takes over cash application and the AR reconciliation for Brands Europe BV. Which controls change, and what do we need to do before then?', '2026-11-20', null, false],
  ['T5', 'MSG-0001', 'change', 'change_control', 'control', 'C:CON-01', 'Change reported: it uses a different report or system', 'open', false, 'From December the price changes by user report (RPT-C03) is replaced by a BI dashboard over the same SAP change documents.\n\nFrom: 2026-12-01', '2026-11-18', null, false]
]
ins('threads', threads.map(([k, r, kind, topic, aboutKind, about, subject, status, urgent, , at, outcome, taken]) => ({ id: ref('T:' + k), org_id: raw(ORG), ref: r, kind, topic, urgent, about_kind: aboutKind, about_id: about ? ref(about) : null,
  subject, asked_person_id: P('E100'), status, outcome, assigned_to: taken ? raw(UID) : null, created_by: raw(UID), created_at: at + ' 09:30+00', closed_at: status === 'closed' ? '2026-11-05 14:00+00' : null })))
ins('thread_posts', [
  ...threads.map(([k, , , , , , , , , body, at]) => ({ org_id: raw(ORG), thread_id: ref('T:' + k), body, author_id: raw(UID), via: 'app', created_at: at + ' 09:30+00' })),
  { org_id: raw(ORG), thread_id: ref('T:T1'), body: 'Thanks Sofia. A higher threshold needs a risk assessment showing £2,500 is still precise enough for the AR balance. We will draft it with you this week; keep using £1,000 until it is approved.', author_id: raw(UID), via: 'app', created_at: '2026-11-13 11:00+00' },
  { org_id: raw(ORG), thread_id: ref('T:T3'), body: 'Outcome: Keep the bank statement, the manual application with the receipts in = applied + exceptions tie-out, and the BOT failure ticket, and note the ticket number in the daily sign-off.', author_id: raw(UID), via: 'app', created_at: '2026-11-05 14:00+00' }
])

const sql = `-- ABC plc demo: Consumer order to cash. Generated by samples/abc/generate.js — do not edit by hand.
-- 0. Needs migrations up to 0020 (consultations) applied.
-- 1. In Perfirma, create a company named exactly "ABC plc" (you become its administrator).
-- 2. Run this whole file in the Supabase SQL editor. It fills that company in one go, and
--    refuses if the company already has controls. Illustrative data: emails end in @abc.example.
-- Records are approved by the company's administrator with the single-admin waiver, and the
-- flowchart's sign-offs are in your name: the demo has one real user.
begin;

create temp table demo_ctx on commit drop as
  select o.id as org, (select m.user_id from public.memberships m where m.org_id = o.id and m.role = 'admin' order by m.created_at limit 1) as uid
  from public.organisations o where o.name = 'ABC plc';
create temp table demo_ids (k text primary key, id uuid not null default gen_random_uuid()) on commit drop;
create or replace function pg_temp.org () returns uuid language sql stable as $$ select org from demo_ctx $$;
create or replace function pg_temp.uid () returns uuid language sql stable as $$ select uid from demo_ctx $$;
create or replace function pg_temp.i (p text) returns uuid language sql as $$
  insert into demo_ids (k) values (p) on conflict (k) do update set k = excluded.k returning id $$;

do $$ begin
  if (select count(*) from demo_ctx) <> 1 then raise exception 'Create exactly one company named "ABC plc" in Perfirma first.'; end if;
  if (select uid from demo_ctx) is null then raise exception 'ABC plc has no administrator.'; end if;
  if exists (select 1 from public.rcm_controls where org_id = pg_temp.org()) then raise exception 'ABC plc already has controls. Clear its data (Settings → Clear all data) and run this again.'; end if;
end $$;

-- Every centre on, so the flowchart, AI and service organisation pages show.
insert into public.org_centres (org_id, centre, enabled)
  select pg_temp.org(), c, true from unnest(array['master_data', 'governance', 'rcm', 'it_landscape', 'settings', 'scope_risk', 'flowcharts', 'control_workflows', 'service_orgs', 'input_data', 'ai_controls']) c
  on conflict (org_id, centre) do update set enabled = true;
update public.organisations set fiscal_year_end_month = 12 where id = pg_temp.org();

${out.join('\n')}
commit;
`
const dest = path.join(__dirname, 'ABC plc demo.sql')
fs.writeFileSync(dest, sql.replace(/\n/g, '\r\n'))
console.log('Wrote', dest, `(${sql.length} characters, ${runs.length} runs, ${nodes.length} flowchart nodes)`)

// ── for a company already loaded from an earlier version: bring its people in line with the org chart ──
const update = `-- ABC plc demo: bring an already-loaded ABC plc in line with the org chart (ABC plc OTC_Org_Chart_People.xlsx).
-- Generated by samples/abc/generate.js. Run it once in the Supabase SQL editor. It updates each person's
-- ID, title, team and manager, adds the people who were missing, moves what the two placeholder IT
-- people owned to Rachel Moore and Ravi Sharma, then removes those two. Nothing else changes.
begin;
create temp table demo_ctx on commit drop as select id as org from public.organisations where name = 'ABC plc';
do $$ begin if (select count(*) from demo_ctx) <> 1 then raise exception 'No single company named "ABC plc".'; end if; end $$;
create temp table chart (employee_id text, full_name text, title text, team text, manager text, email text) on commit drop;
insert into chart values
${people.map(([e, n, t, team, m]) => `  (${q(e)}, ${q(n)}, ${q(t)}, ${q(team)}, ${q(m)}, ${q(email(n))})`).join(',\n')};
-- Everyone already there, matched by name, takes the chart's ID, title, team and manager.
update public.people p set employee_id = c.employee_id, title = c.title, team = c.team, manager_employee_id = c.manager, active = true
  from chart c where p.org_id = (select org from demo_ctx) and p.full_name = c.full_name;
-- Those who were not.
insert into public.people (org_id, employee_id, email, full_name, title, team, manager_employee_id, active)
  select (select org from demo_ctx), c.employee_id, c.email, c.full_name, c.title, c.team, c.manager, true from chart c
  where not exists (select 1 from public.people p where p.org_id = (select org from demo_ctx) and p.full_name = c.full_name);
-- What the placeholder IT people owned goes to the people in the chart.
create temp table who on commit drop as select
  (select id from public.people where org_id = (select org from demo_ctx) and full_name = 'Raj Iyer') as raj,
  (select id from public.people where org_id = (select org from demo_ctx) and full_name = 'Nadia Brooks') as nadia,
  (select id from public.people where org_id = (select org from demo_ctx) and full_name = 'Rachel Moore') as rachel,
  (select id from public.people where org_id = (select org from demo_ctx) and full_name = 'Ravi Sharma') as ravi;
update public.it_systems set owner_person_id = case when ref in ('SYS-RPA', 'SYS-AIP') then (select rachel from who) else (select ravi from who) end
  where org_id = (select org from demo_ctx) and owner_person_id in (select raj from who union select nadia from who);
update public.reports set owner_person_id = (select ravi from who) where org_id = (select org from demo_ctx) and owner_person_id = (select raj from who);
update public.ai_uses set owner_person_id = (select rachel from who) where org_id = (select org from demo_ctx) and owner_person_id = (select raj from who);
update public.bots set it_owner_person_id = (select rachel from who) where org_id = (select org from demo_ctx) and it_owner_person_id = (select raj from who);
update public.it_reviews set it_owner_person_id = (select rachel from who) where org_id = (select org from demo_ctx) and it_owner_person_id = (select raj from who);
delete from public.people where org_id = (select org from demo_ctx) and full_name in ('Raj Iyer', 'Nadia Brooks');
-- Each control's team is its owner's team.
update public.rcm_controls r set team = p.team from public.people p where r.org_id = (select org from demo_ctx) and p.id = r.owner_person_id;
commit;
`
const dest2 = path.join(__dirname, 'ABC plc org chart update.sql')
fs.writeFileSync(dest2, update.replace(/\n/g, '\r\n'))
console.log('Wrote', dest2)

