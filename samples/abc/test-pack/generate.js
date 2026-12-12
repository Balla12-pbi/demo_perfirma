// The ABC plc test pack: documents to try the 26 Nov release with. Fictional; built on the ABC plc demo.
const fs = require('fs'); const { docx } = require('./mkdocx')
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true })
const put = (name, blocks) => fs.writeFileSync(`${out}/${name}`, docx(blocks))

// 1. The order-to-cash narrative, for "Draft from a narrative" in Flowcharts.
put('01 ABC plc – Consumer order-to-cash narrative (for the flowchart).docx', [
  ['title', 'ABC plc – Consumer order to cash: process narrative'],
  ['p', 'Version 3, 26 November 2026. Owner: James Holloway, Financial Controller – Consumer. Illustrative: ABC plc is fictional.'],
  ['p', 'This narrative describes how a customer order becomes cash in the Consumer segment (Retail UK Ltd, company code 1100, and Brands Europe BV, company code 2100). It names the team that performs each step, the key controls from the RCM (CON-01 to CON-06), and the systems, reports and AI agents each step relies on.'],
  ['h1', '1. Pricing and promotions – Commercial Finance'],
  ['p', 'The process starts when a key account manager requests a new list or promotional price. **Commercial Finance** raises the request in the Pricing workflow tool, where the Pricing Manager, Priya Raman, approves it.'],
  ['p', 'Once approved, the Pricing Analyst, Tom Okafor, keys the price condition into SAP S/4HANA with its validity dates.'],
  ['p', 'Every week, Commercial Finance performs **CON-01 Weekly price change review**: the Pricing Analyst runs the price condition change log (RPT-C01) and the price changes by user report (RPT-C03) in SAP and agrees every change to the approved price change register (RPT-C02) from the Pricing workflow tool. The control addresses risk R-CON-01, unauthorised or inaccurate price changes. Priya Raman reviews and signs off.'],
  ['h1', '2. Order, picking and delivery – Warehouse and logistics'],
  ['p', 'Sales orders are created in SAP S/4HANA at the agreed price. The **Warehouse and logistics** team picks and packs the goods in the Warehouse management system and ships them with the carrier.'],
  ['p', 'When the customer signs for the goods, the carrier’s proof of delivery (POD) is recorded against the delivery in SAP S/4HANA.'],
  ['h1', '3. Billing and revenue – Revenue Accounting'],
  ['p', '**Revenue Accounting** bills the delivery. **CON-03 POD billing block** is an automated control in SAP S/4HANA: a delivery cannot be billed until its POD is recorded, so revenue is not recognised before control passes to the customer (risk R-CON-03). The configuration is checked with the billing relevance configuration report (RPT-C07).'],
  ['p', 'The invoice posts revenue and a receivable to the AR sub-ledger in SAP S/4HANA.'],
  ['p', 'Each month, Commercial Finance performs **CON-04 AI-assisted rebate accrual recalculation**: the Rebate recalculation agent (AI-02) on the AI agent platform reads the executed trade agreements (RPT-C10, from the Contract repository) and YTD net sales by customer (RPT-C09, from the BI / data warehouse), recalculates the expected accrual and compares it with the booked accrual (RPT-C08). Hannah Patel checks the terms and every flagged variance; Oliver Grant approves any journal. Risk R-CON-04.'],
  ['h1', '4. Returns and credit notes – Credit Control'],
  ['p', 'When a customer returns goods, the Warehouse management system records a goods return note against the approved RMA. **Credit Control** then raises the credit note in SAP S/4HANA.'],
  ['p', 'Each month, Credit Control performs **CON-02 AI-assisted credit note review**: the Credit note review agent (AI-01) reviews every credit note above £5,000 in the credit note register (RPT-C04) against the goods return notes (RPT-C05) and the original invoice, and rates each one cleared, query or flag (output RPT-C06). The agent never approves or posts anything.'],
  ['p', 'Is every flagged credit note resolved? If not, Emma Clarke investigates it with the customer and the sales team, and reverses any credit that is not supported. If yes, Daniel Mensah, Credit Control Manager, reviews every flag and 10 cleared credit notes, and signs off. Risk R-CON-02.'],
  ['h1', '5. Cash and month end – Accounts Receivable'],
  ['p', 'Customers pay by bank transfer. **Accounts Receivable** receives the daily bank statement (MT940, RPT-C12) from the Banking portal.'],
  ['p', 'Daily, **CON-05 BOT cash application with exception review**: the cash application BOT (BOT-01) on the RPA platform matches receipts to open items (RPT-C13) and applies them in SAP S/4HANA. Sofia Martins works through the BOT exception report (RPT-C14) the same day; Ben Cartwright reviews the unapplied cash. Risk R-CON-05.'],
  ['p', 'At month end, Accounts Receivable performs **CON-06 Monthly AR sub-ledger to GL reconciliation** in BlackLine: Sofia Martins reconciles the AR sub-ledger report (RPT-C15, S_ALR_87012178) to the GL account balance (RPT-C16, FAGLB03) for trade receivables account 140000 and explains every difference in the AR reconciliation (RPT-C17). Ben Cartwright approves it by working day 5. Risk R-CON-07.'],
  ['p', 'The process ends when the reconciled receivables balance passes to the month-end close.'],
  ['h1', 'Systems named in this narrative'],
  ['table', [['System', 'Used for'], ['SAP S/4HANA', 'Orders, deliveries, billing, AR sub-ledger and GL'], ['Pricing workflow tool', 'Price change requests and approvals'], ['Warehouse management system', 'Picking, packing and goods returns'],
    ['Contract repository', 'Executed trade agreements'], ['BI / data warehouse', 'YTD net sales by customer'], ['AI agent platform', 'AI-01 and AI-02'], ['Banking portal', 'Bank statements'], ['RPA platform', 'BOT-01'], ['BlackLine', 'AR reconciliation (CON-06)']]]
])

