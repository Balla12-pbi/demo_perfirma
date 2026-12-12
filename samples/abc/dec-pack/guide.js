// Builds "Perfirma test guide – 4 Dec comments.html": one section per area of the customers' comments of
// 4 December 2026, each comment with whether Perfirma does it today, and checks to tick with the ABC plc
// files. Statuses are from the code as of 6 Dec 2026 (with the inventory upload); update them here as features land.
// Run: node samples/abc/dec-pack/guide.js
const fs = require('fs')
const path = require('path')
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// **bold**, `file`, [[page]] inside text
const md = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<span class="f">$1</span>').replace(/\[\[([^\]]+)\]\]/g, '<span class="u">$1</span>')

const STATUS = { live: 'Live', partly: 'Partly built', notyet: 'Not built yet', discuss: 'To discuss' }

// Who to be: the 2nd line or an administrator, with "See it as" in the sidebar.
const PEOPLE = [
  ['Amelia Ross', 'Head of Internal Controls', 'the 2nd line: yourself, with your own role'],
  ['James Holloway', 'Financial Controller – Consumer', 'control owner of CON-02, CON-05, CON-06; relationship owner of BlackLine'],
  ['Sofia Martins', 'AR Analyst', 'prepares CON-05 and CON-06'],
  ['Ben Cartwright', 'AR Supervisor', 'reviews CON-05 and CON-06'],
  ['Marc de Vries', 'ERP Application Owner (IT)', 'IT owner of SAP, WMS and BlackLine'],
  ['Helen Marsh', 'Group CFO', 'the manager who follows her teams']
]

const FILES = [
  ['upload', '01 Group structure.xlsx … 06 FSLIs as filed.xlsx', 'The company, as before: load them first, in order (see upload/README.md).'],
  ['test-pack', '01 ABC plc – Consumer order-to-cash narrative (for the flowchart).docx', 'For drafting the flowchart.'],
  ['test-pack', '02 CON-06 AR reconciliation – desk procedure (right document).docx', 'For CON-06\'s workflow.'],
  ['dec-pack', '07 Group IT application inventory.xlsx', 'IT\'s own list of 12 applications, 9 used by OTC controls.'],
  ['dec-pack', '08 Group IT interface register.xlsx', '9 interfaces: one manual-with-interface, one automated-with-interface, one mistake, one unused.'],
  ['dec-pack', '09 IT report inventory.xlsx', 'IT\'s 17 reports in its own IDs, 15 of them the RCM\'s.'],
  ['dec-pack', '10 AI register.xlsx', '4 AI uses, 2 in key controls.'],
  ['dec-pack', '11 Third-party provider register.xlsx', '6 providers: covered, a gap, SOC 2 only, two with controls in place instead, one outside OTC; BlackLine\'s CUECs.'],
  ['dec-pack', '12 Finance data dictionary.xlsx', 'Key data definitions, one defined twice, one with no owner.'],
  ['dec-pack', '13 RCM extract – December (interfaces and a journal control).xlsx', 'The RCM with interfaces filled in and CON-07, a journal control done by many people.'],
  ['dec-pack', '14 CON-05 cash application – desk procedure (manual control with a BOT and an interface).docx', 'For CON-05\'s workflow.'],
  ['dec-pack', '15 CON-03 POD billing block – automated control description (IT).docx', 'For CON-03, the automated control.'],
  ['dec-pack', '16 CON-01 weekly price change review – desk procedure.docx', 'For CON-01\'s workflow.'],
  ['dec-pack', '17 CON-04 rebate accrual – AI-assisted procedure.docx', 'For CON-04\'s workflow with AI.'],
  ['dec-pack', '18 BlackLine – service organisation relationship note.docx', 'What James records for BlackLine.'],
  ['dec-pack', '19 CON-06 November 2026 – evidence location and reviewer notes.docx', 'What Sofia and James enter when confirming CON-06.']
]

