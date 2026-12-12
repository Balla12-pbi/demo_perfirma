// The ABC plc December pack: the company's own inventories and documents, to test Perfirma against the
// customers' comments of 4 December 2026. Fictional; built on the same people, controls, systems and
// reports as `../ABC plc demo.sql` and `../upload/`.
// Run: node samples/abc/dec-pack/generate.js   (writes the files next to this script; needs ../upload built first)
//
// The inventories are written as a company keeps them, in its own column names and IDs, not Perfirma's:
// uploading them with a suggested mapping is what the comments ask for, so the mapping has to be found.
const XLSX = require('xlsx')
const fs = require('fs')
const path = require('path')
const { docx } = require('../test-pack/mkdocx')
const here = (...p) => path.join(__dirname, ...p)

function book (file, sheets) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows, widths] of sheets) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, name) }
  XLSX.writeFile(wb, here(file)); console.log('wrote', file)
}
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [120]]
const put = (file, blocks) => { fs.writeFileSync(here(file), docx(blocks)); console.log('wrote', file) }

// ── 07. Group IT's application inventory ──
// Group IT's own IDs (APP-xxx), not Perfirma's SYS-xxx. Three applications no OTC control uses, to see
// what Perfirma does with systems nothing relies on.
const APPS = [
  ['APP-014', 'SAP S/4HANA (S4P)', 'SAP', 'Hybrid – group data centre', 'Marc de Vries', 'James Holloway', 'Y', 'Y', 'Y', 'Y', 'Core ERP: pricing, deliveries, billing, AR and GL. Production client 100.'],
  ['APP-031', 'PriceFlow (pricing workflow)', 'Pricing software vendor', 'SaaS', 'Ravi Sharma', 'Sarah Whitfield', 'Y', 'Y', 'Y', 'N', 'Price change requests and approvals before keying into SAP.'],
  ['APP-022', 'WMS', 'WMS vendor', 'On premise', 'Marc de Vries', 'Laura Bennett', 'Y', 'Y', 'Y', 'N', 'Picking, packing, goods returns against an RMA.'],
  ['APP-047', 'Contract repository (CLM)', 'CLM vendor', 'SaaS', 'Ravi Sharma', 'Sarah Whitfield', 'Y', 'Y', 'N', 'N', 'Executed customer trade agreements and rebate terms.'],
  ['APP-009', 'Enterprise data warehouse', 'In-house', 'Cloud', 'Ravi Sharma', 'Sarah Whitfield', 'Y', 'Y', 'Y', 'Y', 'Reporting layer over SAP: YTD net sales by customer.'],
  ['APP-052', 'Bank portal (relationship bank)', 'Relationship bank', 'SaaS', 'Ravi Sharma', 'James Holloway', 'Y', 'Y', 'N', 'N', 'Daily MT940 statements and remittance advices.'],
  ['APP-060', 'RPA platform', 'RPA vendor', 'Cloud', 'Rachel Moore', 'James Holloway', 'Y', 'Y', 'Y', 'Y', 'Runs the cash application BOT (BOT-01).'],
  ['APP-071', 'AI agent platform', 'AI platform vendor', 'Cloud (vendor)', 'Rachel Moore', 'James Holloway', 'Y', 'Y', 'Y', 'Y', 'Hosts the credit note review and rebate agents.'],
  ['APP-038', 'BlackLine', 'BlackLine', 'SaaS', 'Marc de Vries', 'James Holloway', 'Y', 'Y', 'N', 'N', 'Account reconciliations. Run by the vendor: see the third-party register.'],
  ['APP-003', 'Workday HCM', 'HR software vendor', 'SaaS', 'Samuel Adeyemi', 'Helen Marsh', 'N', '', '', '', 'HR and payroll master data. Not used by an OTC control.'],
  ['APP-066', 'Treasury management system', 'Treasury vendor', 'SaaS', 'Ravi Sharma', 'Helen Marsh', 'Y', 'Y', 'Y', 'N', 'Cash positions and FX. In SOX scope for the Treasury process, not OTC.'],
  ['APP-090', 'Microsoft 365', 'Microsoft', 'SaaS', 'Rachel Moore', '', 'N', '', '', '', 'Email, Teams, SharePoint. Evidence folders live in SharePoint.']
]
book('07 Group IT application inventory.xlsx', [
  readMe('ABC plc – Group IT application inventory, December 2026 (fictional)', [
    'Group IT\'s own list, in its own IDs and column names. Upload it in IT systems when uploading an inventory is available; until then, key the in-scope ones in IT systems.',
    'Nine applications are used by the order-to-cash controls (CON-01 to CON-06). Three are not: Workday, the treasury system and Microsoft 365.',
    'Perfirma should suggest which of its IT systems each row is (for example "PriceFlow (pricing workflow)" is the "Pricing workflow tool" the RCM names) and pre-fill the rest.']),
  ['Applications', [['App ID', 'Application', 'Vendor', 'Deployment', 'Technical owner', 'Business owner', 'SOX relevant', 'Logical access in ITGC', 'Change mgmt in ITGC', 'IT ops in ITGC', 'Notes'], ...APPS],
    [9, 30, 22, 24, 16, 16, 8, 10, 10, 10, 60]]
])