// 2. CON-06's desk procedure: the right document for CON-06's guided workflow.
put('02 CON-06 AR reconciliation – desk procedure (right document).docx', [
  ['title', 'CON-06 Monthly AR sub-ledger to GL reconciliation – desk procedure'],
  ['table', [['Control', 'CON-06 Monthly AR sub-ledger to GL reconciliation'], ['Owner', 'James Holloway, Financial Controller – Consumer'], ['Preparer', 'Sofia Martins, AR Analyst'], ['Reviewer', 'Ben Cartwright, AR Supervisor'],
    ['When', 'Monthly: prepared by working day 4, approved by working day 5'], ['Systems', 'SAP S/4HANA, BlackLine'], ['Policy', 'Balance sheet reconciliation policy FIN-POL-07: https://intranet.abc.example/finance/policies/balance-sheet-reconciliations']]],
  ['h1', 'Why we do it'],
  ['p', 'Each month we make sure the AR sub-ledger (what each customer owes us) agrees to the trade receivables balance in the general ledger, and that every difference is explained, supported and put right. If the two did not agree, invoices or receipts could be missing, duplicated or posted to the wrong account, and the receivables in the accounts would be wrong.'],
  ['p', 'It sits after cash application (CON-05): receipts must be applied before the sub-ledger is taken. The month-end close, the balance sheet review and the bad debt provision all start from the reconciled balance.'],
  ['h1', 'Steps'],
  ['num', '**Extract the AR sub-ledger balance.** In SAP, run S_ALR_87012178 (customer open items) for company codes 1100 and 2100, open items at the month-end key date, all customers including one-time customers, reconciliation account 140000. Export to Excel, note the total, save as AR_Subledger_YYYY-MM.xlsx and attach it in BlackLine. About 10 minutes.'],
  ['num', '**Extract the GL balance and run the IPE checks.** Run FAGLB03 for account 140000, the same company codes and the period. Check both reports use the same company codes and period end, agree the GL balance to the trial balance and the sub-ledger total to the sum of customer balances. Record the results and screenshots on the IPE template. About 15 minutes.'],
  ['num', '**Compare the balances.** Enter both balances in the BlackLine reconciliation, list the reconciling items carried forward and check the unexplained difference. It is within threshold only if the unexplained difference is £1,000 or less, every reconciling item is described and supported, and none is older than 60 days. About 10 minutes.'],
  ['num', '**Investigate and resolve differences.** Look for direct GL postings to 140000 that bypassed the sub-ledger, timing items, FX revaluation and unapplied cash. Raise a journal request for any genuine error and document each item in BlackLine. Escalate items over £10,000 or older than 60 days to James Holloway. Do not post a plug journal to force the balances to agree. 20 to 40 minutes.'],
  ['num', '**Attach evidence and submit.** Attach both reports, the IPE template and the support for each reconciling item, and submit in BlackLine by working day 4. About 5 minutes.'],
  ['num', '**Review and approve.** Ben Cartwright agrees both balances to the reports and the trial balance, challenges the reconciling items, checks correcting journals were posted, and approves in BlackLine by working day 5, or rejects with comments. About 20 minutes.'],
  ['h1', 'The reports'],
  ['table', [['Report', 'Parameters', 'Key fields', 'Extraction'],
    ['RPT-C15 AR sub-ledger report (S_ALR_87012178)', 'Company codes 1100, 2100; open items at the month-end key date; all customers incl. one-time; reconciliation account 140000', 'Company code, Customer, Open item amount, Due date, Sub-ledger total', 'Excel and PDF; total amount visible; row count visible'],
    ['RPT-C16 GL account balance (FAGLB03)', 'Account 140000; company codes 1100, 2100; fiscal year and period', 'Company code, GL account, Closing balance, Currency', 'PDF; total visible; no row count']]],
  ['h1', 'What a good, complete month looks like'],
  ['bullet', 'Both reports with their parameter screens, agreed to the trial balance on the IPE template.'],
  ['bullet', 'Every reconciling item explained, supported and less than 60 days old.'],
  ['bullet', 'Unexplained difference of £1,000 or less.'],
  ['bullet', 'Submitted by working day 4 and approved by a different person by working day 5.'],
  ['h1', 'Evidence kept in BlackLine'],
  ['bullet', 'AR_Subledger_YYYY-MM.xlsx and the FAGLB03 printout'], ['bullet', 'IPE template'], ['bullet', 'Support for each reconciling item'], ['bullet', 'Reviewer approval with name and date'],
  ['h1', 'If something is wrong'],
  ['p', 'A manual journal posted directly to 140000 should not happen: treat it as a reconciling item, find out who posted it and why, and tell James Holloway. If you are unsure whether a difference matters, consult the second line (Amelia Ross) before approving.']
])

