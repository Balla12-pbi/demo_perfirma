# Perfirma sample data: Senegal Corp

These files are an illustrative group, in the formats Perfirma's uploads read. They contain no financial data, only structure, mappings, people and controls.

## Load them in this order

| # | File | Where in Perfirma | What it holds |
| --- | --- | --- | --- |
| 1 | `01 Group structure.xlsx` | Master data → Group structure | 6 entities in Senegal, Côte d’Ivoire and Mali, in 4 segments (Group, Consumer, Industrial, Financial services), with region and parent |
| 2 | `02 FSLI matrix.xlsx` | Master data → FSLI matrix | 31 FSLIs × 113 accounts × 14 business processes, marked P (primary), S (secondary) or Pv (pervasive) |
| 3 | `03 Active Directory.xlsx` | Master data → Active Directory | 36 people, with employee ID, email, title, department, manager and status |
| 4 | `04 RCM extract.xlsx` | Master data → RCM extract | 23 controls across every process, each with owner, frequency, type, key, threshold, entities and FSLIs |
| 5 | `05 Scoping FY2026.xlsx` | Scope and risk → Scoping summary → Load the scope from a file (FY2026) | 42 FSLI × entity cells in scope, plus one account |
| 6 | `06 FSLIs as filed in the 20-F.xlsx` | Master data → FSLIs as filed (type them in) | the FSLIs as presented in the 20-F |

Check each file first ("Check the file"), then load it. Then run the integrity checks under **Governance**.

## Planted issues for the checks to find

| What | Check that finds it |
| --- | --- |
| Mamadou Cisse is a leaver but owns OTC-03 | Control owned by someone who has left |
| TAX-01's owner (an external tax adviser) is not in the directory | Owner named in the RCM not found in the directory |
| OTC-03, P2P-03, INV-01, FA-01, PAY-01 and FCR-01 use thresholds | A risk assessment is created for each, and stays flagged until approved with a document |
| OTC-04 and P2P-02 are automated, with no IT system yet | Automated control with no system |
| Equity is in scope at the four subsidiaries, but its only control (SBC-01) covers the group company alone: 4 cells in scope with no control | Coverage gaps report; In scope with no control covering it |
| "Short-term investments" is in the matrix but not filed; "Assets held for sale" is filed but not in the matrix | FSLIs against the filing |

Then try a flowchart: under **Flowcharts**, "Create the worked example" builds Order-to-Cash with three teams. Its controls OTC-01 and OTC-02 are in this RCM.

Rebuild the files with `node samples/generate.js` (from `samples/source/`).

## The core centres

`04 RCM extract.xlsx` also has a Source systems column, a Key reports used column and a Reports (IPE) tab. Loading it creates drafts in the IT landscape, each linked to its control, plus one automated control for each control marked Automated. Each control owner then confirms under **RCM → RCM inventory → the control**.