// ── 08. Group IT's interface register ──
// IF-02 is automated and has an interface (CON-03: in both inventories); IF-01 is manual with an interface
// (CON-05: a workflow and the interfaces inventory). The rest show the other cases.
const IFS = [
  ['INT-101', 'Bank statement import (MT940)', 'Bank portal (relationship bank)', 'RPA platform → SAP S/4HANA', 'Inbound', 'Daily, 06:00', 'SFTP; RPA platform loads it', 'Statement date; account number; opening and closing balance; transaction amount; payer reference', 'CON-05', 'Ravi Sharma', 'James Holloway', '2026-03-02', 'Manual control with an interface: CON-05 has a workflow and this interface.'],
  ['INT-102', 'Proof of delivery feed', 'Carrier portal (third party)', 'SAP S/4HANA', 'Inbound', 'Every 15 minutes', 'API through the integration platform', 'Delivery number; POD date and time; signed by', 'CON-03', 'Marc de Vries', 'Laura Bennett', '2025-11-14', 'Automated control with an interface: CON-03 is an automated control and this interface.'],
  ['INT-103', 'Goods return notes to SAP', 'WMS', 'SAP S/4HANA', 'Inbound', 'Hourly', 'IDoc', 'RMA number; material; quantity returned; return date', 'CON-02', 'Marc de Vries', 'Laura Bennett', '2024-06-30', ''],
  ['INT-104', 'Sales to data warehouse', 'SAP S/4HANA', 'Enterprise data warehouse', 'Outbound', 'Nightly', 'ETL job', 'Customer; billing document; net sales value; billing date', 'CON-04', 'Ravi Sharma', 'Sarah Whitfield', '2026-01-20', 'Data moving from one system to another: the YTD net sales CON-04 uses.'],
  ['INT-105', 'Balances to BlackLine', 'SAP S/4HANA', 'BlackLine', 'Outbound', 'Daily in close, WD1 to WD5', 'BlackLine connector (SFTP)', 'Company code; GL account; period; balance; currency', 'CON-06', 'Marc de Vries', 'James Holloway', '2025-09-08', 'Feeds the AR reconciliation in BlackLine.'],
  ['INT-106', 'Credit notes to AI agent', 'SAP S/4HANA', 'AI agent platform', 'Outbound', 'Monthly', 'Read-only API', 'Credit note number; amount; customer; approver; reason code', 'CON-02', 'Rachel Moore', 'James Holloway', '2026-09-15', ''],
  ['INT-107', 'Agreements to AI agent', 'Contract repository (CLM)', 'AI agent platform', 'Outbound', 'Monthly', 'Read-only API', 'Agreement ID; customer; rebate tiers; rates; validity', 'CON-04', 'Rachel Moore', 'Sarah Whitfield', '2026-08-28', ''],
  ['INT-108', 'Approved prices to SAP', '', '', '', '', '', '', '', '', '', '', 'Not an interface: prices are keyed into SAP by hand after approval in PriceFlow. Listed by mistake; should not be suggested as one.'],
  ['INT-120', 'Payroll journal to SAP', 'Workday HCM', 'SAP S/4HANA', 'Inbound', 'Monthly', 'File upload', 'Cost centre; GL account; amount', '', 'Samuel Adeyemi', 'Helen Marsh', '2025-05-01', 'Not used by an OTC control.']
]
book('08 Group IT interface register.xlsx', [
  readMe('ABC plc – Group IT interface register, December 2026 (fictional)', [
    'Group IT\'s list of interfaces between applications, in its own IDs (INT-xxx).',
    'INT-101: CON-05 is a manual control with an interface, so it has a workflow and is in the interfaces inventory.',
    'INT-102: CON-03 is automated with an interface, so it is in both inventories: the automated control in IT dependencies and the interface in IT systems and interfaces.',
    'INT-104 and INT-105 carry the data controls rely on: Data should show them as a source of input data.',
    'INT-108 is a mistake in the register (prices are keyed by hand); INT-120 is used by no OTC control.']),
  ['Interfaces', [['Interface ID', 'Interface', 'Source application', 'Target application', 'Direction', 'Frequency', 'Method', 'Key data carried', 'Controls relying on it', 'IT owner', 'Business owner', 'Last changed', 'Comments'], ...IFS],
    [10, 30, 28, 28, 10, 20, 28, 60, 12, 14, 16, 12, 60]]
])