// 3. A document about CON-05, to test that CON-06's workflow spots the wrong narrative.
put('03 CON-05 cash application desk note (wrong document for CON-06).docx', [
  ['title', 'CON-05 BOT cash application – exception handling desk note'],
  ['p', 'Owner: James Holloway. Preparer: Sofia Martins. Reviewer: Ben Cartwright. Daily.'],
  ['p', 'This note explains how Accounts Receivable deals with the exceptions the cash application BOT (BOT-01) cannot apply. It is about CON-05 only.'],
  ['h1', 'Steps'],
  ['num', 'Each morning, download the MT940 bank statement (RPT-C12) from the Banking portal and confirm the BOT run started on the RPA platform.'],
  ['num', 'Open the BOT cash application log and exception report (RPT-C14). Every receipt is either applied, partly applied or unapplied.'],
  ['num', 'For each unapplied receipt, search the open items report (RPT-C13, FBL5N) by amount, remittance reference and payer name, and apply it manually in SAP when the match is certain.'],
  ['num', 'Receipts that still cannot be matched go to the unapplied cash account with a note; chase the customer for a remittance advice the same day.'],
  ['num', 'Ben Cartwright reviews the unapplied cash listing and the manual applications, and signs off the daily exception report.'],
  ['h1', 'Watch out'],
  ['bullet', 'Never apply a receipt to the oldest invoice just to clear it: apply it to what the customer paid.'],
  ['bullet', 'Unapplied cash older than 5 days is escalated to the Credit Control Manager.']
])

// 4. CON-02's procedure: an AI-assisted control, for its guided workflow (guides from GuideMate include the AI agent).
put('04 CON-02 AI-assisted credit note review – procedure.docx', [
  ['title', 'CON-02 AI-assisted credit note review – procedure'],
  ['table', [['Control', 'CON-02 AI-assisted credit note review'], ['Owner', 'James Holloway'], ['Preparer', 'Emma Clarke, Credit Control Analyst'], ['Reviewer', 'Daniel Mensah, Credit Control Manager'],
    ['When', 'Monthly, by working day 3'], ['AI agent', 'AI-01 Credit note review agent, version 2.3 on the AI agent platform'], ['Systems', 'SAP S/4HANA, Warehouse management system, AI agent platform']]],
  ['h1', 'Why we do it'],
  ['p', 'Credit notes reduce revenue and receivables. The review makes sure every credit note above £5,000 is genuine, supported by returned goods or an agreed price adjustment, approved within authority and not a duplicate. It sits after the credit note is raised in SAP and before the month-end close.'],
  ['h1', 'Steps'],
  ['num', '**Run the credit note register.** In SAP, run the credit note register (RPT-C04) for both company codes and the month, filtered to credit notes above £5,000. Note the row count and total.'],
  ['num', '**Check the agent’s input is complete.** Agree the row count and total the agent received to the register. Note the run log ID and the agent version (2.3).'],
  ['num', '**Review the agent’s output.** Open the AI agent credit note review output (RPT-C06). Every flagged and every query credit note is investigated against the goods return note (RPT-C05) and the original invoice.'],
  ['num', '**Re-perform a sample.** Re-perform 10 credit notes the agent cleared, chosen across customers and sizes, and record the result.'],
  ['num', '**Resolve the exceptions.** Reverse any credit note that is not supported, and escalate any approved outside the delegated authority matrix to James Holloway.'],
  ['num', '**Review and sign off.** Daniel Mensah reviews the output with Emma’s annotations, the sample and the resolutions, and signs off.'],
  ['h1', 'Report details'],
  ['table', [['Report', 'Parameters', 'Key fields', 'Extraction'], ['RPT-C04 Credit note register', 'Company codes 1100, 2100; posting date in the month; amount above £5,000', 'Credit note, Customer, Amount, Approver, Reason code', 'Excel and PDF; total visible; row count visible']]],
  ['h1', 'Watch out'],
  ['bullet', 'Use only AI-01 at the version it was validated at (2.3). A different version is a change: consult the second line first.'],
  ['bullet', 'The agent suggests; you decide. Keep the run log ID and your annotations as evidence.']
])
console.log(fs.readdirSync(out).join('\n'))
