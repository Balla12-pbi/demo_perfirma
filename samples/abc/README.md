# Perfirma demo: ABC plc, Consumer order to cash (fictional)

Built from the OTC RCM by segment and the order-to-cash process narrative (16 Nov 2026).
Illustrative only: every email ends in `@abc.example`.

## Load it

1. Apply the migrations up to 0020 (consultations), as for any release.
2. In Perfirma, create a company named exactly **ABC plc**. You become its administrator.
3. Open `ABC plc demo.sql`, copy all of it into the Supabase SQL editor and run it.
   It fills that company in one go and refuses if the company already has controls.

## What it holds

| Area | Contents |
| --- | --- |
| People and teams | The 36 people of the OTC org chart (ABC plc OTC_Org_Chart_People.xlsx), with titles and reporting lines as given, in teams by area (Commercial Finance, Revenue Accounting, Credit Control, Accounts Receivable, Industrial Revenue, Lending Finance…), plus Amelia Ross for the second line |
| Entities | ABC plc, Retail UK Ltd, Brands Europe BV |
| Controls | CON-01 to CON-06 from the RCM, with preparers, reviewers, risks, assertions and thresholds |
| IT systems | 9, from SAP S/4HANA to BlackLine (a service organisation with a SOC 1 type 2) |
| Reports (IPE) | RPT-C01 to C17. RPT-C16, the GL balance (FAGLB03), and RPT-C15 have full field detail |
| AI and automation | AI-01 credit note review agent (CON-02), AI-02 rebate recalculation agent (CON-04), BOT-01 cash application (CON-05), AC-01 POD billing block (CON-03) |
| Flowchart | FC-OTC-01, Order to cash – Consumer: five team lanes; four teams have signed, Accounts Receivable has not |
| Workflow | CON-06, the AR reconciliation, as in the workflow guide: 6 steps over 1 h 30, a threshold check with its investigation on the No path, what to do when something is wrong |
| Control runs | CON-02, CON-04 and CON-06 for January to November 2026: two done late, CON-04 October overdue, CON-02 October waiting for review |
| Consultation | CNS-0001 to 0004 from the 1st line: a threshold change on CON-06 (answered, still open), an AI agent version (urgent), a BOT failure (closed with its outcome), AR moving to the shared service centre; and MSG-0001, a change reported to CON-01 |

## Notes on the source files

- The RCM's report names for CON-06 repeat CON-05's ids (RPT-C12 to C14). The demo uses RPT-C15 to C17,
  as the narrative does.
- The CON-06 workflow uses the RCM's people (Sofia Martins prepares, Ben Cartwright reviews, James
  Holloway owns) rather than the names on the illustrative workflow page.
- People, titles and reporting lines are the org chart's. The chart has no teams, so each person is in the team of the area they work in, named as the flowchart's lanes are; a control's team is its owner's.
- IT systems the chart names no owner for (pricing, contracts, BI, banking) are owned by Ravi Sharma, and the AI agent and RPA platforms by Rachel Moore.
- Records are approved, and the flowchart lanes signed, by the company's administrator with the
  single-admin waiver, because the demo has one real user.

Already loaded an earlier version? Run `ABC plc org chart update.sql` instead of reloading: it updates people, teams and managers in place.

Rebuild the SQL with `node samples/abc/generate.js`.