// ── 09. IT's report inventory ──
// IT's own report IDs, with the SAP transaction or program. No RPT-C refs: Perfirma has to suggest which
// of its reports each is, by name, system and transaction.
const REPORTS = [
  ['SAP-SD-041', 'Condition change documents (price changes)', 'SAP S/4HANA', 'Standard', 'Transaction VK13 change log / program RV16ACHD', 'Pricing team', 'Commercial Finance', '2023-06-12', 'RPT-C01 in the RCM'],
  ['PF-007', 'Approved price changes – weekly export', 'PriceFlow (pricing workflow)', 'Standard', 'Export "Approved requests"', 'Pricing team', 'Commercial Finance', '2025-02-03', ''],
  ['SAP-SD-118', 'Price changes by user (ZPRICE_USR)', 'SAP S/4HANA', 'Custom', 'Program ZSD_PRICE_CHG_BY_USER', 'Pricing team', 'Commercial Finance', '2024-11-21', 'Custom ABAP: needs C&A testing'],
  ['SAP-SD-012', 'Credit memo list', 'SAP S/4HANA', 'Standard', 'Transaction VF05 (billing type G2)', 'Credit Control', 'Credit Control', '2023-06-12', ''],
  ['WMS-R-05', 'Returns receipts', 'WMS', 'Standard', 'Report "Goods return notes"', 'Warehouse', 'Credit Control', '2024-06-30', ''],
  ['SAP-SD-090', 'Copy control and POD relevance', 'SAP S/4HANA', 'Standard', 'Transaction VTFL; SPRO delivery item categories', 'IT (ERP team)', 'Revenue Accounting', '2024-09-18', 'Configuration, for CON-03'],
  ['SAP-FI-233', 'Rebate accrual account line items', 'SAP S/4HANA', 'Standard', 'Transaction FBL3N, account 245000', 'Commercial Finance', 'Commercial Finance', '2023-06-12', ''],
  ['DW-SALES-02', 'YTD net sales by customer', 'Enterprise data warehouse', 'Query', 'Query NETSALES_YTD_CUST', 'BI team', 'Commercial Finance', '2026-01-20', ''],
  ['CLM-03', 'Active agreements extract', 'Contract repository (CLM)', 'Standard', 'Export "Agreements in force"', 'Commercial Finance', 'Commercial Finance', '2025-07-01', ''],
  ['BANK-01', 'MT940 daily statement', 'Bank portal (relationship bank)', 'Standard', 'MT940 file', 'Treasury', 'Accounts Receivable', '', ''],
  ['SAP-FI-017', 'Customer open items', 'SAP S/4HANA', 'Standard', 'Transaction FBL5N', 'Accounts Receivable', 'Accounts Receivable', '2023-06-12', ''],
  ['RPA-LOG-01', 'Cash application run log and exceptions', 'RPA platform', 'Custom', 'BOT-01 run log', 'IT (automation)', 'Accounts Receivable', '2026-03-02', ''],
  ['SAP-FI-021', 'Customer balances in local currency', 'SAP S/4HANA', 'Standard', 'Program S_ALR_87012178', 'Accounts Receivable', 'Accounts Receivable', '2023-06-12', ''],
  ['SAP-FI-002', 'G/L account balance display', 'SAP S/4HANA', 'Standard', 'Transaction FAGLB03', 'General Ledger', 'Accounts Receivable', '2023-06-12', ''],
  ['BL-REC-01', 'Account reconciliation (BlackLine)', 'BlackLine', 'Standard', 'Reconciliation workspace', 'Accounts Receivable', 'Accounts Receivable', '', ''],
  ['SAP-FI-300', 'Aged debt by customer', 'SAP S/4HANA', 'Custom', 'Program ZFI_AGED_DEBT', 'Credit Control', 'Credit Control', '2025-10-02', 'Not used by an OTC key control.'],
  ['SAP-MM-410', 'Open purchase orders', 'SAP S/4HANA', 'Standard', 'Transaction ME2N', 'Procurement', 'Procurement', '2023-06-12', 'Purchase to pay, not OTC.']
]
book('09 IT report inventory.xlsx', [
  readMe('ABC plc – IT report inventory, December 2026 (fictional)', [
    'IT\'s own list of reports, in its own IDs. Upload it in IT dependencies → Reports when uploading an inventory is available.',
    'Fifteen of the seventeen are the reports the RCM names (RPT-C01 to C17, less the two AI outputs, which are on the AI register). Perfirma should suggest which, from the name, system and transaction:',
    'for example SAP-FI-002 "G/L account balance display" (FAGLB03) is RPT-C16 "GL account balance", and SAP-FI-021 (S_ALR_87012178) is RPT-C15.',
    'SAP-FI-300 and SAP-MM-410 are used by no OTC control: they should not be linked to one.']),
  ['Reports', [['Report ID', 'Report name', 'Application', 'Type', 'Transaction / program', 'Run by', 'Business user', 'Last changed', 'Comments'], ...REPORTS], [12, 42, 30, 10, 44, 18, 20, 12, 36]]
])

