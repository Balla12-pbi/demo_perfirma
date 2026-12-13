// The worked example’s control workflow, complete: AR-REC-01 as its preparer reads it. Made up, like the rest of the example.
import type { Content } from './controlWorkflow'
import { EX_STEPS } from './example'

const content = {
 "example": false,
 "approach": "hybrid",
 "automated": {
  "how_it_works": "",
  "inputs": "",
  "automation_type": "",
  "outputs": "",
  "exceptions": ""
 },
 "objective": "Each month, confirm that the AR sub-ledger (what each customer owes) agrees to the trade receivables balance in the general ledger, and that every difference is explained, supported and resolved. This gives assurance that the GL is complete and accurate, and that the receivables balance reported in the financial statements is right.",
 "control": "By working day 4 the preparer reconciles the AR sub-ledger to GL account 120000 in the reconciliation tool and explains every difference; by working day 5 an independent reviewer approves or rejects it.",
 "risk": "The GL is not complete and accurate: postings are missing, duplicated or misposted, so the sub-ledger and GL don’t agree. Ultimately, the AR balance reported in the financial statements could be wrong.",
 "plain": {
  "flow": [
   { "title": "Sales happen", "sub": "Invoices, customer payments and credit notes", "tag": "", "via": "" },
   { "title": "Customer list", "sub": "Keeps track of what each customer owes", "tag": "AR sub-ledger", "via": "recorded" },
   { "title": "Main accounts", "sub": "Holds the company’s overall totals", "tag": "General ledger", "via": "sent automatically" },
   { "title": "Financial statements", "sub": "What investors and auditors see", "tag": "", "via": "reported" }
  ],
  "adjust": "Manual adjustments can also go straight in here",
  "check": "each month, check that the customer list and the main accounts agree. If they don’t, find out why and fix it."
 },
 "relied_on_by": [
  {
   "name": "Monthly balance sheet reviews",
   "why": "Monthly balance sheet reviews rely on a GL balance that may be wrong."
  },
  {
   "name": "AR bad debt provision",
   "why": "The provision is calculated on aged balances that may not be complete."
  }
 ],
 "frequency_note": "Monthly, by working day 5",
 "timing": { "start": "Working day 2", "start_what": "Ledgers closed", "start_note": "Reports can be run", "submit": "Working day 4", "approve": "Working day 5" },
 "system": "ERP and Reconciliation tool",
 "skillset": "Accounts receivable and credit control",
 "reviewer_skillset": "Finance manager (review and judgement)",
 "access": {
  "items": [
   "ERP: run RPT-014 and the GL balance display for company codes GB10 and IE10",
   "Reconciliation tool: prepare (preparer) or approve (reviewer) the 120000 reconciliations"
  ],
  "request": {
   "label": "Ask the IT service desk (finance systems)",
   "url": null
  },
  "needs": [
   {
    "system": "ERP",
    "level": "run_reports",
    "who": "both"
   },
   {
    "system": "Reconciliation tool",
    "level": "edit",
    "who": "preparer"
   },
   {
    "system": "Reconciliation tool",
    "level": "approve",
    "who": "reviewer"
   }
  ]
 },
 "guides": [
  {
   "label": "Reconciliation tool: preparing an account reconciliation",
   "url": null
  },
  {
   "label": "Month-end close calendar 2026",
   "url": null
  }
 ],
 "good": {
  "items": [
   "Both report screenshots show company code, account, period and run date",
   "Unexplained difference of 1,000 or less, noted as rounding",
   "Every reconciling item has support, an owner and a date",
   "No item older than 60 days without an agreed action",
   "Prepared by working day 4, approved by working day 5"
  ],
  "examples": [
   {
    "label": "October 2026 reconciliation, approved",
    "url": null
   }
  ]
 },
 "templates": [
  {
   "label": "AR reconciliation template (in the reconciliation tool)",
   "url": null
  }
 ],
 "steps": [
  {
   "title": "Extract the AR sub-ledger balance",
   "role": "preparer",
   "minutes": 10,
   "where": "system",
   "annotation": "",
   "evidence_needed": "Aged debtors report with the key date, company codes and total visible",
   "summary": "Run the customer open items report at the month end and note the total AR balance.",
   "details": "",
   "kind": "Report extraction",
   "category": "Report extraction",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "In the ERP, run RPT-014 (customer open items) with the parameters below",
    "Export to Excel and note the total AR balance",
    "Save as AR_Subledger_YYYY-MM.xlsx and attach it in the reconciliation tool"
   ],
   "if_fails": [],
   "estimate_note": "",
   "actual_minutes": null,
   "report": {
    "technical_name": "RPT-014",
    "source": "ERP",
    "date_field": "Open items at key date",
    "date_range": "Last day of the month",
    "fields": [
     "Company codes GB10, IE10",
     "Customers: all, including one-time",
     "Reconciliation account 120000"
    ],
    "entities": [
     "GB10",
     "IE10"
    ],
    "save_as": "AR_Subledger_YYYY-MM.xlsx"
   },
   "example": {
    "caption": "",
    "link": null
   },
   "why": "",
   "mistake": ""
  },
  {
   "title": "Extract the GL balance and run the IPE checks",
   "role": "preparer",
   "minutes": 15,
   "where": "system",
   "annotation": "",
   "evidence_needed": "IPE template with both parameter screens and the trial balance tie-out",
   "summary": "Get the GL balance for the same period, then check both reports before relying on them.",
   "details": "",
   "kind": "Completeness and accuracy check",
   "category": "Completeness and accuracy check",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "Run the GL balance display for account 120000, company codes GB10 and IE10, the closing period",
    "Record the closing balance",
    "Check both reports use the same company codes and period end",
    "Agree the GL balance to the trial balance",
    "Agree the AR report total to the sum of customer balances",
    "Record the results and screenshots on the IPE template"
   ],
   "if_fails": [],
   "estimate_note": "",
   "actual_minutes": null,
   "report": {
    "technical_name": "GL balance display",
    "source": "ERP",
    "date_field": "Period",
    "date_range": "Periods 1 to the closing month",
    "fields": [
     "Account 120000",
     "Ledger 0L",
     "Closing balance"
    ],
    "entities": [
     "GB10",
     "IE10"
    ],
    "save_as": "GL_120000_YYYY-MM.pdf"
   },
   "example": {
    "caption": "",
    "link": null
   },
   "why": "",
   "mistake": "If the period is not closed yet, wait: balances run before the close can change."
  },
  {
   "title": "Compare the balances and calculate the difference",
   "role": "preparer",
   "minutes": 10,
   "where": "system",
   "annotation": "",
   "evidence_needed": "The reconciliation showing both balances, the reconciling items and the unexplained difference",
   "summary": "Enter both balances in the reconciliation tool and check the unexplained difference against the threshold.",
   "details": "",
   "kind": "Reconciliation",
   "category": "Reconciliation",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "Enter the AR sub-ledger and GL balances in the reconciliation tool",
    "The reconciliation tool calculates the difference",
    "List the known reconciling items carried forward from last month",
    "Check the unexplained difference against the threshold"
   ],
   "if_fails": [
    "The unexplained difference is more than 1,000",
    "A reconciling item is not described and supported",
    "A reconciling item is older than 60 days"
   ],
   "estimate_note": "",
   "actual_minutes": null,
   "report": null,
   "example": {
    "caption": "",
    "link": null
   },
   "why": "An unexplained or old difference can hide a misposting or a missing invoice. The threshold keeps rounding from blocking the close, while anything material is investigated.",
   "mistake": ""
  },
  {
   "title": "Investigate and resolve the differences",
   "role": "preparer",
   "minutes": 30,
   "where": "system",
   "annotation": "",
   "evidence_needed": "Reconciling items in the reconciliation tool, each with an explanation and a supporting document",
   "summary": "Find the cause of each difference, correct genuine errors by journal and document every item.",
   "details": "",
   "kind": "Exception investigation",
   "category": "Exception investigation",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "Look for postings to 120000 made directly in the GL, bypassing the sub-ledger",
    "Check timing items, FX revaluation and unapplied cash",
    "Raise a journal request for any genuine error",
    "Document each item in the reconciliation tool with its support",
    "Escalate items over 10,000 or older than 60 days to Beyonce Zed"
   ],
   "if_fails": [],
   "estimate_note": "",
   "actual_minutes": null,
   "report": null,
   "example": {
    "caption": "",
    "link": null
   },
   "why": "",
   "mistake": "Do not post a “plug” journal to force the balances to agree. Every difference must be explained."
  },
  {
   "title": "Attach the evidence and submit",
   "role": "preparer",
   "minutes": 5,
   "where": "system",
   "annotation": "",
   "evidence_needed": "Reconciliation in “Submitted” status with all attachments",
   "summary": "Attach everything and submit the reconciliation for review by working day 4.",
   "details": "",
   "kind": "Preparer sign-off",
   "category": "Preparer sign-off",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "Attach both reports, the IPE template and the support for reconciling items",
    "Confirm the unexplained difference is within the threshold",
    "Submit the reconciliation for review in the reconciliation tool by working day 4"
   ],
   "if_fails": [],
   "estimate_note": "",
   "actual_minutes": null,
   "report": null,
   "example": {
    "caption": "",
    "link": null
   },
   "why": "",
   "mistake": ""
  },
  {
   "title": "Review and approve",
   "role": "reviewer",
   "minutes": 20,
   "where": "system",
   "annotation": "",
   "evidence_needed": "Reconciliation in “Approved” status with the reviewer’s name and date",
   "summary": "Check the reconciliation, challenge the reconciling items, and approve or reject in the reconciliation tool by working day 5.",
   "details": "",
   "kind": "Independent review and approval",
   "category": "Independent review and approval",
   "report_id": null,
   "criteria": {
    "rules": null,
    "data": null,
    "source": null,
    "stable": null,
    "judgement": null
   },
   "todo": [
    "Agree both balances to the attached reports and the trial balance",
    "Challenge the reconciling items: are they valid, supported and recent?",
    "Check that correcting journals were raised and posted",
    "Approve in the reconciliation tool by working day 5, or reject with comments"
   ],
   "if_fails": [],
   "estimate_note": "",
   "actual_minutes": null,
   "report": null,
   "example": {
    "caption": "",
    "link": null
   },
   "why": "",
   "mistake": "The reviewer must be a different person from the preparer."
  }
 ],
 "problem": {
  "summary": "If something does not look right, stop and ask before you sign.",
  "what_to_do": [
   "Rounding: no investigation is needed if the total unexplained difference is within 1,000. Note it as rounding in the reconciliation tool.",
   "An item open over 60 days: escalate to Beyonce Zed (control owner) with your findings, agree an action and a date, and record it in the reconciliation tool.",
   "A manual journal posted directly to the AR control account: not permitted, as the account is posted only from the sub-ledger. Treat it as a reconciling item, find who posted it and why, and tell the control owner.",
   "Access to the ERP or the reconciliation tool: the IT service desk (finance systems). The SOX approach or audit requests: the internal controls team."
  ]
 },
 "evidence": [
  {
   "title": "AR sub-ledger report",
   "note": "RPT-014 with the selection screenshot"
  },
  {
   "title": "GL balance",
   "note": "GL balance display with the parameters"
  },
  {
   "title": "The reconciliation",
   "note": "Prepared by working day 4, approved by working day 5"
  },
  {
   "title": "Support for reconciling items",
   "note": "Journals, remittances, escalation notes"
  }
 ],
 "evidence_folder": null
} as unknown as Content
/** Each step with the example’s own title and a sample of its evidence. */
export const EX_WORKFLOW: Content = { ...content, policies: [{ label: 'Balance sheet reconciliation policy, with the thresholds', url: null }], steps: content.steps.map((s, i) => ({ ...s, title: EX_STEPS[i]?.title ?? s.title })) }
