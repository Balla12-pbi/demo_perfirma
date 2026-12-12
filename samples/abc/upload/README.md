# ABC plc as files to upload (fictional)

The same company as `ABC plc demo.sql`: the people and teams of the OTC org chart, the three Consumer entities, CON-01 to CON-06 with their systems and reports. Use these to build the demo through the uploads, as a client would, instead of with the SQL.

## Load them in this order, into a new company

Uploading into the ABC plc company already filled by the SQL replaces its lists, so create a new company (for example "ABC plc (uploads)") first.

| # | File | Where in Perfirma | What it holds |
| --- | --- | --- | --- |
| 1 | `01 Group structure.xlsx` | Master data → Load or replace a whole list from a file → Group structure | ABC plc, Retail UK Ltd (RUK), Brands Europe BV (BEU), each with its segment, business unit (Group functions, UK retail, European brands) and region |
| 2 | `02 FSLI matrix.xlsx` | … → FSLI matrix | 4 FSLIs, 7 accounts, order to cash and the other processes |
| 3 | `03 Active Directory.xlsx` | … → Active Directory | 37 people, with Department as their team and their managers |
| 4 | `04 RCM extract.xlsx` | … → RCM extract | CON-01 to CON-06, and the Reports (IPE) tab with RPT-C01 to C17 |
| 5 | `05 Scoping FY2026.xlsx` | Scope and risk → Scoping summary → Load the scope from a file (FY2026) | Revenue, trade receivables, accruals and cash in scope at RUK and BEU |
| 6 | `06 FSLIs as filed.xlsx` | Master data → FSLIs as filed (type them in) | The FSLIs as filed |

Check each file first ("Check the file"), then load it.

## What the uploads create, and what they cannot

- From the RCM: the IT systems, reports and the interface each control names, as drafts linked to the control; an automated control for CON-03; a risk assessment for each control with a threshold.
- Not in any upload (as with a real client): the AI agents' details (AI-01, AI-02), BOT-01, BlackLine as a service organisation, the flowchart, the CON-06 workflow, control runs and consultations. The owners name the AI and BOT when they confirm their controls; the test pack documents draft the flowchart and the workflows.

Rebuild with `node samples/abc/upload/generate.js`: it reads the people, controls and reports from `../generate.js`, so the two stay the same.