// ── 10. The AI register ──
const AIS = [
  ['AIR-01', 'Credit note review agent', 'AI agent platform', 'Agent (LLM, vendor-hosted)', 'Credit Control', 'Reviews every credit note above £5,000 against its support; rates cleared, query or flag with a rationale. Never approves or posts.', 'Suggest only', 'Prompt and configuration v2.1', '2026-09-15', 'Rachel Moore', 'James Holloway', 'Yes – CON-02', 'High'],
  ['AIR-02', 'Rebate recalculation agent', 'AI agent platform', 'Agent (LLM, vendor-hosted)', 'Commercial Finance', 'Extracts rebate terms from executed agreements with clause references and recalculates the expected accrual.', 'Suggest only', 'Prompt and configuration v1.4', '2026-08-28', 'Rachel Moore', 'Sarah Whitfield', 'Yes – CON-04', 'High'],
  ['AIR-07', 'AP invoice coding assistant', 'AI agent platform', 'Agent (LLM, vendor-hosted)', 'Accounts Payable', 'Suggests GL coding for supplier invoices. A person accepts every suggestion.', 'Suggest only', 'v0.9 (pilot)', '', 'Rachel Moore', 'Fiona Gallagher', 'No', 'Medium'],
  ['AIR-11', 'Copilot in Microsoft 365', 'Microsoft 365', 'Assistant', 'All staff', 'Drafting and summarising emails and documents.', 'Assist', 'Vendor-managed', '', 'Rachel Moore', '', 'No', 'Low']
]
book('10 AI register.xlsx', [
  readMe('ABC plc – AI register, December 2026 (fictional)', [
    'The group\'s register of AI in use, kept by Group IT. Upload it in AI in controls when uploading an inventory is available.',
    'AIR-01 and AIR-02 are the agents in CON-02 and CON-04 (AI-01 and AI-02 in Perfirma). AIR-07 and AIR-11 are not used in a key control: they should not be linked to one.']),
  ['AI register', [['AI ID', 'Name', 'Platform', 'Type', 'Used by', 'What it does', 'Autonomy', 'Version in use', 'Last validated', 'IT owner', 'Business owner', 'Used in a SOX control', 'Risk rating'], ...AIS],
    [8, 30, 20, 26, 18, 70, 12, 28, 12, 14, 16, 18, 10]]
])

// ── 11. Procurement's third-party provider register, with BlackLine's CUECs ──
// Year end 31 December 2026. BlackLine: SOC 1 Type 2 to 30 Sep, bridged to 31 Dec (covered). RPA vendor:
// SOC 1 Type 2 to 30 Jun, no bridge letter (a gap). Bank and carrier: no SOC, controls in place instead.
// AI platform vendor: a SOC 2 only, which is not a SOC 1. Payroll: outside OTC.
const TP = [
  ['SUP-0042', 'BlackLine', 'Account reconciliation platform (SaaS): preparation, review and approval of reconciliations', 'Consumer (RUK, BEU); Group', 'CON-06', 'James Holloway', 'SOC 1 Type 2', '2025-10-01', '2026-09-30', '2026-12-31', 'Unqualified', 'None noted', 'Cloud hosting provider (carved out)', '', 'See the CUECs tab.'],
  ['SUP-0108', 'RPA vendor', 'Hosts and runs the RPA platform the cash application BOT runs on', 'Consumer (RUK, BEU)', 'CON-05', 'Rachel Moore', 'SOC 1 Type 2', '2025-07-01', '2026-06-30', '', 'Unqualified', '1 exception: one terminated user kept access for 9 days', 'Cloud hosting provider (inclusive)', '', 'No bridge letter yet: requested on 1 Dec.'],
  ['SUP-0115', 'AI platform vendor', 'Hosts the AI agent platform (credit note and rebate agents)', 'Consumer (RUK, BEU)', 'CON-02; CON-04', 'Rachel Moore', 'SOC 2 Type 2 (no SOC 1)', '2025-10-01', '2026-09-30', '', 'Unqualified', 'None noted', '', 'Version control and run logs reviewed monthly by Group IT; prompts locked; change tickets for every new version.', 'A SOC 2 covers security, not controls over financial reporting.'],
  ['SUP-0007', 'Relationship bank', 'Bank accounts, the bank portal and daily MT940 statements', 'Group', 'CON-05', 'Helen Marsh', 'None', '', '', '', '', '', '', 'Daily: closing balance on the statement agreed to the bank portal by Treasury. Monthly: bank reconciliation for every account, reviewed by the Treasury manager.', ''],
  ['SUP-0213', 'National carrier', 'Delivers goods and records proof of delivery, sent to SAP through the POD feed', 'Consumer (RUK)', 'CON-03', 'Laura Bennett', 'None', '', '', '', '', '', '', 'Monthly: deliveries without POD after 10 days followed up with the carrier; quarterly: 25 PODs agreed to the carrier portal.', ''],
  ['SUP-0301', 'Payroll bureau', 'Runs the monthly payroll', 'Group', '', 'Helen Marsh', 'SOC 1 Type 2', '2026-01-01', '2026-12-31', '', 'Unqualified', 'None noted', '', '', 'Payroll, not order to cash.']
]
const CUECS = [
  ['SUP-0042', 'CUEC-BL-01', 'User access to BlackLine is approved by the client and reviewed at least quarterly.', 'ITGC access review (Group IT)'],
  ['SUP-0042', 'CUEC-BL-02', 'Balances loaded into BlackLine are complete and accurate (the client checks the load).', 'CON-06'],
  ['SUP-0042', 'CUEC-BL-03', 'Preparer and approver are different people for each reconciliation (configured by the client).', 'CON-06'],
  ['SUP-0042', 'CUEC-BL-04', 'The client reviews the reconciliations BlackLine flags as overdue or auto-certified.', '']
]
book('11 Third-party provider register.xlsx', [
  readMe('ABC plc – third-party provider register, December 2026 (fictional)', [
    'Procurement\'s register of outsourced services, with what Internal Controls added for SOX. Upload it in Service organisations when uploading an inventory is available; until then, key the rows in.',
    'This is an inventory, not a SOC review: each provider, where it is used, the service, whether there is a SOC report, and if not, the controls in place.',
    'Fiscal year ends 31 December 2026. BlackLine is covered (SOC to 30 Sep, bridge letter to 31 Dec). The RPA vendor has a gap from 1 Jul. The AI platform vendor has only a SOC 2.',
    'The relationship owner signs off first, then the second line reviews it for scoping.']),
  ['Providers', [['Supplier ID', 'Provider', 'Service provided', 'Where used', 'Controls relying on it', 'Relationship owner', 'SOC report', 'SOC period from', 'SOC period to', 'Bridge letter to', 'Opinion', 'Exceptions', 'Subservice organisations', 'Controls in place if no SOC 1', 'Comments'], ...TP],
    [10, 20, 50, 24, 14, 16, 22, 12, 12, 12, 11, 40, 32, 70, 40]],
  ['CUECs', [['Supplier ID', 'CUEC ref', 'What ABC must do', 'ABC control that does it'], ...CUECS], [10, 12, 80, 30]]
])