// Each area: the comments (id, the comment in short, status, what Perfirma does today) and the checks.
// A check: [comment ids, who, what to do, what you should see]. A check on something not built says
// what you will see today instead, so the tester records the gap rather than a failure.
const AREAS = [
  { key: 'overall', name: 'Working together', where: 'Any record with sign-offs: a report, an interface, an AI use', comments: [
    ['O1', 'Comments on records, so the people signing off different parts can ask each other (IT asking the control operator about a report).', 'live', 'Each record\'s review panel has "Ask a question": pick who to ask; the answer stays on the record.']],
  checks: [
    [['O1'], 'Marc de Vries', 'Open RPT-C16 GL account balance in [[IT dependencies → Reports]]. In its review panel, ask Sofia Martins: "Which ledger do you run it for?"', 'The question shows on the record, and Sofia sees it in [[My tasks]].'],
    [['O1'], 'Sofia Martins', 'Open the question from [[My tasks]] and answer "Leading ledger 0L".', 'The answer shows under the question on RPT-C16, for Marc, the next reviewer and the auditors.'],
    [['O1'], 'Amelia Ross', 'Open [[Governance → Communication]].', 'The question is counted, with how long it waited.']] },

  { key: 'workflows', name: 'Control workflows', where: 'Documentation Centre → Control workflows', comments: [
    ['W1', 'The workflow validates the IT dependencies, AI and interfaces the control uses, with their key information (key fields).', 'live', 'The chat checks each report (parameters, key fields, extraction) and, one by one, each AI use, interface and BOT the control relies on: which step uses it, how, its key fields, and for AI the version relied on and how it was validated. Blanks on their records are filled and key fields added. When the workflow is approved, each one it checked (and each report on a step) is confirmed as the owner\'s part, from the workflow; the owner is not asked again. Needs migration 0027. It opens with what each record already holds (from the uploads or IT): the report parameters, key fields and extraction, the AI version and validation, the interface key fields, for the preparer to confirm or correct.'],
    ['W2', 'Workflows are for manual controls only.', 'live', 'An automated control gets no steps: its page asks how the automation works, what goes in and what happens to exceptions.'],
    ['W3', 'An automated control has its own page in IT dependencies.', 'live', 'Control workflows lists CON-03 as "Automated: AC-01 in IT dependencies" and sends you there. How the automation works (how it works, inputs, type, outputs, exceptions) is recorded on AC-01, with its IT owner\'s review. Needs migration 0026.'],
    ['W4', 'Automated with an interface: in both inventories (automated controls, and interfaces).', 'live', 'The RCM upload drafts an automated control for an automated control, and an interface for each name in its Interfaces column, linked to the control.'],
    ['W5', 'Manual with an interface: a workflow, and in the interfaces inventory.', 'live', 'CON-05 gets a workflow; its interface is drafted from the RCM\'s Interfaces column, linked to it.']],
  checks: [
    [['W4', 'W5'], 'Amelia Ross', 'Load `13 RCM extract – December (interfaces and a journal control).xlsx` under [[Master data → Load or replace a whole list from a file → RCM extract]]. Check the file, then load it.', '7 controls. In [[Interfaces]]: three drafts, in Perfirma\'s own IDs (INT-…), linked to CON-03, CON-05 and CON-06. In [[IT dependencies → Automated controls]]: CON-03.'],
    [['W2', 'W3'], 'Laura Bennett', 'Find CON-03 POD billing block in [[Control workflows]] and click **Automated: AC-01 in IT dependencies**. Use `15 CON-03 POD billing block – automated control description (IT).docx` to fill in **How the automation works** on AC-01.', 'AC-01\'s own page, with a How the automation works section: how it works, inputs used, type of automation, what it produces, what happens to exceptions. Opening CON-03\'s workflow directly says it is documented in IT dependencies, with a button to AC-01: no steps and no chat.'],
    [['W1', 'W5'], 'Sofia Martins', 'Build CON-05\'s workflow as a conversation from `14 CON-05 cash application – desk procedure (manual control with a BOT and an interface).docx`.', 'The four steps with their times; RPT-C12, C13 and C14 checked for parameters and key fields; then a question each for BOT-01 and INT-101: the step that uses it, how, its key fields (for the interface), and how you know it ran fully or all the data arrived. The review lists them under The steps.'],
    [['W1'], 'Hannah Patel', 'Build CON-04\'s workflow from `17 CON-04 rebate accrual – AI-assisted procedure.docx`.', 'The steps, the reports, then AI-02 (version relied on, how it was validated, how its output is checked, key fields) and each of the two interfaces. Send it: AI-02\'s version and validation note fill in where they were blank.'],
    [['W1'], 'Amelia Ross', 'Approve CON-05\'s workflow (approval is for the second line, by someone other than its preparer). Then open BOT-01 and INT-101 in [[IT dependencies]].', 'In each one\'s review, 1. Control owner: CON-05 Confirmed, by its approved workflow, with how it is used from the workflow. The reports on its steps too. James is not asked to sign them again.']] },

  { key: 'itdeps', name: 'IT dependencies', where: 'Documentation Centre → IT dependencies', comments: [
    ['D1', 'A company with its own inventory uploads it here; Perfirma suggests the mapping to controls and segments and pre-fills.', 'live', '"Upload your inventory" on each inventory: Perfirma suggests what each column is, which of its records each row is (by ID, name, transaction code and system) and the controls each row names. A matched record only has its blanks filled in; new ones are drafts; links to controls are suggestions for their owners to confirm. BOTs and automated controls can be uploaded too.']],
  checks: [
    [['D1'], 'Marc de Vries', 'In [[IT dependencies → Reports]], click Upload your inventory and choose `09 IT report inventory.xlsx`.', 'Columns suggested (Report ID, Report name, Application as the source system, Transaction / program as the technical name). 15 rows matched: SAP-FI-002 to RPT-C16 by FAGLB03, SAP-FI-021 to RPT-C15 by S_ALR_87012178, BL-REC-01 to RPT-C17 on the same system. SAP-FI-300 and SAP-MM-410 left out: no control uses them. Apply: the blanks fill in; approved reports go back to draft for review, as the panel warns.']] },

  { key: 'ai', name: 'AI in controls', where: 'Documentation Centre → AI in controls', comments: [
    ['A1', 'James\'s validation is covered by the workflow preparation, as for IT dependencies.', 'live', 'Approving a workflow that checked the AI use confirms the control owner\'s part of its review (how it is used), from the workflow. Needs migration 0027.'],
    ['A2', 'AI in controls is its own sub-centre, not inside IT dependencies.', 'live', 'Its own entry in the Documentation Centre menu, its own address (/ai-in-controls) and record pages, and it is no longer listed or counted in IT dependencies. Old links to /it-dependencies/ai-uses still arrive.'],
    ['A3', 'Upload an existing AI inventory with suggested mapping.', 'live', 'The same upload as the other inventories.']],
  checks: [
    [['A2'], 'Amelia Ross', 'Open [[Documentation Centre]] and pick AI in controls.', 'Its own entry in the menu, with AI-01 and AI-02 drafted from the RCM, at an address starting /ai-in-controls. Open AI-01: its record, with the back link to AI in controls. [[IT dependencies]] no longer has an AI in controls card.'],
    [['A1'], 'Amelia Ross', 'Once CON-02\'s workflow, with AI-01 checked in its chat, is approved, open AI-01 Credit note review agent in [[AI in controls]].', 'Control owner: CON-02 Confirmed, by its approved workflow. James is not asked to sign it separately. The business owner\'s review of what operators see is unchanged.'],
    [['A3'], 'Rachel Moore', 'In AI in controls, click Upload your inventory and choose `10 AI register.xlsx`.', 'AIR-01 matched to AI-01 and linked to CON-02, AIR-02 to AI-02 and CON-04; type, autonomy, version and validation date filled in where blank. AIR-07 and AIR-11 left out: no control uses them.']] },

  { key: 'svc', name: 'Service organisations', where: 'Documentation Centre → Service organisations', comments: [
    ['S1', 'An inventory: each provider, where it is used, the service, whether there is a SOC report and, if not, the controls in place. No SOC review here.', 'live', 'Each record has where it is used, the services, the SOC report (SOC 1 or SOC 2), how far a SOC 1 covers the year, and the controls in place when there is no SOC 1. A SOC 2 is not counted as coverage.'],
    ['S2', 'Signed off first by the relationship owner, then reviewed by the 2nd line for scoping.', 'live', 'Each record names its relationship owner, who signs it off first (in My tasks); the 2nd line then reviews it for scoping and approves. No control owner step, and no procedures to write.'],
    ['S3', 'Upload an existing inventory with suggested mapping.', 'live', 'The same upload as the other inventories; where used, the relationship owner and the controls in place come across too.']],
  checks: [
    [['S1', 'S3'], 'James Holloway', 'In Service organisations, click Upload your inventory and choose `11 Third-party provider register.xlsx`. Apply. Then add BlackLine\'s four CUECs from its CUECs tab.', 'BlackLine matched; the RPA vendor, AI platform vendor, bank and carrier added as drafts with their relationship owners and linked to their controls; payroll left out. Only "Comments" is not kept. Coverage of FY2026: BlackLine "Covered with a bridge letter"; RPA vendor "Gap to the year end"; AI platform vendor "SOC 2 Type II" and "No SOC 1 report"; bank and carrier "No SOC 1 report" with their controls in place, so not flagged. CUEC-BL-04 shows with no control.'],
    [['S1'], 'Amelia Ross', 'Open the carrier in the inventory and clear its controls in place.', 'It is flagged "No SOC 1 report, and no controls in place recorded". Put them back.'],
    [['S1'], 'Amelia Ross', 'Look at the AI platform vendor.', 'SOC report "SOC 2 Type II"; coverage "No SOC 1 report": a SOC 2 does not cover controls over financial reporting.'],
    [['S2'], 'James Holloway, then Amelia Ross', 'Name James as BlackLine\'s relationship owner if he is not already. As James, open it from My tasks and, using `18 BlackLine – service organisation relationship note.docx`, sign off as relationship owner. Then, as Amelia, review it for scoping.', 'Its review reads 1. Controls that rely on it, 2. Relationship owner: signs off first, 3. 2nd line: reviewed for scoping. Amelia cannot review it before James has signed; then "Reviewed for scoping: approve" approves it, with no procedures to write. "See it as" does not sign as James: if Amelia signs on his behalf, someone else in the 2nd line reviews it (with a single administrator, the approval is marked SoD waived).']] },

  { key: 'data', name: 'Data architecture', where: 'Documentation Centre → Data', comments: [
    ['DA1', 'Input data can also come from interfaces (data moving from one system to another).', 'live', 'The data inventory gathers the key data fields from reports, interfaces, automated controls and AI uses, and flags what has no definition, conflicting definitions, no source or no control.']],
  checks: [
    [['DA1'], 'Marc de Vries', 'On the bank statement interface drafted from the RCM, add key data fields from `12 Finance data dictionary.xlsx`: statement date, account number, statement transaction amount.', 'They appear in [[Data]], used in the interface and through it in CON-05: input data that comes from an interface.'],
    [['DA1'], 'Amelia Ross', 'Give "Customer number" the SAP definition on RPT-C15 and the contract repository definition on RPT-C10 (both in the dictionary).', '[[Data]] flags Customer number as defined differently in two places.']] },

  { key: 'systems', name: 'IT systems and interfaces', where: 'Documentation Centre → IT systems · Interfaces', comments: [
    ['I1', 'Upload an existing system inventory with suggested mapping.', 'live', 'The same upload as the other inventories.'],
    ['I2', 'The business signs off first, so IT knows which system is meant.', 'live', 'The business owner confirms a system before IT validates it; IT sees what the business confirmed.']],
  checks: [
    [['I2'], 'James Holloway', 'From [[My tasks]], confirm SAP S/4HANA and the Banking portal as business owner.', 'Each shows "What the business owner confirmed" and moves to IT.'],
    [['I2'], 'Marc de Vries', 'Validate SAP S/4HANA as IT.', 'Marc sees James\'s answers first, then confirms the technical details.'],
    [['I1'], 'Marc de Vries', 'In [[IT systems]], click Upload your inventory and choose `07 Group IT application inventory.xlsx`.', 'All 9 OTC systems matched, "PriceFlow (pricing workflow)" to the Pricing workflow tool and "WMS" to the Warehouse management system; Workday, the treasury system and Microsoft 365 left out (switch one to "Add as new" to add it). Hosting, owners and ITGC scope filled in where blank.'],
    [['W4', 'W5', 'I1'], 'Marc de Vries', 'In [[Interfaces]], click Upload your inventory and choose `08 Group IT interface register.xlsx`. Apply.', 'INT-101, INT-102 and INT-105 matched to the three drafts from the RCM (INT-101 by MT940); the four others a control uses added; INT-108 and INT-120 left out. Source and target filled in, the carrier as an outside source. The [[Interfaces library]] map draws bank → SAP, carrier → SAP and SAP → BlackLine. CON-03 shows in both automated controls and interfaces; CON-05 has a workflow and an interface.']] },

  { key: 'exec', name: 'Control Execution', where: 'Control Execution', comments: [
    ['E1', 'Only manual controls, leaving out those performed by many people (journals, POs); the 2nd line or the owner chooses.', 'live', '"Which controls are confirmed each period": automated and event-driven controls are off by default, and Perfirma suggests leaving out ones performed by many people, item by item. The 2nd line can change each. The control owner can also choose while the workflow is built: In Control Execution, on the workflow review.'],
    ['E2', 'Reminders, and the date each control is due worked out.', 'live', 'Due working day per control (from the RCM\'s "Due by", else by frequency), and reminders a set number of days before.'],
    ['E3', 'A link to the evidence, not the file.', 'live', '"Link to the evidence"; files attached before links were used still show.'],
    ['E4', 'At confirmation: did it take longer or less than estimated (showing the estimate), and on which tasks.', 'live', '"Did it take as long as estimated?" with the workflow\'s estimate; if not, tick the tasks and give their times.'],
    ['E5', 'Changes can be reported outside a confirmation.', 'live', '"Report the change" from the control at any time.'],
    ['E6', 'The confirmation lists what the reviewer checks (from the workflow), a button to pre-fill a reviewer checklist, and an empty "pre-check the evidence" button (coming soon).', 'live', '"What the reviewer checks", "Pre-fill the reviewer checklist" and a disabled "Pre-check the evidence – Coming soon".'],
    ['E7', 'Managers see their teams\' progress and confirmations.', 'live', 'A manager has All / Mine / My team in Control Execution, from the directory\'s reporting lines; When controls are due shows a manager\'s team.']],
  checks: [
    [['E1'], 'Amelia Ross', 'Open [[Control Execution]] → Which controls are confirmed each period.', 'CON-03 (automated) and CON-07 (journals, performed by many people) are off, each with the reason. Turn CON-07 on and off again.'],
    [['E2'], 'Amelia Ross', 'Set CON-06\'s due working day to 5, and Reminders to 2 days before the due date. Open the November 2026 period.', 'CON-06 due on 7 December 2026 (working day 5 of December).'],
    [['E3', 'E4'], 'Sofia Martins', 'Open CON-06 for November and confirm it with `19 CON-06 November 2026 – evidence location and reviewer notes.docx`: the SharePoint link, nothing changed, longer than estimated, the investigation step 90 minutes longer.', 'The estimate from the workflow is shown; the link opens; the run goes to the reviewer.'],
    [['E6'], 'Ben Cartwright', 'Open the same run as reviewer.', '"What the reviewer checks" from CON-06\'s workflow; "Pre-fill the reviewer checklist" fills it; "Pre-check the evidence" is greyed out, marked Coming soon. Tick the items and sign off.'],
    [['E5'], 'James Holloway', 'From CON-06, report a change outside any confirmation: "AR moves to the shared service centre in Kraków from 1 March 2027."', 'The change goes to the 2nd line for the documentation to be updated.'],
    [['E7'], 'Helen Marsh', 'See it as Helen, then open [[Control Execution]] and pick My team; then [[When controls are due]].', 'The controls of the people who report to her, through James, with their progress; CON-06 confirmed for November.']] },

  { key: 'analytics', name: 'Analytics & Strategy', where: 'Analytics & Strategy · Governance → Monitoring centre', comments: [
    ['AS1', 'Analysis only in Analytics & Strategy; Monitoring shows each centre\'s overall status, and you go to the centre for detail.', 'live', 'The Monitoring centre shows the programme\'s readiness and one status card per centre (Done, On track, Needs attention, Not started), each linking to the centre. The integrity checks, exceptions and reports are in Analytics & Strategy → Data integrity.']],
  checks: [
    [['AS1'], 'Amelia Ross', 'Open [[Governance → Monitoring centre]].', 'The readiness ring, four headline figures, then a card for each centre grouped under Documentation Centre, Control Execution, Analytics & Strategy and Governance Centre. No charts of exceptions, runs or owners, and no integrity checks tab.'],
    [['AS1'], 'Amelia Ross', 'Click the **Controls confirmed by owner** card, go back, then click **Data integrity**.', 'Each card opens its centre. Data integrity shows the analysis, then **Integrity checks and reports**: run the checks, accept exceptions, download the reports.']] }
,

  { key: 'blueprint', name: 'The platform map', where: 'Across the platform, from the shared platform map', comments: [
    ['B1', 'A suggested link to an IT dependency shows when the control workflow covers it.', 'live', 'On a report, AI use, interface or BOT, each control still to confirm says whether its workflow checks it: in draft, in review (confirmed when approved) or approved.'],
    ['B2', 'Analytics runs on the company data, not only on the example.', 'live', 'Efficiency and Risk in Analytics & Strategy use the timed workflows, reviewers, reports, risks and runs on record, and say what is still needed where the data is thin.'],
    ['B3', 'A year-end archive.', 'live', 'Settings → Year-end archive: from the first day of the last month of the year, the 2nd line freezes the year once; the archive downloads as a workbook and cannot be changed. Needs migration 0029.'],
    ['B4', 'A log of every change, and each record with its history.', 'live', 'Governance → Logs lists every change, filtered by inventory, person and date; each record, control and key report shows its own history. Needs migration 0028.'],
    ['B5', 'A preparer adds, from the workflow, something the control relies on that is not listed.', 'live', 'In the workflow chat, "Anything else": an AI tool, an interface, a BOT or a service organisation, found by its ID or added as a draft, and linked as suggested.'],
    ['B6', 'Data architecture: lineage and sign-off.', 'live', 'The data inventory shows each data element from the system it starts in, through any interface, to the record and the controls; and how many input datasets are signed off.'],
    ['B7', 'Interfaces sit with the IT systems.', 'live', 'IT systems & interfaces: interfaces have their own page under IT systems, no longer in IT dependencies. Old links still arrive.'],
    ['B8', 'Master data: the RCM, FSLI × business process, FSLI × chart of accounts, company structure (entities, segment, region, BU) and Active Directory with reporting lines, each a manual upload.', 'live', 'All five load under Master data. The group structure now carries a business unit for each entity; the control form offers those units and the owners page filters by them. The links to a GRC tool and the live directory are for a later phase.'],
    ['B9', 'Input data auto-populated from IT dependencies and AI in controls, always linked to an IT system.', 'live', 'Data → "Draft the input data from the records": one draft dataset for each report, interface, automated control and AI use a control relies on, from that record and its IT system, linked to those controls. A dataset whose record names no IT system is flagged.'],
    ['B10', 'Flowcharts auto-populated from the other sub-centres and existing narratives.', 'live', 'Flowcharts → "Draft from the records": a lane per team that owns a control, a step per control, with its risk and the systems, reports, interfaces, AI uses and service organisations it relies on. No AI. "Draft from a narrative" still reads a narrative with AI.'],
    ['B11', 'Each IT dependency and AI use links to at least one control and one IT system.', 'live', 'Data integrity warns about a report no control relies on, an automated control not linked to its control, a BOT or an AI use without a control or an IT system, and an interface that does not name its systems.']],
  checks: [
    [['B4'], 'Amelia Ross', 'Open [[Governance → Logs]] and pick the Controls inventory; then open CON-06 and scroll to its history.', 'Each change with who made it and when; the same changes on CON-06 itself.'],
    [['B6'], 'Amelia Ross', 'Open [[Documentation Centre → Data inventory]] and open a data element carried by an interface.', 'Its lineage: the source system, the interface, the target system, the report or record, then the controls.'],
    [['B5', 'B1'], 'Sofia Martins', 'Build the CON-05 workflow; at "Anything else" add a BOT with ID BOT-99, then open BOT-99 from IT dependencies.', 'BOT-99 is a draft; CON-05 is listed under it as suggested, being checked in its draft workflow.'],
    [['B7'], 'Amelia Ross', 'Open [[IT systems & interfaces]], then Interfaces.', 'The interfaces list, with each interface from and to its systems.'],
    [['B8'], 'Amelia Ross', 'Under [[Master data → Load or replace a whole list from a file]], load `upload/01 Group structure.xlsx` again. Then open CON-06 and its Business unit box, and [[Controls → Control owners]].', 'The three entities show as changed, each gaining its business unit (Group functions, UK retail, European brands). The Business unit box offers those three; Control owners has a Business unit filter.'],
    [['B9'], 'Amelia Ross', 'On [[Data]], click **Draft the input data from the records**, look at the list, then **Add them as drafts**. Click it again.', 'First a list, nothing saved: one dataset for each report, interface, automated control and AI use a CON control relies on, each with its IT system. Once added, each control lists its dataset as a suggestion; the second time nothing new is offered.'],
    [['B10'], 'Amelia Ross', 'In [[Flowcharts]], click **Draft from the records**, pick Order to cash and **Draw it**.', 'Lanes for the teams that own the CON controls, the controls in RCM order, and on each its systems, reports, interfaces, AI uses and service organisations. Nothing saved until you create it.'],
    [['B11'], 'Amelia Ross', 'In [[Analytics & Strategy]] → Data integrity, run the checks.', 'Under IT landscape and AI in controls: any report, BOT, AI use, automated control or interface missing a control or an IT system, saying which is missing.'],
    [['B3'], 'Amelia Ross', 'Open Settings and find Year-end archive.', 'The years that can be archived and those already archived, each to download.']] }
]

