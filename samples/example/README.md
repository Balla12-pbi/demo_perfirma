# The worked example as files to load (fictional)

Everything the example pages show, as a client would give it to you: the company, its people, the risk and control matrix, the inventories and the documents behind **AR-REC-01, Monthly AR sub-ledger to GL reconciliation**. Load them into a new company and the platform holds the same control, flowchart, workflow, ERP record and October period as the examples.

Everyone and everything is made up. Every email ends in `@retail.example`, a reserved domain that reaches nobody.

## The people

| Person | Role in the example |
| --- | --- |
| Maya Reed | Finance Controller; owns AR-REC-01 |
| Alex Patel | AR lead; prepares AR-REC-01 |
| Tom Hale | Financial control manager; reviews AR-REC-01 |
| Sam Ortiz, Priya Shah, Jordan Lee, Nina Kaur | The rest of Maya's team; own the other seven controls |
| Dana Brooks | ERP application owner (IT) |
| Lee Carter | SOX and internal controls lead (2nd line) |

## Step 1: the files that build the company (load all four, in order)

Create a company (for example "Example Retail Group"), then load each file. Use "Check the file" first.

| # | File | Where in Perfirma | What it gives you |
| --- | --- | --- | --- |
| 01 | `01 Group structure.xlsx` | Master data → Load or replace a whole list from a file → Group structure | The group, GB10 Retail UK Ltd and IE10 Retail Ireland Ltd |
| 02 | `02 FSLI matrix.xlsx` | … → FSLI matrix | 7 FSLIs, 8 accounts (including 120000 Trade receivables control), 4 processes |
| 03 | `03 Active Directory.xlsx` | … → Active Directory | The 9 people above, with their teams and managers |
| 04 | `04 RCM extract.xlsx` | … → RCM extract | The 8 controls, including AR-REC-01, with owners, preparers, reviewers and risks; the Reports (IPE) tab |

The RCM (04) does most of the work. As well as the eight controls, it creates every IT system, report and interface a control names, linked to that control, with the example's IDs: SYS-ERP, SYS-REC, RPT-014, IF-010 and so on. At this point they are drafts, with a name and an ID but no details.

## Step 2: the files that fill in the details (load the ones you want to show)

Nothing here makes a second copy of what the RCM created: 07 to 09 find each draft by its ID and fill in what the RCM cannot hold. 10 to 12 add what an RCM never lists.

| # | File | Where in Perfirma | What it adds |
| --- | --- | --- | --- |
| 05 | `05 Scoping FY2026.xlsx` | Scope and risk → Scoping summary → Load the scope from a file (FY2026) | What is in scope at GB10 and IE10: a decision made each year, not part of the RCM |
| 06 | `06 FSLIs as filed.xlsx` | Master data → FSLIs as filed → Choose the filing | The FSLIs as presented in the annual report, as a list (or use 17) |
| 07 | `07 IT systems inventory.xlsx` | IT systems → Upload your inventory | Owners, hosting, ITGC scope and the service organisation for the systems the RCM created; the ERP complete, as on its example record |
| 08 | `08 Interface register.xlsx` | Interfaces → Upload your inventory | Direction, frequency, nature and owners for the RCM's interfaces, including IF-010, the balances AR-REC-01 reconciles |
| 09 | `09 Report inventory.xlsx` | Reports → Upload your inventory | Owners, technical names and completeness checks for the RCM's four reports, including RPT-014, the aged debtors report |
| 10 | `10 Automated controls.xlsx` | Automated controls → Upload your inventory | AC-020 journal approval and AC-031 depreciation run: the RCM lists the controls that rely on them, not the automated controls themselves |
| 11 | `11 AI register.xlsx` | AI in controls → Upload your inventory | AI-003, the difference explainer on the AR-REC-01 flowchart, and AGT-007. An RCM does not list AI uses; the upload only notices AI in a description |
| 12 | `12 Service organisations.xlsx` | Service organisations → Upload your inventory | The cloud ERP vendor and its SOC 1 Type 2, which an RCM does not hold |

## Step 3: the documents

| # | File | Use it in | To get |
| --- | --- | --- | --- |
| 13 | `13 AR-REC-01 – desk procedure.docx` | Control workflows → AR-REC-01 → upload it, then “Fill the workflow from it” | The six-step workflow, about 1 hour 30 |
| 14 | `14 Receivables reconciliation – process narrative.docx` | Flowcharts → draft from a document | FC-014, three team lanes, the 1,000 decision |
| 15 | `15 AR-REC-01 October 2026 – evidence and reviewer notes.docx` | Control Execution → AR-REC-01, October 2026 | What Alex Patel confirms and Tom Hale signs off |
| 16 | `16 Cloud ERP vendor – SOC 1 relationship note.docx` | Service organisations → the cloud ERP vendor | The SOC period, the opinion and the four CUECs |
| 17 | `17 Annual report 2026 – primary statements.pdf` | Master data → FSLIs as filed → Choose the filing | The annual report itself: its income statement and balance sheet are read, and checked against the matrix (Intercompany balances is in the matrix but not filed) |
| 18 | `18 Step 1 – … .png` to `18 Step 6 – … .png` | Control workflows → AR-REC-01 → How to perform it → a step’s “Add a screenshot” | One screenshot of good evidence per step, from the same made-up figures, with what makes it good numbered on it, and names, customers and journal numbers blurred. Marked SAMPLE: replace with your own |

## Worth knowing

- Load the directory (03) before the RCM (04). Owners are matched by email; preparers and reviewers are matched by name.
- The inventories (07 to 12) use Perfirma's own column names, so each column maps itself.
- An inventory row that no control uses is skipped, as with any client's inventory. That covers HR and payroll, the data warehouse, the BI tool and their interfaces. Add them by hand if you want the full landscape the example shows.
- In the RCM, systems, reports and interfaces are written "ID: name" (for example "IF-010: Balances to the reconciliation tool"), so the drafts keep those IDs. A name without an ID gets the next free one (SYS-001, INT-001).
- Not in any file: the flowchart sign-offs, the approvals, the control runs and the consultations. They are done in the platform, by the people above.

Rebuild with `node samples/example/generate.js`. It reads the example's own data from `src/lib/domain`, so the files always match the example pages.