// ── 12. Finance's data dictionary: the key data the controls use ──
const DD = [
  ['Customer number', 'The customer account in SAP (KNA1-KUNNR). Same number in the data warehouse.', 'SAP S/4HANA', 'KNA1-KUNNR', 'CON-04; CON-05; CON-06', 'Aisha Khan'],
  ['Customer number', 'Customer ID in the contract repository: the legal entity that signed, not the SAP account.', 'Contract repository (CLM)', 'Agreement.CustomerID', 'CON-04', 'Sarah Whitfield'],
  ['Open item amount', 'Each invoice, credit note and payment not yet cleared, in document currency.', 'SAP S/4HANA', 'BSID-DMBTR', 'CON-05; CON-06', 'Ben Cartwright'],
  ['GL closing balance', 'Opening balance plus debits less credits to the period end, account 140000.', 'SAP S/4HANA', 'FAGLFLEXT', 'CON-06', 'Marc de Vries'],
  ['Credit note amount', 'Value of a credit note (billing type G2), net of tax.', 'SAP S/4HANA', 'VBRK-NETWR', 'CON-02', 'Daniel Mensah'],
  ['POD date', 'The date and time the customer signed for the goods, from the carrier.', 'SAP S/4HANA', 'LIKP-PODAT', 'CON-03', 'Laura Bennett'],
  ['Price condition', 'List or promotional price, with its validity dates.', 'SAP S/4HANA', 'KONP-KBETR', 'CON-01', 'Priya Raman'],
  ['Rebate rate', 'The rebate percentage for a tier in an executed agreement.', 'Contract repository (CLM)', 'Agreement.Tier.Rate', 'CON-04', 'Oliver Grant'],
  ['YTD net sales', 'Net sales by customer from 1 January to the month end.', 'Enterprise data warehouse', 'NETSALES_YTD_CUST', 'CON-04', 'Hannah Patel'],
  ['Statement transaction amount', 'Each receipt on the daily bank statement.', 'Bank portal (relationship bank)', 'MT940 :61:', 'CON-05', ''],
  ['Unexplained difference', 'The AR sub-ledger total less the GL balance, after explained items. Threshold £1,000.', 'BlackLine', 'Reconciliation.Variance', 'CON-06', 'James Holloway']
]
book('12 Finance data dictionary.xlsx', [
  readMe('ABC plc – Finance data dictionary, key fields (fictional)', [
    'Finance\'s definitions of the key data the OTC controls rely on. Use it to fill the key fields on reports, interfaces and AI uses, then check Data.',
    '"Customer number" is defined twice, differently, in SAP and the contract repository: Data should show the conflict.',
    '"Statement transaction amount" has no owner, and the bank statement field comes in through interface INT-101: Data should show the interface as its source.']),
  ['Key data', [['Data field', 'Definition', 'System', 'Technical field', 'Used by controls', 'Data owner'], ...DD], [28, 80, 30, 26, 22, 18]]
])