// ── the page ──
const all = AREAS.flatMap(a => a.comments.map(c => ({ ...a, c })))
const count = s => all.filter(x => x.c[2] === s).length
const nChecks = AREAS.reduce((n, a) => n + a.checks.length, 0)
let k = 0
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Perfirma test guide – the 4 December comments</title>
<style>
/* Perfirma's own colours (globals.css). One reading column: the files, who to be, the comments mapped to
   checks, then each area with its comments and a numbered list of checks to tick. */
:root {
  --brand-ink: #244C48; --brand: #2E5F5A; --brand-2: #3F7F78; --brand-4: #CFE5E1; --brand-50: #EEF4F3;
  --ink: #1F2A2E; --ink-2: #4D5D5B; --ink-3: #7A8A88; --line: #E1E8E7; --bg: #F6F8F8; --card: #FFFFFF;
  --steel-ink: #2C4357; --steel-bg: #EBF0F5; --ochre-ink: #6E561C; --ochre-line: #E4D6AE; --ochre-bg: #F8F3E6;
  --rust-ink: #7D3B26; --rust-bg: #F8EEEA; --good-ink: #05603A; --good-bg: #ECFDF3; --warn-ink: #93370D; --warn-bg: #FFFAEB;
  --slate-ink: #3A4555; --slate-bg: #EEF0F3;
  --font: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; --mono: ui-monospace, 'Cascadia Mono', Consolas, Menlo, monospace;
}
* { box-sizing: border-box }
body { margin: 0; background: var(--bg); color: var(--ink); font: 14.5px/1.6 var(--font); padding-inline: max(16px, env(safe-area-inset-left, 0px)) max(16px, env(safe-area-inset-right, 0px)) }
.wrap { max-width: 960px; margin: 0 auto; padding-block: 32px 64px; display: flex; flex-direction: column; gap: 26px }
h1, h2, h3 { margin: 0; color: var(--brand-ink); text-wrap: balance } h1 { font-size: 30px; font-weight: 600; line-height: 1.2 } h2 { font-size: 20px; font-weight: 600 } h3 { font-size: 14px; font-weight: 600 }
p { margin: 0 } .lead { color: var(--ink-2); max-width: 72ch }
.eye { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--brand-2) }
header { display: flex; flex-direction: column; gap: 10px }
.bar { position: sticky; top: 0; z-index: 5; background: var(--bg); padding-block: 10px; display: flex; align-items: center; gap: 12px; border-bottom: 1px solid var(--line) }
.track { flex: 1; height: 8px; border-radius: 8px; background: var(--line); overflow: hidden } .track i { display: block; height: 100%; width: 0; background: var(--brand); transition: width .3s }
.count { font-weight: 600; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap }
.reset { font: inherit; font-size: 13px; background: var(--card); border: 1px solid var(--line); color: var(--ink-2); border-radius: 8px; padding: 4px 10px; cursor: pointer }
.box { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 18px; display: flex; flex-direction: column; gap: 10px; min-width: 0 }
.tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px }
.tile { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px } .tile b { display: block; font-size: 24px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums } .tile span { font-size: 12.5px; color: var(--ink-2) }
.st { display: inline-block; font-size: 12px; font-weight: 600; border-radius: 999px; padding: 1px 9px; white-space: nowrap }
.st.live { background: var(--good-bg); color: var(--good-ink) } .st.partly { background: var(--ochre-bg); color: var(--ochre-ink) } .st.notyet { background: var(--rust-bg); color: var(--rust-ink) } .st.discuss { background: var(--slate-bg); color: var(--slate-ink) }
.f { display: inline; font-size: 12.5px; font-weight: 500; background: var(--steel-bg); color: var(--steel-ink); border-radius: 6px; padding: 1px 6px; overflow-wrap: anywhere }
.u { display: inline; font-size: 12.5px; font-weight: 500; background: var(--brand-50); color: var(--brand); border-radius: 6px; padding: 1px 6px; white-space: nowrap }
.files ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 7px }
.files li { display: grid; grid-template-columns: 82px minmax(0, 1fr); gap: 0 12px } .files li small { grid-column: 2; color: var(--ink-2) } .dir { font: 12px var(--mono); color: var(--ink-3); padding-top: 2px }
.tbl { overflow-x: auto } table { width: 100%; border-collapse: collapse; font-size: 13.5px; min-width: 640px }
th, td { text-align: left; vertical-align: top; padding: 8px 10px; border-bottom: 1px solid var(--line) } th { font-size: 12px; font-weight: 600; color: var(--ink-2) }
tr:last-child td { border-bottom: 0 } td a { color: var(--brand); font-weight: 600; text-decoration: none } td.id { font: 12.5px var(--mono); color: var(--ink-2); white-space: nowrap }
section.area { display: flex; flex-direction: column; gap: 12px; scroll-margin-top: 60px }
.area-h { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap } .area-h .n { font-size: 15px; font-weight: 700; color: var(--brand-2); min-width: 24px } .area-h .meta { margin-left: auto; font-size: 12.5px; color: var(--ink-2); font-variant-numeric: tabular-nums }
.where { font-size: 13px; color: var(--ink-2) }
.cm { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px }
.cm li { background: var(--card); border: 1px solid var(--line); border-left: 3px solid var(--line); border-radius: 10px; padding: 10px 14px; display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 2px 10px }
.cm li.live { border-left-color: #12B76A } .cm li.partly { border-left-color: #8F7228 } .cm li.notyet { border-left-color: #9A4E34 } .cm li.discuss { border-left-color: #7B8696 }
.cm .id { font: 12.5px var(--mono); color: var(--ink-2); padding-top: 2px } .cm .say { font-weight: 500 } .cm .today { grid-column: 2; font-size: 13.5px; color: var(--ink-2) }
.checks { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px }
.checks li { border-bottom: 1px solid var(--line) } .checks li:last-child { border-bottom: 0 }
.checks label { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 12px; padding: 13px 16px; cursor: pointer }
.checks input { width: 18px; height: 18px; margin-top: 3px; accent-color: var(--brand) }
.who { display: inline-block; font-size: 12px; font-weight: 600; color: var(--brand-ink); background: var(--brand-50); border-radius: 6px; padding: 0 7px; margin-right: 6px }
.do { font-weight: 500 } .see { display: block; color: var(--ink-2); font-size: 13.5px; margin-top: 4px } .see b { color: var(--warn-ink); font-weight: 600 }
.tags { margin-top: 6px; display: flex; gap: 6px } .tag { font: 11.5px var(--mono); color: var(--ink-2); background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 0 6px }
.checks li.on .do { color: var(--ink-3); text-decoration: line-through; text-decoration-color: var(--line) }
.none { font-size: 13.5px; color: var(--ink-2); font-style: italic }
.setup { background: var(--brand-50); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 8px } .setup ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px }
.report { background: var(--card); border: 1px dashed var(--line); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 6px } .report ul { margin: 0; padding-left: 20px }
:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px }
@media (max-width: 640px) { h1 { font-size: 25px } .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)) } .files li { grid-template-columns: 1fr } .files li small { grid-column: 1 } }
@media (prefers-reduced-motion: reduce) { .track i { transition: none } }
@media print { .bar, .reset { display: none } body { background: #fff } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <span class="eye">Perfirma · test guide · 6 December 2026</span>
    <h1>Does Perfirma work the way the 4 December comments say it should?</h1>
    <p class="lead">One section per area of the comments. Each comment says whether Perfirma does it today, and the checks test it with the ABC plc files. Where something is not built yet, the check says what you will see instead: record it as a gap, not a failure. ABC plc and its people are fictional.</p>
  </header>

  <div class="tiles" role="list" aria-label="The comments, by status">
    <div class="tile" role="listitem"><b>${all.length}</b><span>comments</span></div>
    <div class="tile" role="listitem"><b>${count('live')}</b><span><span class="st live">Live</span></span></div>
    <div class="tile" role="listitem"><b>${count('partly')}</b><span><span class="st partly">Partly built</span></span></div>
    <div class="tile" role="listitem"><b>${count('notyet') + count('discuss')}</b><span><span class="st notyet">Not built yet</span> or to discuss</span></div>
  </div>

  <div class="bar"><div class="track" aria-hidden="true"><i id="fill"></i></div><span class="count" id="count" aria-live="polite">0 of ${nChecks} checks</span><button class="reset" id="reset" type="button">Clear ticks</button></div>

  <div class="setup">
    <h2>Before you start</h2>
    <ol>
      <li>Create a new company, "ABC plc (Dec test)", with its fiscal year ending in December. Load <span class="f">upload/01</span> to <span class="f">06</span> in order, as in <span class="f">upload/README.md</span>, then CON-01 to CON-06's owners confirm their controls (or use the ABC plc demo company already filled by the SQL).</li>
      <li>Sign in as the 2nd line or an administrator. To act as someone else, use <span class="u">See it as</span> in the sidebar: it changes what you see, not what you may do.</li>
      <li>Keep the files in <span class="f">samples/abc/dec-pack</span> open beside the app. The inventories are in the company's own IDs and columns on purpose: that is what the upload with mapping has to cope with.</li>
    </ol>
  </div>

  <section class="box">
    <h2>Who you will be</h2>
    <div class="tbl"><table><thead><tr><th>Person</th><th>Role at ABC</th><th>In these checks</th></tr></thead><tbody>
${PEOPLE.map(([n, r, w]) => `      <tr><td><b>${esc(n)}</b></td><td>${esc(r)}</td><td>${esc(w)}</td></tr>`).join('\n')}
    </tbody></table></div>
  </section>

  <section class="box files">
    <h2>The files</h2>
    <p class="small where">In <span class="f">samples/abc</span>. Rebuild the December pack with <span class="f">node samples/abc/dec-pack/generate.js</span>.</p>
    <ul>
${FILES.map(([d, f, w]) => `      <li><span class="dir">${esc(d)}/</span><span class="f">${esc(f)}</span><small>${esc(w)}</small></li>`).join('\n')}
    </ul>
  </section>

  <section class="box">
    <h2>Every comment, and where it is tested</h2>
    <div class="tbl"><table><thead><tr><th>#</th><th>Area</th><th>The comment, in short</th><th>Today</th><th>Checks</th></tr></thead><tbody>
${all.map(x => { const n = x.checks.filter(ch => ch[0].includes(x.c[0])).length
    return `      <tr><td class="id">${x.c[0]}</td><td>${esc(x.name)}</td><td>${md(x.c[1])}</td><td><span class="st ${x.c[2]}">${STATUS[x.c[2]]}</span></td><td>${n ? `<a href="#${x.key}">${n} →</a>` : '—'}</td></tr>` }).join('\n')}
    </tbody></table></div>
  </section>

${AREAS.map((a, i) => `  <section class="area" id="${a.key}">
    <div class="area-h"><span class="n">${i + 1}</span><h2>${esc(a.name)}</h2><span class="meta">${a.checks.length} check${a.checks.length === 1 ? '' : 's'}</span></div>
    <p class="where">Where: ${esc(a.where)}</p>
    <ul class="cm">
${a.comments.map(([id, say, st, today]) => `      <li class="${st}"><span class="id">${id}</span><span class="say">${md(say)} <span class="st ${st}">${STATUS[st]}</span></span><span class="today">Today: ${md(today)}</span></li>`).join('\n')}
    </ul>
${a.checks.length ? `    <ol class="checks">
${a.checks.map(([ids, who, d, see]) => { k++; return `      <li><label><input type="checkbox" data-k="c${k}"><span><span class="who">${esc(who)}</span><span class="do">${md(d)}</span><span class="see">${md(see)}</span><span class="tags">${ids.map(t => `<span class="tag">${t}</span>`).join('')}</span></span></label></li>` }).join('\n')}
    </ol>` : `    <p class="none">No check: ${esc(a.comments[0][3])}</p>`}
  </section>`).join('\n\n')}

  <section class="report">
    <h2>What to send back</h2>
    <ul>
      <li>For each check that did not show what it says: the check's number and comment ID, who you were, and what you saw.</li>
      <li>For each <b>Note</b>: whether the gap matters for the next client demo.</li>
    </ul>
  </section>
</div>
<script>
// Ticks are kept on this device only.
const KEY = 'pf-test-dec4'; const boxes = [...document.querySelectorAll('.checks input')]
// Ticks are kept in this browser only; where storage is blocked the guide still works, without remembering.
const store = { get () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }, set (v) { try { localStorage.setItem(KEY, v) } catch {} } }
const saved = store.get()
const show = () => { const n = boxes.filter(b => b.checked).length; document.getElementById('count').textContent = n + ' of ' + boxes.length + ' checks'; document.getElementById('fill').style.width = (100 * n / boxes.length) + '%'; boxes.forEach(b => b.closest('li').classList.toggle('on', b.checked)) }
boxes.forEach(b => { b.checked = !!saved[b.dataset.k]; b.addEventListener('change', () => { saved[b.dataset.k] = b.checked; store.set(JSON.stringify(saved)); show() }) })
document.getElementById('reset').addEventListener('click', () => { boxes.forEach(b => { b.checked = false; delete saved[b.dataset.k] }); store.set('{}'); show() })
show()
</script>
</body>
</html>
`
const out = path.join(__dirname, 'Perfirma test guide – 4 Dec comments.html')
fs.writeFileSync(out, html); console.log('wrote', path.basename(out), all.length, 'comments,', nChecks, 'checks')
