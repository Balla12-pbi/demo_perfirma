# Perfirma sample data: Halden Group (fictional)

A UK-listed group with a US listing and entities in the United Kingdom, Ireland, the
United States and Canada. Structure, people and controls only: no financial data.
Every email ends in `@halden.example`.

The full walkthrough for both views (2nd line and 1st line) is the demo guide:
https://claude.ai/artifact/VosHezTTD2FBErmMsu95wH

| # | File | Load it under |
| --- | --- | --- |
| 01 | Group structure.xlsx | Master data → Load or replace a whole list from a file |
| 02 | FSLI matrix.xlsx | the same |
| 03 | Active Directory.xlsx | the same |
| 04 | RCM extract.xlsx | the same |
| 05 | Scoping FY2026.xlsx | Scope and risk → Scoping summary → Load the scope from a file (FY2026) |
| 06 | FSLIs as filed.xlsx | Master data → FSLIs as filed (typed in) |
| 07 | Records to complete by hand.xlsx | typed on RPT-0142, the AI agent, PayFirst and the regulations |
| 08 | TRS-01 Bank reconciliation SOP.txt | TRS-01's workflow, step 1, then Draft steps |
| 09 | P2P-01 walkthrough call.vtt | P2P-01's workflow, step 1, as a meeting transcript |

Personas: Laura Bennett (Head of Internal Controls) for the 2nd line; Daniel Mensah
(Financial Controller, Consumer) for the 1st line: he owns OTC-03 and P2P-01 and manages
Chloe Barker, Ravi Patel and Aoife Brennan, who own controls too.

Rebuild the files with `node samples/halden/generate.js`.