// ── 13. The RCM again, with the interfaces filled in and a journal control added ──
// Same as ../upload/04, plus: the Interfaces column for CON-03, CON-05 and CON-06, and CON-07, a control
// performed by many people (manual journals), which Control Execution should suggest leaving out.
{
  const src = XLSX.readFile(path.join(__dirname, '..', 'upload', '04 RCM extract.xlsx'))
  const rcm = XLSX.utils.sheet_to_json(src.Sheets.RCM, { header: 1, defval: '' })
  const col = rcm[0].indexOf('Interfaces'); if (col < 0) throw new Error('no Interfaces column')
  const set = (ref, v) => { const r = rcm.find(x => x[0] === ref); if (!r) throw new Error(ref); r[col] = v }
  set('CON-03', 'Proof of delivery feed (carrier → SAP S/4HANA)')
  set('CON-05', 'Bank statement file (MT940)')
  set('CON-06', 'Balances to BlackLine (SAP S/4HANA → BlackLine)')
  const row = Object.fromEntries(rcm[0].map((h, i) => [h, i])); const r7 = rcm[0].map(() => '')
  Object.assign(r7, {
    [row['Control ID']]: 'CON-07', [row['Control name']]: 'Manual journal entry approval',
    [row['Control description']]: 'Every manual journal entry posted to the OTC accounts (revenue, trade receivables, rebate accruals) is approved in SAP workflow before posting by someone other than the preparer, within the approval limits. Journals are prepared and approved by many people across Consumer Finance, item by item.',
    [row['Control objective']]: 'Manual journals are authorised and accurate.', [row['Risk ID']]: 'R-CON-08', [row['Risk description']]: 'Unauthorised or inaccurate manual journals misstate revenue or receivables.',
    [row['Process']]: 'Order to cash', [row['Control owner']]: 'james.holloway@abc.example', [row['Preparer']]: 'Various', [row['Reviewer']]: 'Various',
    [row['Frequency']]: 'Event driven', [row['Control type']]: 'IT-dependent', [row['Preventive/Detective']]: 'Preventive', [row['Key control']]: 'Yes',
    [row['Entities']]: 'RUK; BEU', [row['FSLIs']]: 'Revenue; Trade receivables', [row['Assertions']]: 'Occurrence; Accuracy',
    [row['Evidence retained']]: 'SAP workflow approval log for each journal.', [row['Source systems']]: 'SAP S/4HANA'
  })
  rcm.push(r7)
  const wb = XLSX.utils.book_new()
  for (const n of src.SheetNames) {
    const ws = n === 'RCM' ? XLSX.utils.aoa_to_sheet(rcm) : src.Sheets[n]
    if (n === 'Read me') {
      const lines = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      lines.push([], ['December version: the Interfaces column filled in for CON-03, CON-05 and CON-06, and CON-07 Manual journal entry approval added (performed by many people: Control Execution should suggest leaving it out).'])
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lines), n); continue
    }
    if (n === 'RCM') ws['!cols'] = src.Sheets.RCM['!cols']
    XLSX.utils.book_append_sheet(wb, ws, n)
  }
  XLSX.writeFile(wb, here('13 RCM extract – December (interfaces and a journal control).xlsx')); console.log('wrote 13 RCM extract')
}

// ── Documents ──
put('14 CON-05 cash application – desk procedure (manual control with a BOT and an interface).docx', [
  ['title', 'CON-05 BOT cash application with exception review – desk procedure'],
  ['table', [['Control', 'CON-05 BOT cash application with exception review'], ['Owner', 'James Holloway, Financial Controller – Consumer'], ['Preparer', 'Sofia Martins, AR Analyst'], ['Reviewer', 'Ben Cartwright, AR Supervisor'],
    ['When', 'Daily, by 14:00; the weekly sample on Fridays'], ['Systems', 'Bank portal, RPA platform, SAP S/4HANA'], ['Interface', 'INT-101 Bank statement import (MT940): bank portal → RPA platform → SAP'], ['BOT', 'BOT-01 Cash application BOT']]],
  ['p', 'Version 2, 1 December 2026. Illustrative: ABC plc is fictional.'],
  ['h1', 'Before you start'],
  ['bullet', 'Check in the RPA platform that BOT-01 ran this morning and finished without an error (run log RPT-C14). If it did not run, tell Rachel Moore\'s team and apply the receipts by hand.'],
  ['bullet', 'Check the statement date on the MT940 (RPT-C12) is yesterday\'s, for every account: the interface sometimes picks up the previous file on a bank holiday.'],
  ['h1', 'Steps'],
  ['num', 'Open the BOT exception report (RPT-C14). For every exception (partial, short-paid or unidentified), find the customer and invoice from the remittance or the customer open items (FBL5N, RPT-C13), and apply it in SAP. About 40 minutes.'],
  ['num', 'Tie out: receipts on the bank statement = receipts the BOT applied + exceptions. Record the three totals on the daily tie-out sheet. If they do not agree, stop and tell Ben Cartwright. About 10 minutes.'],
  ['num', 'Put any receipt you cannot identify on the unapplied cash account and email the customer. About 15 minutes.'],
  ['num', 'Save the tie-out sheet and the exception report in the evidence folder for the day. About 5 minutes.'],
  ['h1', 'Review'],
  ['p', 'Ben Cartwright reviews the tie-out and the unapplied cash the same day, and signs the tie-out sheet. On Fridays he also picks 15 receipts the BOT applied during the week and checks each against the remittance and the invoice.'],
  ['p', 'What the reviewer checks: the three totals agree; every exception is applied or on the unapplied account with a note; the statement date is right; the BOT run finished; the 15-item sample (Fridays) has no error.'],
  ['h1', 'Where the evidence is kept'],
  ['p', 'SharePoint: https://abc.example/sites/consumer-finance/AR/CON-05/2026-11 (one folder per month, one sub-folder per day). Perfirma keeps the link, not the files.'],
  ['h1', 'What it relies on'],
  ['table', [['Item', 'What', 'Key fields'], ['RPT-C12', 'Bank statement file (MT940), through INT-101', 'Statement date; account number; closing balance; transaction amount; payer reference'],
    ['RPT-C13', 'Open AR items (FBL5N)', 'Customer; open item amount; due date'], ['RPT-C14', 'BOT run log and exception report', 'Run ID; receipts applied; exceptions with reason'],
    ['BOT-01', 'Cash application BOT, on the RPA platform', 'Matching rule: exact invoice reference and amount'], ['INT-101', 'Bank statement import (MT940)', 'Runs daily at 06:00 over SFTP']]]
])

