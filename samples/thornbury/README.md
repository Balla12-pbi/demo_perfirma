# Thornbury Valve Works plc: a new company to test with (fictional)

A second company, built from nothing, with a different process from ABC plc: **procure to pay**. Use it to check the platform works the way the platform map and the 4 December comments describe, with **`Perfirma test guide – Thornbury Valve Works.html`**: each comment and each item on the platform map, whether Perfirma does it today, and checks to tick with these files, in the order a client would work.

Every person, ID and email is invented; all emails end in `@thornbury.example` and reach nobody.

## Start

As the platform map shows: start the company and upload its master data, and everything else is built from it. On the map, **master data** is the RCM, FSLI × business process, FSLI × chart of accounts, company structure (entities, segment, region, business unit) and Active Directory with reporting lines. The company's own inventories, narratives and procedures are **company documentation**: each comes in at its own centre, as the map and the 4 December comments say ("upload it at this stage").

1. In Perfirma, create a new company, for example "Thornbury Valve Works plc (test)", with its fiscal year ending in December. Turn on flowcharts, AI in controls, service organisations and input data.
2. Upload the master data: 01 to 05 under Master data, in order (type in 06).
3. Owners confirm their controls, then build the workflows from the procedures 15 to 20.
4. Each centre's own upload, at its turn: 09, 11a and 11b in IT dependencies; 10 in AI in controls; 11 in Service organisations; 07 and 08 in IT systems & interfaces. Each matches what the RCM and the workflows already drafted and fills it in.
5. Then Data (draft the input data from the records; 13 is only to compare), Flowcharts (14), Control Execution (22), analytics, logs and the year end.

Follow `Perfirma simple test guide – Thornbury.html` for this order, step by step. The full guide (`Perfirma test guide – Thornbury Valve Works.html`) covers every 4 December comment but still loads the inventories up front.

## The files

| # | File | What it is | Where in Perfirma |
| --- | --- | --- | --- |
| **Master data** | | | |
| 01 | Group structure | TVW plc, Thornbury Valves UK Ltd (TVU), Thornbury Flow GmbH (TFG), each with its segment, business unit and region | Master data → load a whole list → Group structure |
| 02 | FSLI matrix | 6 FSLIs, their accounts and processes | … → FSLI matrix |
| 03 | Active Directory | 21 people, teams and managers | … → Active Directory |
| 04 | RCM extract | P2P-01 to P2P-07, with systems, Reports (IPE) tab and interfaces | … → RCM extract |
| 05 | Scoping FY2026 | In scope at TVU and TFG | Scope and risk → Scoping summary |
| 06 | FSLIs as filed | To type in | Master data → FSLIs as filed |
| **Company documentation** | | | |
| 07 | IT application inventory | IT's own list: 8 used by P2P controls, 2 not | IT systems & interfaces → Upload your inventory |
| 08 | IT interface register | 7 interfaces: automated with an interface (P2P-02), manual with an interface (P2P-04), one the RCM misses (IFC-06), one unused | Interfaces → Upload your inventory |
| 09 | IT report inventory | 11 reports under IT's own names; 10 are the RCM's | IT dependencies → Reports → Upload your inventory |
| 10 | AI register | AIR-03 (P2P-03); AIR-05, used in the payment run though the RCM does not say so; AIR-09 in no control | AI in controls → Upload your inventory |
| 11 | Third-party provider register | Covered, a gap with a qualified opinion, SOC 2 only, two with controls in place, one outside P2P; CUECs | Service organisations → Upload your inventory |
| 11a | BOT register | RB-001 (P2P-04) and one BOT in no control | IT dependencies → BOTs → Upload your inventory |
| 11b | Automated controls list | ITAC-01 (P2P-02, matched to the one the RCM drafted) and one in no control | IT dependencies → Automated controls → Upload your inventory |
| 12 | Finance data dictionary | Supplier ID defined twice; bank account number with no owner; two fields that come through interfaces | Key fields, then Data |
| 13 | Input datasets | Six datasets for the sign-off count on Data | Input data → Input data inventory |
| 14 | Process narrative | For the flowchart | Flowcharts |
| 15–20 | Desk procedures and the automated control description | For the workflows of P2P-01 to P2P-06 | Control workflows |
| 21 | ReconCloud relationship note | What the relationship owner signs | Service organisations |
| 22 | P2P-06 November 2026 notes | The evidence link and the time it took | Control Execution |

## What the files are built to show

- **P2P-02** is automated and relies on an interface: an automated control in IT dependencies and an interface, no workflow.
- **P2P-04** is manual with a BOT and an interface: a workflow, a BOT and an interface. Its procedure also uses **AIR-05**, which the RCM leaves out: the preparer adds it from the workflow chat ("Anything else").
- **P2P-07** is done by many people (purchase orders): Control Execution suggests leaving it out.
- **GRNI amount** travels Oracle → IFC-04 → data warehouse → RPT-P06 → P2P-05: the lineage on Data.
- The inventories use Thornbury's own IDs and column names, so the upload has to find the mapping. `tests/samples-thornbury.test.ts` checks that it does, through the real import and upload code.

Rebuild: `node samples/thornbury/generate.js` (the files) and `node samples/thornbury/guide.js` (the test guide).
