// Builds "Perfirma test guide – Thornbury Valve Works.html": a new company from a standing start, tested
// against the customers' comments of 4 December 2026 and the platform map. Each comment with whether Perfirma
// does it today, and checks to tick with the Thornbury files, in the order a client would go through them.
// Statuses are from the code as of 6 December 2026; update them here as features land.
// Run: node samples/thornbury/guide.js
const fs = require('fs')
const path = require('path')
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// **bold**, `file`, [[page]] inside text
const md = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<span class="f">$1</span>').replace(/\[\[([^\]]+)\]\]/g, '<span class="u">$1</span>')

const STATUS = { live: 'Live', partly: 'Partly built', notyet: 'Not built yet', discuss: 'To discuss' }

// Who to be: the 2nd line or an administrator, with "See it as" in the sidebar.
const PEOPLE = [
  ['Grace Holt', 'Head of Risk & Controls', 'the 2nd line: yourself, with your own role'],
  ['Nadia Kowalski', 'Accounts Payable Manager', 'control owner of P2P-01, P2P-02, P2P-03; relationship owner of CaptureIQ'],
  ['Owen Pryce', 'Group Financial Controller', 'control owner of P2P-04, P2P-05, P2P-06; relationship owner of ReconCloud'],
  ['Marta Silva', 'AP Analyst', 'prepares P2P-04, the payment run'],
  ['Liam Foster', 'AP Analyst', 'prepares P2P-03, invoice capture'],
  ['Sophie Laurent', 'GL Accountant', 'prepares P2P-05 and P2P-06'],
  ['Victor Hahn', 'Finance Manager – Germany', 'reviews P2P-05 and P2P-06'],
  ['Ian Whitlock', 'Head of IT Applications', 'IT owner of Oracle, StoreTrack, ReconCloud and SupplierHub'],
  ['Megan Carter', 'Automation & AI Lead', 'IT owner of CaptureIQ, the RPA platform and the AI register'],
  ['Erin McAllister', 'Chief Financial Officer', 'the manager who follows her teams']
]

const FILES = [
  ['thornbury', '01 Group structure.xlsx', 'Three entities: the group, TVU (UK) and TFG (Germany).'],
  ['thornbury', '02 FSLI matrix.xlsx', '6 FSLIs and their accounts, procure to pay and the other processes.'],
  ['thornbury', '03 Active Directory.xlsx', '21 people, with their teams and managers.'],
  ['thornbury', '04 RCM extract.xlsx', 'P2P-01 to P2P-07, with systems, reports (IPE) and interfaces.'],
  ['thornbury', '05 Scoping FY2026.xlsx', 'What is in scope at TVU and TFG.'],
  ['thornbury', '06 FSLIs as filed.xlsx', 'The FSLIs as filed, to type in.'],
  ['thornbury', '07 IT application inventory.xlsx', 'IT\'s own list: 8 applications used by P2P controls, 2 not.'],
  ['thornbury', '08 IT interface register.xlsx', '7 interfaces: automated with an interface, manual with an interface, one the RCM misses, one unused.'],
  ['thornbury', '09 IT report inventory.xlsx', 'IT\'s 11 reports under its own names; 10 are the RCM\'s.'],
  ['thornbury', '10 AI register.xlsx', '3 AI uses: one in P2P-03, one used in the payment run the RCM does not name, one in no control.'],
  ['thornbury', '11 Third-party provider register.xlsx', '6 providers: covered, a gap with a qualified opinion, SOC 2 only, two with controls in place, one outside P2P; CUECs.'],
  ['thornbury', '11a BOT register.xlsx', 'The automation team\'s BOTs: one in P2P-04, one in no control.'],
  ['thornbury', '11b Automated controls list.xlsx', 'IT\'s automated controls: P2P-02 three-way match, and one in no control.'],
  ['thornbury', '12 Finance data dictionary.xlsx', 'Key data: one field defined twice, one with no owner, two that come through interfaces.'],
  ['thornbury', '13 Input datasets.xlsx', 'Thornbury\'s own list of six input datasets, to compare with the ones Perfirma drafts from the records.'],
  ['thornbury', '14 Thornbury – procure-to-pay process narrative (for the flowchart).docx', 'For drafting the flowchart.'],
  ['thornbury', '15 P2P-01 supplier master data change review – desk procedure.docx', 'For P2P-01\'s workflow.'],
  ['thornbury', '16 P2P-02 three-way match – automated control description (IT).docx', 'For P2P-02, the automated control.'],
  ['thornbury', '17 P2P-04 payment run – desk procedure (manual control with a BOT, an AI model and an interface).docx', 'For P2P-04\'s workflow.'],
  ['thornbury', '18 P2P-03 invoice capture – AI-assisted procedure.docx', 'For P2P-03\'s workflow with AI.'],
  ['thornbury', '19 P2P-05 GRNI accrual review – desk procedure.docx', 'For P2P-05\'s workflow.'],
  ['thornbury', '20 P2P-06 AP reconciliation – desk procedure.docx', 'For P2P-06\'s workflow.'],
  ['thornbury', '21 ReconCloud – service organisation relationship note.docx', 'What Owen records and signs for ReconCloud.'],
  ['thornbury', '22 P2P-06 November 2026 – evidence location and confirmation notes.docx', 'What Sophie enters when confirming P2P-06.']
]