put('15 CON-03 POD billing block – automated control description (IT).docx', [
  ['title', 'CON-03 POD billing block – automated control description'],
  ['p', 'Prepared by Marc de Vries, ERP Application Owner, for Laura Bennett, Revenue Accounting Lead. Version 1, 2 December 2026. Illustrative: ABC plc is fictional.'],
  ['p', 'CON-03 is an **automated** control: SAP performs it every time a delivery is billed. It has no desk procedure and no workflow. It is documented as an automated control in IT dependencies, and the proof of delivery feed it depends on (INT-102) is in the interfaces inventory.'],
  ['h1', 'How it works'],
  ['bullet', 'Delivery item categories used in Consumer (ZTAN, ZTAD) are POD-relevant: a delivery cannot be billed until a POD is posted against it.'],
  ['bullet', 'Copy control delivery → billing (VTFL, delivery type ZLF to billing type ZF2) checks the POD status; deliveries without POD stay billing-blocked.'],
  ['bullet', 'The billing date and the revenue posting date are the POD date, so revenue falls in the period the customer received the goods.'],
  ['h1', 'What goes in'],
  ['p', 'The POD comes from the carrier through INT-102 Proof of delivery feed (carrier portal → SAP, every 15 minutes, API through the integration platform). Key fields: delivery number; POD date and time; signed by.'],
  ['h1', 'What happens to exceptions'],
  ['p', 'Deliveries still blocked after 10 days are listed in report VLPODL and followed up with the carrier by Warehouse and logistics each month (a carrier control, recorded in the third-party provider register).'],
  ['h1', 'How it is tested'],
  ['bullet', 'Configuration: the copy control and item category settings (RPT-C07) agree to the baseline taken on 18 September 2024.'],
  ['bullet', 'Test of one: a delivery without POD cannot be billed; with POD it bills on the POD date.'],
  ['bullet', 'ITGCs over SAP: change management (transports through ChaRM) and access to configuration (SPRO).'],
  ['table', [['Item', 'Value'], ['System', 'SAP S/4HANA (S4P, client 100)'], ['Technical name', 'Copy control ZLF → ZF2 (VTFL) with POD relevance on item categories ZTAN, ZTAD'],
    ['Interface', 'INT-102 Proof of delivery feed'], ['Last changed', '18 September 2024 (transport S4PK900812)'], ['IT owner', 'Marc de Vries'], ['Business owner', 'Laura Bennett']]]
])

put('16 CON-01 weekly price change review – desk procedure.docx', [
  ['title', 'CON-01 Weekly price change review – desk procedure'],
  ['table', [['Control', 'CON-01 Weekly price change review'], ['Owner', 'Sarah Whitfield, Head of Commercial Finance'], ['Preparer', 'Tom Okafor, Pricing Analyst'], ['Reviewer', 'Priya Raman, Pricing Manager'],
    ['When', 'Weekly, every Monday for the week before'], ['Systems', 'SAP S/4HANA, Pricing workflow tool (PriceFlow)']]],
  ['p', 'Version 4, 28 November 2026. Illustrative: ABC plc is fictional.'],
  ['h1', 'Steps'],
  ['num', 'In SAP, run the condition change log (RPT-C01) for last Monday to Sunday, sales organisations 1100 and 2100. Screenshot the selection screen. About 10 minutes.'],
  ['num', 'Run the price changes by user report ZPRICE_USR (RPT-C03) for the same week. It is a custom report: check the total number of changes agrees to RPT-C01. About 10 minutes.'],
  ['num', 'Export the approved requests from PriceFlow (RPT-C02) for the same week. About 5 minutes.'],
  ['num', 'Agree every change in SAP to an approved request: price, validity dates, customer and material. Mark each one. About 1 hour.'],
  ['num', 'Investigate every change with no approved request, a different value, or made by a user outside the pricing team. Correct it in SAP with a new approved request. About 30 minutes, more when there are many.'],
  ['h1', 'Review'],
  ['p', 'Priya Raman checks the selection screens (period, sales organisations), that RPT-C01 and RPT-C03 agree, every unmatched change and its resolution, and signs the workpaper.'],
  ['h1', 'Where the evidence is kept'],
  ['p', 'SharePoint: https://abc.example/sites/commercial-finance/pricing/CON-01/2026 (one folder per week).']
])