// Each area: the comments (id, the comment in short, status, what Perfirma does today) and the checks.
// A check: [comment ids, who, what to do, what you should see]. Areas follow the order a client works in.
const AREAS = [
  { key: 'start', name: 'Start the company', where: 'Perfirma → New company · Settings', comments: [],
  checks: [
    [[], 'Grace Holt', 'Create the company "Thornbury Valve Works plc (test)", fiscal year ending in December. In Settings, turn on flowcharts, AI in controls, service organisations and input data.', 'An empty company with you as its administrator, and the centres in the menu. Nothing in any inventory yet.']] },

  { key: 'master', name: 'Upload the master data', where: 'Governance → Master data maintenance · Scope and risk', comments: [
    ['B8', 'Platform map: master data is the RCM, FSLI × business process, FSLI × chart of accounts, company structure (entities, segment, region, BU) and Active Directory with reporting lines, each a manual upload.', 'live', 'All five load under Master data. The FSLI matrix carries both the processes and the accounts. The group structure carries a business unit for each entity, which the control form and the owners page offer. The links to a GRC tool and to the live directory are for a later phase.']],
  checks: [
    [['B8'], 'Grace Holt', 'Under [[Master data → Load or replace a whole list from a file]], load `01 Group structure.xlsx`, `02 FSLI matrix.xlsx` and `03 Active Directory.xlsx`, in that order. Check each file, then load it.', '3 entities, each with its segment, business unit and region; 6 FSLIs with their accounts and processes; 21 people in their teams, with their managers.'],
    [['B8'], 'Grace Holt', 'Load `04 RCM extract.xlsx` the same way.', '7 controls, each with its owner, preparer and reviewer. Drafted from it: 8 IT systems, RPT-P01 to P10, 5 interfaces, an automated control for P2P-02, a risk assessment each for P2P-04, P2P-05 and P2P-06.'],
    [[], 'Grace Holt', 'Load `05 Scoping FY2026.xlsx` (Scope and risk → Scoping summary, FY2026) and type the FSLIs from `06 FSLIs as filed.xlsx`.', 'Trade payables, accrued liabilities and cost of sales in scope at TVU and TFG; operating expenses out of scope at TFG.']] },

  { key: 'docs', name: 'Upload the company documentation', where: 'Each inventory → Upload your inventory · Input data', comments: [
    ['D1', 'A company with its own inventory uploads it; Perfirma suggests the mapping to controls and pre-fills.', 'live', '"Upload your inventory" on IT systems, interfaces, reports, AI in controls and service organisations: columns, the matching record and the controls each row names are suggested. A matched record only has its blanks filled; links to controls are suggestions for their owners. BOTs and automated controls can be uploaded too.'],
    ['I1', 'Upload an existing system inventory with suggested mapping.', 'live', 'The same upload, on IT systems & interfaces.'],
    ['A3', 'Upload an existing AI inventory with suggested mapping.', 'live', 'The same upload, on AI in controls.'],
    ['S3', 'Upload an existing service organisation inventory with suggested mapping.', 'live', 'The same upload, on Service organisations.']],
  checks: [
    [['I1', 'D1'], 'Grace Holt', 'In [[IT systems & interfaces]], Upload your inventory: `07 IT application inventory.xlsx`. Apply.', 'All 8 matched to the systems from the RCM ("Oracle Fusion ERP (production)" to Oracle ERP Cloud, "StoreTrack" to StoreTrack WMS); the HR system and the expenses app left out. Vendor, hosting, owners and ITGC scope filled in.'],
    [['I1', 'D1'], 'Grace Holt', 'In [[IT systems & interfaces → Interfaces]], upload `08 IT interface register.xlsx`. Apply.', 'IFC-01 to IFC-05 matched to the five drafts from the RCM; IFC-06 added (the RCM misses it); IFC-09 left out. Source, target, owners and the data each carries filled in.'],
    [['D1'], 'Grace Holt', 'In [[IT dependencies → Reports]], upload `09 IT report inventory.xlsx`. Apply.', 'Ten matched under IT\'s own names (ORA-RPT-118 to RPT-P01, DWH-FIN-07 to RPT-P06, ORA-RPT-061 to RPT-P09); ORA-RPT-090 left out. Type, program, last change and key fields filled in.'],
    [['A3', 'D1'], 'Grace Holt', 'In [[AI in controls]], upload `10 AI register.xlsx`. Apply.', 'AIR-03 added and suggested for P2P-03, with its platform, version (model 4.2), validation date and key data. AIR-05 and AIR-09 left out: their rows name no control (AIR-05 comes in later, from the P2P-04 workflow).'],
    [['D1'], 'Grace Holt', 'In [[IT dependencies → BOTs]], upload `11a BOT register.xlsx`; then in [[IT dependencies → Automated controls]], upload `11b Automated controls list.xlsx`. Apply each.', 'RB-001 Payment proposal BOT added and suggested for P2P-04, with its platform and owners; RB-004 left out (no control). ITAC-01 matched to the automated control the RCM drafted for P2P-02 (same control): technical name, how it works, inputs, outputs and exceptions filled in. ITAC-07 left out.'],
    [['S3', 'D1'], 'Grace Holt', 'In [[Service organisations]], upload `11 Third-party provider register.xlsx`. Apply. Add the CUECs from its CUECs tab.', 'Five providers added with relationship owners and the controls relying on them; the payroll bureau left out.'],
    [[], 'Grace Holt', 'Keep `12 Finance data dictionary.xlsx` and `13 Input datasets.xlsx` to hand: nothing to key. Perfirma drafts the input data from the records later, on the Data page.', 'No input datasets yet: they come from the records the controls rely on.']] },

  { key: 'owners', name: 'Owners confirm their controls and systems', where: 'My tasks · IT systems & interfaces', comments: [
    ['I2', 'The business signs off first, so IT knows which system is meant.', 'live', 'The business owner confirms a system before IT validates it; IT sees what the business confirmed.'],
    ['B7', 'Platform map: interfaces sit with the IT systems.', 'live', 'Interfaces have their own page under IT systems & interfaces, not in IT dependencies.']],
  checks: [
    [['I2'], 'Nadia Kowalski, then Owen Pryce', 'From [[My tasks]], each confirms the controls they own. When Owen confirms P2P-04, RB-001 Payment proposal BOT is already linked to it, from the BOT upload.', 'Each control Confirmed by owner, with the data from the uploads already filled in.'],
    [['I2'], 'Owen Pryce, then Ian Whitlock', 'Owen confirms Oracle ERP Cloud as business owner; Ian then validates it as IT.', 'Ian sees what Owen confirmed first, and the details from the IT upload already in place.'],
    [['B7'], 'Grace Holt', 'Open [[IT systems & interfaces]], then Interfaces.', 'The interfaces under IT systems, each from and to its systems, with the map. None in IT dependencies.']] },

  { key: 'workflows', name: 'Control workflows', where: 'Documentation Centre → Control workflows', comments: [
    ['W1', 'The workflow validates the IT dependencies, AI and interfaces the control uses, with their key fields.', 'live', 'The chat checks each report, then each AI use, interface and BOT the control relies on: which step, how, key fields, and for AI the version and validation. Approving the workflow confirms each for the owner. It opens with what each record already holds (from the uploads or IT): the report parameters, key fields and extraction, the AI version and validation, the interface key fields, for the preparer to confirm or correct.'],
    ['W2', 'Workflows are for manual controls only.', 'live', 'An automated control gets no steps: its page in IT dependencies asks how the automation works.'],
    ['W3', 'An automated control has its own page in IT dependencies.', 'live', 'Control workflows sends an automated control to its own page, with "How the automation works".'],
    ['W4', 'Automated with an interface: in both inventories.', 'live', 'The RCM drafts the automated control and the interface, both linked to the control.'],
    ['W5', 'Manual with an interface: a workflow, and in the interfaces inventory.', 'live', 'The control gets a workflow; its interface is drafted from the RCM, linked to it.'],
    ['B5', 'Platform map: the preparer adds, from the workflow, something the control relies on that is not listed.', 'live', '"Anything else" in the chat: an AI tool, interface, BOT or service organisation, found by its ID or added as a draft, linked as suggested.'],
    ['B1', 'Platform map: a suggested link shows when the control\'s workflow covers it.', 'live', 'On the record, each control still to confirm says whether its workflow checks it: draft, in review or approved.']],
  checks: [
    [['W2', 'W3', 'W4'], 'Nadia Kowalski', 'Find P2P-02 Automated three-way match in [[Control workflows]] and open its automated control. Compare **How the automation works** with `16 P2P-02 three-way match – automated control description (IT).docx`.', 'P2P-02 listed as automated, linked to its own page in IT dependencies: no steps, no chat. How the automation works is already filled in from `11b Automated controls list.xlsx`. Its interface IFC-01, from the uploads, is in the interfaces inventory too.'],
    [['W1', 'W5', 'B5'], 'Marta Silva', 'Build P2P-04\'s workflow from `17 P2P-04 payment run – desk procedure (manual control with a BOT, an AI model and an interface).docx`. At **Anything else**, add an AI tool with ID AIR-05, name "Duplicate payment detection". Send it to Daniel Price.', 'Five steps with their times; RPT-P05 opens with its program and key fields from the upload, marked to confirm or correct; RB-001 and IFC-03 each asked about, IFC-03 opening with its key fields from the upload. After AIR-05 is added, a question for it appears too.'],
    [['B5', 'B1'], 'Grace Holt', 'Open [[AI in controls]] and find AIR-05.', 'AIR-05 is a draft. P2P-04 is listed under it as Suggested, "checked in its workflow, in review: confirmed when approved". Uploading `10 AI register.xlsx` again now fills in its blanks, matched by its ID.'],
    [['W1', 'B1'], 'Grace Holt', 'Approve P2P-04\'s workflow. Open RB-001, AIR-05 and IFC-03 again.', 'Each shows P2P-04 Confirmed, "by its approved workflow". Owen is not asked again.'],
    [['W1'], 'Sophie Laurent', 'Build P2P-05\'s workflow from `19 P2P-05 GRNI accrual review – desk procedure.docx` and P2P-06\'s from `20 P2P-06 AP reconciliation – desk procedure.docx`. Reviewer: Victor Hahn.', 'Each with its reports and interface (IFC-04, IFC-05), from the uploads. The reviewer cannot be Owen, the control owner.']] },

  { key: 'ai', name: 'AI in controls', where: 'Documentation Centre → AI in controls', comments: [
    ['A1', 'The owner\'s validation of an AI use is covered by the workflow preparation.', 'live', 'Approving a workflow that checked the AI use confirms the control owner\'s part of its review.'],
    ['A2', 'AI in controls is its own sub-centre, not inside IT dependencies.', 'live', 'Its own menu entry, address (/ai-in-controls) and record pages.']],
  checks: [
    [['A2'], 'Grace Holt', 'Open [[Documentation Centre]] → AI in controls.', 'Its own page at /ai-in-controls, with AIR-03 from the upload and AIR-05 from the workflow. IT dependencies has no AI card.'],
    [['A1'], 'Liam Foster, then Grace Holt', 'Liam builds P2P-03\'s workflow from `18 P2P-03 invoice capture – AI-assisted procedure.docx`; Grace approves it.', 'On AIR-03, P2P-03 Confirmed, by its approved workflow. Nadia is not asked again.']] },

  { key: 'svc', name: 'Service organisations', where: 'Documentation Centre → Service organisations', comments: [
    ['S1', 'An inventory: each provider, where used, the service, whether there is a SOC report and, if not, the controls in place. No SOC review.', 'live', 'SOC 1 or SOC 2, how far a SOC 1 covers the year, and the controls in place when there is none. A SOC 2 is not counted as coverage.'],
    ['S2', 'Signed off first by the relationship owner, then reviewed by the 2nd line for scoping.', 'live', 'The relationship owner signs off first (in My tasks); the 2nd line then reviews it for scoping and approves.']],
  checks: [
    [['S1'], 'Grace Holt', 'Open [[Service organisations]] and read the FY2026 coverage.', 'From the upload: ReconCloud covered with a bridge letter; CaptureIQ a gap to the year end, with its qualified opinion; the RPA vendor SOC 2 only, so no SOC 1; Carrow Logistics and the bank with their controls in place. CaptureIQ\'s CUEC-02 shows with no control.'],
    [['S2'], 'Owen Pryce, then Grace Holt', 'As Owen, open ReconCloud from [[My tasks]] and sign off as relationship owner using `21 ReconCloud – service organisation relationship note.docx`. As Grace, review it for scoping.', 'Grace cannot review before Owen has signed. Then "Reviewed for scoping: approve" approves it, with no procedures to write.']] },

  { key: 'data', name: 'Data architecture', where: 'Documentation Centre → Data', comments: [
    ['DA1', 'Input data can also come from interfaces.', 'live', 'The data inventory gathers the key fields from reports, interfaces, automated controls and AI uses, and flags what is undefined, defined differently, without a source or without a control.'],
    ['B6', 'Platform map: data lineage and sign-off.', 'live', 'Each data element shows its path from the system it starts in, through any interface, to the record and the controls; and how many input datasets are signed off.'],
    ['B9', 'Platform map: input data auto-populated from IT dependencies and AI in controls, always linked to at least one IT system.', 'live', 'Data → "Draft the input data from the records": one draft dataset for each report, interface, automated control and AI use a control relies on, coming from that record and so from its IT system, linked to those controls. A dataset whose record names no IT system is flagged.']],
  checks: [
    [['DA1', 'B6'], 'Grace Holt', 'Open [[Data]] (nothing to type: the key fields came with the uploads). Open GRNI amount.', 'Its lineage: Oracle ERP Cloud → IFC-04 → Finance data warehouse → RPT-P06 → P2P-05. Supplier ID, invoice amount and the others listed too, each with the records that use it.'],
    [['DA1'], 'Grace Holt', 'Give "Supplier ID" the Oracle definition on RPT-P01 and the SupplierHub definition on IFC-06, both from `12 Finance data dictionary.xlsx`.', '[[Data]] flags Supplier ID as defined differently in two places.'],
    [['B9'], 'Grace Holt', 'After the workflows, on [[Data]], click **Draft the input data from the records**. Look at the list, then **Add them as drafts**.', 'A list first, nothing saved: one dataset for each RPT-P report, IFC interface, ITAC-01 and AIR-03 / AIR-05 that a control relies on, each with its IT system and how many controls use it; RPT-P06 GRNI comes from the Finance data warehouse. Once added, each control lists its dataset as a suggestion. Running it again adds nothing new.'],
    [['B9'], 'Grace Holt', 'Compare the drafts with `13 Input datasets.xlsx`.', 'Thornbury\'s six should each match a draft, under the record it comes from: DS-01 RPT-P01, DS-02 IFC-01, DS-03 AIR-03, DS-05 RPT-P06, DS-06 ITAC-01, and DS-04 the payment proposal report P2P-04 uses. Note any that does not: that is a gap to report. Rename the drafts to Thornbury\'s names if you like.'],
    [['B6'], 'Grace Holt', 'Approve four of the drafted input datasets.', 'The Data page: "4 of N signed off", with the others still waiting listed.']] },

  { key: 'flow', name: 'Flowcharts', where: 'Documentation Centre → Flowcharts', comments: [
    ['B10', 'Platform map: flowcharts auto-populated from the other sub-centres and the company\'s existing flowcharts and narratives.', 'live', 'Flowcharts → "Draft from the records": a lane for each team that owns a control, a step for each control, and on each step its risk and the systems, reports, interfaces, AI uses and service organisations it relies on. No AI. Or "Draft from a narrative" with AI. Either opens as a draft for each team to sign off its lane.']],
  checks: [
    [['B10'], 'Grace Holt', 'In [[Flowcharts]], click **Draft from the records**, pick Procure to pay and **Draw it**.', 'Nothing saved yet: lanes for the teams that own the controls (Accounts Payable, Procurement and so on), P2P-01 to P2P-07 in RCM order, with P2P-04 showing how many steps its workflow has, and on each control its systems, reports, interfaces (IFC-03 on P2P-04), AI (AIR-03 on P2P-03) and service organisations. A note says to put the steps in the order the process runs.'],
    [['B10'], 'Grace Holt', '**Create the draft flowchart** and open it.', 'A draft flowchart, the RCM controls on it linked; each team signs off its own lane.'],
    [['B10'], 'Grace Holt', 'With AI drafting on in Settings, **Draft from a narrative** with `14 Thornbury – procure-to-pay process narrative (for the flowchart).docx` and compare.', 'The narrative adds the steps between the controls and the decisions; the records give the same controls and what they rely on.']] },

  { key: 'exec', name: 'Control Execution', where: 'Control Execution', comments: [
    ['E1', 'Only manual controls, leaving out those performed by many people; the 2nd line or the owner chooses.', 'live', 'Automated and event-driven controls are off by default, and Perfirma suggests leaving out those performed by many people. The control owner can also choose while the workflow is built: In Control Execution, on the workflow review.'],
    ['E2', 'Reminders, and the date each control is due.', 'live', 'Due working day per control (from the RCM\'s "Due by", else by frequency), and reminders.'],
    ['E3', 'A link to the evidence, not the file.', 'live', '"Link to the evidence".'],
    ['E4', 'At confirmation: did it take longer or less than estimated, and on which tasks.', 'live', '"Did it take as long as estimated?" with the workflow\'s estimate.'],
    ['E5', 'Changes can be reported outside a confirmation.', 'live', '"Report the change" from the control at any time.'],
    ['E6', 'What the reviewer checks, a pre-filled checklist, and "pre-check the evidence" (coming soon).', 'live', 'All three; "Pre-check the evidence" is marked Coming soon.'],
    ['E7', 'Managers see their teams\' progress.', 'live', 'All / Mine / My team, from the directory\'s reporting lines.']],
  checks: [
    [['E1'], 'Grace Holt', 'Open [[Control Execution]] → Which controls are confirmed each period.', 'P2P-02 (automated) and P2P-07 (purchase orders, approved by many people) are off, each with its reason, from the RCM upload.'],
    [['E1'], 'Liam Foster, then Nadia Kowalski', 'As Liam, open the P2P-03 workflow chat and go to its review. Then see it as Nadia, the control owner, open the same review and click **Leave it out**, then **Back to the default**.', 'The review shows an **In Control Execution** card: "Confirmed each period (default)". Liam, the preparer, sees the choice but no buttons ("The control owner, Nadia Kowalski, or the 2nd line chooses this"). Nadia has the buttons: after Leave it out, P2P-03 shows as off in [[Control Execution]] → Which controls are confirmed each period, marked Chosen; Back to the default turns it on again.'],
    [['E1'], 'Marta Silva', 'Open the P2P-07 purchase order approval workflow chat and go to its review.', 'The In Control Execution card says Perfirma suggests leaving it out: performed by many people, item by item (such as journal entries or purchase orders).'],
    [['E2'], 'Grace Holt', 'Check P2P-06 is due on working day 5 (from the RCM\'s Due by) and set reminders to 2 days before. Open November 2026.', 'P2P-06 due on 7 December 2026.'],
    [['E3', 'E4'], 'Sophie Laurent', 'Confirm P2P-06 for November with `22 P2P-06 November 2026 – evidence location and confirmation notes.docx`: the link, longer than estimated, explaining the differences 45 minutes longer.', 'The workflow\'s estimate is shown; the run goes to Victor.'],
    [['E6'], 'Victor Hahn', 'Open the same run as reviewer.', '"What the reviewer checks" from the workflow; "Pre-fill the reviewer checklist" fills it; "Pre-check the evidence" greyed out, Coming soon. Sign off.'],
    [['E5'], 'Owen Pryce', 'From P2P-06, report a change: "From January 2027 TFG\'s payables move to the UK AP team; Chloe Brennan reviews instead of Victor Hahn."', 'The change goes to the 2nd line.'],
    [['E7'], 'Erin McAllister', 'See it as Erin, open [[Control Execution]] → My team.', 'The controls of everyone under her, from the directory\'s reporting lines; P2P-06 confirmed for November.']] },

  { key: 'analytics', name: 'Monitoring and Analytics & Strategy', where: 'Governance → Monitoring centre · Analytics & Strategy', comments: [
    ['AS1', 'Analysis only in Analytics & Strategy; Monitoring shows each centre\'s status.', 'live', 'Monitoring: the readiness ring and one status card per centre. The integrity checks are in Analytics & Strategy → Data integrity.'],
    ['B2', 'Platform map: analytics on the company\'s own data.', 'live', 'Efficiency and Risk use the timed workflows, reviewers, reports, risks and runs on record, and say what is still needed.'],
    ['B11', 'Platform map: each IT dependency and AI use links to at least one control and one IT system.', 'live', 'Data integrity warns about a report no control relies on, an automated control not linked to its control, a BOT or an AI use without a control or an IT system, and an interface that does not name its systems.']],
  checks: [
    [['AS1'], 'Grace Holt', 'Open [[Governance → Monitoring centre]], then click a centre card and Data integrity.', 'A card per centre with its status, counted from the uploaded records, each opening its centre. Data integrity holds the checks, exceptions and reports.'],
    [['B11'], 'Grace Holt', 'In [[Analytics & Strategy]] → Data integrity, run the checks and look under IT landscape and AI in controls.', 'Any report, BOT, AI use, automated control or interface missing a control or an IT system is listed, saying which is missing (AIR-09 and RB-004 were left out of the uploads, so they are not there). Fill in the missing link on one and run again: it clears.'],
    [['B2'], 'Grace Holt', 'Open [[Analytics & Strategy]] → Efficiency, then Risk.', 'Figures from Thornbury\'s own workflows, reviewers, risks and runs; where data is missing, it says what is needed rather than showing an example.']] },

  { key: 'governance', name: 'Working together, logs and the year end', where: 'Any record · Governance → Logs · Settings', comments: [
    ['O1', 'Comments on records, so the people signing off different parts can ask each other.', 'live', 'Each record\'s review panel has "Ask a question"; the answer stays on the record.'],
    ['B4', 'Platform map: a log of every change, and each record\'s history.', 'live', 'Governance → Logs, filtered by inventory, person and date; each record shows its own history.'],
    ['B3', 'Platform map: a year-end archive.', 'live', 'Settings → Year-end archive: from the first day of the year\'s last month, the 2nd line freezes the year once; it downloads as a workbook.']],
  checks: [
    [['O1'], 'Ian Whitlock', 'On RPT-P06 GRNI by supplier and PO, ask Sophie Laurent: "Do you check the warehouse load finished before running it?"', 'The question shows on the record and in Sophie\'s [[My tasks]]; her answer stays on RPT-P06.'],
    [['B4'], 'Grace Holt', 'Open [[Governance → Logs]] and pick the Reports inventory; then open RPT-P06 and scroll to its history.', 'Its history from when the RCM upload created it, then the IT report upload filling it in, and each change since, with who and when; the same on RPT-P06 itself.'],
    [['B3'], 'Grace Holt', 'Open Settings → Year-end archive and archive FY2026.', 'Do this only in the test company: an archive is kept for good. Allowed from 1 December 2026; the archive downloads as a workbook; a second archive of FY2026 is refused.']] }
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
<title>Perfirma test guide – Thornbury Valve Works</title>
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
    <span class="eye">Perfirma · test guide · a new company · 6 December 2026</span>
    <h1>A new company, from a standing start: does Perfirma work the way the platform map and the 4 December comments say it should?</h1>
    <p class="lead">Thornbury Valve Works plc is a new company to set up from nothing, with its procure-to-pay controls. The sections follow the platform map: start the company, upload its master data and its own documentation, then check what the uploads fed into each centre, through to the year end. Each comment from 4 December and each item on the platform map says whether Perfirma does it today, and the checks test it with the Thornbury files. Thornbury and its people are fictional; every email ends in @thornbury.example.</p>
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
      <li>Work through the sections in order, as the platform map does: start the company, upload its master data (01 to 06: the RCM, FSLI matrix, group structure and Active Directory, plus scoping), then its own documentation (the inventories 07 to 11b, and the procedures 14 to 20 as each workflow needs them; the input data is drafted from the records, so 13 is only to compare), then everything else is built from what the uploads put in. No section asks you to retype what a file already holds.</li>
      <li>Sign in as the 2nd line or an administrator. To act as someone else, use <span class="u">See it as</span> in the sidebar: it changes what you see, not what you may do.</li>
      <li>Keep the files in <span class="f">samples/thornbury</span> open beside the app. The inventories (07 to 13) are in Thornbury's own IDs and column names on purpose: that is what the upload with mapping has to cope with.</li>
    </ol>
  </div>

  <section class="box">
    <h2>Who you will be</h2>
    <div class="tbl"><table><thead><tr><th>Person</th><th>Role at Thornbury</th><th>In these checks</th></tr></thead><tbody>
${PEOPLE.map(([n, r, w]) => `      <tr><td><b>${esc(n)}</b></td><td>${esc(r)}</td><td>${esc(w)}</td></tr>`).join('\n')}
    </tbody></table></div>
  </section>

  <section class="box files">
    <h2>The files</h2>
    <p class="small where">In <span class="f">samples/thornbury</span>. Rebuild them with <span class="f">node samples/thornbury/generate.js</span>.</p>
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
const KEY = 'pf-test-thornbury'; const boxes = [...document.querySelectorAll('.checks input')]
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
const out = path.join(__dirname, 'Perfirma test guide – Thornbury Valve Works.html')
fs.writeFileSync(out, html); console.log('wrote', path.basename(out), all.length, 'comments,', nChecks, 'checks')