put('17 CON-04 rebate accrual – AI-assisted procedure.docx', [
  ['title', 'CON-04 AI-assisted rebate accrual recalculation – procedure'],
  ['table', [['Control', 'CON-04 AI-assisted rebate accrual recalculation'], ['Owner', 'Sarah Whitfield, Head of Commercial Finance'], ['Preparer', 'Hannah Patel, Commercial Finance Analyst'], ['Reviewer', 'Oliver Grant, Commercial Finance Manager'],
    ['When', 'Monthly, by working day 3'], ['AI', 'AI-02 Rebate recalculation agent (AIR-02 in the AI register), version v1.4'], ['Interfaces', 'INT-104 Sales to data warehouse; INT-107 Agreements to AI agent']]],
  ['p', 'Version 2, 30 November 2026. Illustrative: ABC plc is fictional.'],
  ['h1', 'Steps'],
  ['num', 'Check the agent version shown on the run is v1.4, the version validated on 28 August 2026. If it is not, stop and tell Rachel Moore\'s team. About 5 minutes.'],
  ['num', 'Start the monthly run. The agent reads the agreements in force (RPT-C10, through INT-107) and YTD net sales by customer (RPT-C09, through INT-104), and recalculates the accrual. About 15 minutes.'],
  ['num', 'Check the number of agreements the agent read agrees to the contract repository\'s count of agreements in force. About 10 minutes.'],
  ['num', 'For every new or amended agreement and 5 others, check the tiers, rates and dates the agent extracted against the clause it cites. About 1 hour 30 minutes.'],
  ['num', 'Explain every variance the agent flags (above 5% or £10,000) and prepare any adjusting journal. About 1 hour.'],
  ['h1', 'Review'],
  ['p', 'Oliver Grant reviews the term checks, every flagged variance and its explanation, and approves any journal. The agent never posts a journal.']
])

put('18 BlackLine – service organisation relationship note.docx', [
  ['title', 'BlackLine – service organisation relationship note, FY2026'],
  ['p', 'Relationship owner: James Holloway, Financial Controller – Consumer. Reviewed for scoping by: Amelia Ross, Head of Internal Controls. 3 December 2026. Illustrative: ABC plc is fictional.'],
  ['h1', 'Where BlackLine is used and for what'],
  ['p', 'BlackLine hosts and runs the account reconciliation platform for the Consumer segment (Retail UK Ltd and Brands Europe BV) and the group. CON-06, the monthly AR sub-ledger to GL reconciliation, is prepared and approved in it. Balances come from SAP through INT-105.'],
  ['h1', 'Assurance'],
  ['table', [['Item', 'Detail'], ['Report', 'SOC 1 Type 2'], ['Period', '1 October 2025 to 30 September 2026'], ['Bridge letter', 'Received 25 November 2026, to 31 December 2026'], ['Opinion', 'Unqualified'], ['Exceptions', 'None noted'],
    ['Subservice organisation', 'Cloud hosting provider, carved out: physical security and infrastructure']]],
  ['p', 'ABC does not review the SOC report in Perfirma at this stage: this note records that there is one and that it covers the year.'],
  ['h1', 'What ABC must do (CUECs)'],
  ['table', [['CUEC', 'What ABC must do', 'ABC control'], ['CUEC-BL-01', 'Approve user access and review it at least quarterly.', 'ITGC access review'], ['CUEC-BL-02', 'Check the balances loaded are complete and accurate.', 'CON-06'],
    ['CUEC-BL-03', 'Configure a different preparer and approver for each reconciliation.', 'CON-06'], ['CUEC-BL-04', 'Review reconciliations flagged as overdue or auto-certified.', 'None yet: a gap to raise']]],
  ['h1', 'Sign-off'],
  ['num', 'James Holloway, as relationship owner: the service, where it is used and the assurance are right.'],
  ['num', 'Amelia Ross, second line: reviewed for scoping.']
])

put('19 CON-06 November 2026 – evidence location and reviewer notes.docx', [
  ['title', 'CON-06 AR reconciliation, November 2026 – evidence location and reviewer notes'],
  ['p', 'For confirming CON-06 for November 2026 in Control Execution. Illustrative: ABC plc is fictional.'],
  ['h1', 'Evidence'],
  ['p', 'The evidence stays in ABC\'s environment. Link: https://abc.example/sites/consumer-finance/AR/CON-06/2026-11'],
  ['bullet', 'BlackLine reconciliation 140000 for 1100 and 2100, prepared 4 December (working day 4), approved 5 December (working day 5).'],
  ['bullet', 'RPT-C15 and RPT-C16 with their selection screens.'],
  ['h1', 'How long it took'],
  ['p', 'Estimated 1 hour 30 minutes. It took 2 hours 45 minutes: the investigation step took 1 hour 30 minutes longer, because of a £14,200 unapplied cash item from a new customer in BEU.'],
  ['h1', 'Changes'],
  ['p', 'No change to the control this month. Separately, outside this confirmation: AR moves to the shared service centre in Kraków from 1 March 2027; Sofia Martins\'s preparation moves with it.']
])

console.log('done')
