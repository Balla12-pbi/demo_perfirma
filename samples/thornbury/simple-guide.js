// The simple Thornbury test guide: the platform map's order, one stage at a time, each check as
// "do this, you should see that". Writes "Perfirma simple test guide – Thornbury.html".
// The full guide (guide.js) maps every 4 December comment; this one is for working through quickly.
const fs = require('fs')
const path = require('path')

const STAGES = [
  { t: 'Start the company', map: 'Governance Centre: the company, its people and its settings.', checks: [
    ['Grace Holt', 'Create a new company called "Thornbury Valve Works plc (test)", with its year ending in December. In Settings, turn on Flowcharts, AI in controls, Service organisations and Input data.', 'An empty company, with you as administrator and the centres in the menu.']] },
  { t: 'Upload the master data', map: 'Master data: the RCM, the FSLI matrix, the group structure and Active Directory. Everything else starts from these.', checks: [
    ['Grace Holt', 'Go to Master data → Load or replace a whole list from a file. Load 01 Group structure, 02 FSLI matrix and 03 Active Directory, in that order.', '3 entities, each with a segment, business unit and region. 6 FSLIs with their accounts and processes. 21 people, each with a team and manager.'],
    ['Grace Holt', 'Load 04 RCM extract the same way.', '7 controls, P2P-01 to P2P-07, each with an owner. Perfirma also drafts the IT systems, reports, interfaces and an automated control (for P2P-02) that the RCM names. They have names only for now: the details come with each centre\u2019s upload later.'],
    ['Grace Holt', 'Load 05 Scoping FY2026 under Scope and risk. Type in the FSLIs from 06 FSLIs as filed.', 'Trade payables, accrued liabilities and cost of sales in scope at TVU and TFG.']] },
  { t: 'Owners confirm their controls', map: 'Control inventory: built from the master data and sent to each control owner to confirm.', checks: [
    ['Nadia Kowalski, then Owen Pryce', 'Use See it as in the sidebar to be each person. From My tasks, confirm the controls they own.', 'Each control shows Confirmed by owner, with its owner, team and the systems, reports and interfaces the RCM names.']] },
  { t: 'Build the control workflows', map: 'Control workflows: manual controls only, built from the owner\u2019s documents. They find what each control relies on.', checks: [
    ['Nadia Kowalski', 'In Control workflows, open P2P-02 (automated).', 'No workflow chat. It opens its own page in IT dependencies, where How the automation works is still empty. The upload in stage 5 fills it in.'],
    ['Marta Silva', 'Build the P2P-04 workflow from document 17. At Anything else, add an AI tool with ID AIR-05, named "Duplicate payment detection". Send it to Daniel Price for review.', 'Five steps with times. The chat asks about the report and the interface the RCM names. AIR-05 is added as a draft and gets its own question.'],
    ['Grace Holt', 'Approve the P2P-04 workflow.', 'Its report, interface and AIR-05 now show P2P-04 as Confirmed, by its approved workflow. Owen is not asked again.'],
    ['Liam Foster', 'Build P2P-03 from document 18. Then Sophie Laurent builds P2P-05 from 19 and P2P-06 from 20, with Victor Hahn as reviewer.', 'Each finds its reports and interfaces. The control owner cannot be the reviewer.']] },
  { t: 'IT dependencies', map: 'IT dependencies: reports, automated controls and BOTs, each linked to a control and an IT system. The company\u2019s existing report inventory comes in here.', checks: [
    ['Grace Holt', 'In IT dependencies → Reports, click Upload your inventory and load 09 IT report inventory. Apply.', 'Ten reports matched to the ones from the RCM, under IT\u2019s own names, and filled in: type, program, key fields. The report no control uses is left out.'],
    ['Grace Holt', 'In IT dependencies → BOTs, upload 11a BOT register. Then in Automated controls, upload 11b Automated controls list. Apply each.', 'RB-001 Payment proposal BOT linked to P2P-04. ITAC-01 matched to P2P-02\u2019s automated control. The BOT and the automated control in no control are left out.'],
    ['Grace Holt', 'Open P2P-02\u2019s automated control again.', 'How the automation works is now filled in from 11b. Compare it with document 16.'],
    ['Grace Holt', 'Open RB-001 and look at its sign-offs.', 'Three parts in order: the control owner, IT, then compliance. IT\u2019s part opens once the owner\u2019s is done.']] },
  { t: 'AI in controls', map: 'AI in controls: its own sub-centre. The company\u2019s AI register comes in here.', checks: [
    ['Grace Holt', 'In AI in controls, upload 10 AI register. Apply.', 'AIR-03 added for P2P-03 with its version and validation. AIR-05, added from the P2P-04 workflow, is matched by its ID and filled in. AIR-09, in no control, is left out.'],
    ['Grace Holt', 'Open AIR-05.', 'P2P-04 is Confirmed, by its approved workflow, and the details from the register are filled in.']] },
  { t: 'Service organisations', map: 'Service organisation: an inventory of providers. The company\u2019s provider register comes in here.', checks: [
    ['Grace Holt', 'In Service organisations, upload 11 Third-party provider register. Apply, and add the CUECs from its CUECs tab.', 'Five providers with their relationship owners and the controls relying on them. The payroll bureau is left out.'],
    ['Grace Holt', 'Read the FY2026 coverage.', 'ReconCloud covered with a bridge letter. CaptureIQ has a gap and a qualified opinion. The RPA vendor has a SOC 2 only.'],
    ['Owen Pryce, then Grace Holt', 'Owen signs off ReconCloud as relationship owner, using document 21. Then Grace reviews it for scoping.', 'Grace cannot review before Owen signs. Then she approves it.']] },
  { t: 'IT systems and interfaces', map: 'IT systems & interfaces: built from the IT dependencies and AI. The company\u2019s existing IT system inventory comes in here.', checks: [
    ['Grace Holt', 'In IT systems & interfaces, upload 07 IT application inventory. Then in Interfaces, upload 08 IT interface register. Apply each.', 'The 8 systems matched to the ones already there and filled in; the 2 no control uses are left out. IFC-01 to IFC-05 matched and filled in; IFC-06, which the RCM misses, added.'],
    ['Owen Pryce, then Ian Whitlock', 'Owen confirms Oracle ERP Cloud as business owner. Then Ian validates it as IT.', 'Ian sees what Owen confirmed first, and the IT details from the upload.'],
    ['Grace Holt', 'Open Interfaces.', 'The interfaces sit with the IT systems, each from and to its systems.']] },
  { t: 'Data', map: 'Data architecture: the input data the controls use, always linked to an IT system.', checks: [
    ['Grace Holt', 'Open Data and click GRNI amount.', 'Its path: Oracle ERP Cloud → IFC-04 → Finance data warehouse → RPT-P06 → P2P-05.'],
    ['Grace Holt', 'On Data, click Draft the input data from the records. Read the list, then click Add them as drafts.', 'A list first, nothing saved. Then one draft dataset for each report, interface, automated control and AI use a control relies on, each with its IT system.'],
    ['Grace Holt', 'Compare the drafts with 13 Input datasets, Thornbury\u2019s own list. Approve four of them.', 'Each of Thornbury\u2019s six matches a draft (note any that does not). Data shows 4 signed off.']] },
  { t: 'Flowcharts', map: 'Flowcharts: drawn from the other sub-centres and the company\u2019s narratives.', checks: [
    ['Grace Holt', 'In Flowcharts, click Draft from the records. Pick Procure to pay and click Draw it.', 'A lane for each team that owns a control, P2P-01 to P2P-07, and on each control its systems, reports, interfaces, AI and providers. Nothing saved yet.'],
    ['Grace Holt', 'Click Create the draft flowchart and open it.', 'A draft flowchart, ready for each team to sign off its own lane.'],
    ['Grace Holt', 'Optional, with AI drafting on in Settings: click Draft from a narrative and use document 14.', 'The narrative adds the steps between the controls and the decisions.']] },
  { t: 'Control Execution', map: 'Control Execution: each control confirmed every period, with a link to its evidence.', checks: [
    ['Grace Holt', 'Open Control Execution, then Which controls are confirmed each period.', 'P2P-02 (automated) and P2P-07 (done by many people) are off, each with its reason.'],
    ['Sophie Laurent', 'Confirm P2P-06 for November 2026, using document 22: paste the evidence link and say it took 45 minutes longer.', 'The workflow\u2019s time estimate shows. The confirmation goes to Victor Hahn.'],
    ['Victor Hahn', 'Open the same confirmation as reviewer and sign it off.', 'A checklist of what to check, filled in from the workflow.'],
    ['Owen Pryce', 'From P2P-06, report a change: "From January 2027, Chloe Brennan reviews instead of Victor Hahn."', 'The change goes to the 2nd line.'],
    ['Erin McAllister', 'Open Control Execution → My team.', 'The controls of everyone who reports to her, including P2P-06 confirmed for November.']] },
  { t: 'Analytics and governance', map: 'Analytics & Strategy, logs and the year-end archive.', checks: [
    ['Grace Holt', 'In Analytics & Strategy → Data integrity, run the checks.', 'Any report, BOT, AI use or interface missing a control or an IT system is listed, saying what is missing.'],
    ['Grace Holt', 'Open Analytics & Strategy → Efficiency, then Risk.', 'Figures from Thornbury\u2019s own workflows, reviewers and confirmations.'],
    ['Grace Holt', 'Open Governance → Logs, pick Reports, then open RPT-P06 and scroll to its history.', 'Every change since the RCM upload created it, including the report upload filling it in, with who and when.'],
    ['Grace Holt', 'In the test company only: Settings → Year-end archive, archive FY2026.', 'The archive downloads as a workbook. A second archive of FY2026 is refused. An archive is kept for good.']] }
]

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const total = STAGES.reduce((n, s) => n + s.checks.length, 0)
let k = 0

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Perfirma simple test guide – Thornbury</title>
<style>
/* VOICE: a calm checklist, plain words, one thing at a time.
   IDEA: the platform map as a route; each stage is a stop on it.
   PICTURE: the route strip at the top, filling as checks are ticked.
   COLOUR and TYPE: Perfirma's own teal on white, its night tones in the dark theme; Segoe UI, as in the app.
   LAYOUT: one reading column; stage cards, each with numbered checks: who, do this, you should see. */
:root { color-scheme: light dark;
  --bg: light-dark(#F6F8F8, #121A19); --card: light-dark(#FFFFFF, #1A2423); --ink: light-dark(#1F2A2E, #E4ECEB); --ink-2: light-dark(#4D5D5B, #A9B8B6);
  --line: light-dark(#E1E8E7, #2A3836); --brand: light-dark(#2E5F5A, #7CC1B8); --brand-ink: light-dark(#244C48, #A6D8D1); --brand-50: light-dark(#EEF4F3, #1F2F2D);
  --done: light-dark(#05603A, #6FD3A2); --done-bg: light-dark(#ECFDF3, #15291F) }
:root[data-theme=light] { color-scheme: light } :root[data-theme=dark] { color-scheme: dark }
* { box-sizing: border-box; min-width: 0 }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; overflow-x: clip }
.wrap { max-width: 860px; margin: 0 auto; padding: clamp(24px, 4vw, 48px) max(5vw, 16px) 64px; display: flex; flex-direction: column; gap: 22px }
h1 { margin: 0; font-size: clamp(28px, 4.4vw, 40px); line-height: 1.1; font-weight: 600; color: var(--brand-ink); text-wrap: balance }
h2 { margin: 0; font-size: 21px; line-height: 1.25; font-weight: 600; color: var(--brand-ink) }
p { margin: 0 }
.lead { color: var(--ink-2); max-width: 66ch }
.route { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none }
.stop { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; min-height: 44px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); text-decoration: none; color: var(--ink); font-size: 14px; line-height: 1.3 }
.route li { display: flex }
.stop { flex: 1; justify-content: space-between }
.stop:hover { border-color: var(--brand) }
.stop .top { display: flex; align-items: center; gap: 8px }
.stop .n { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: var(--brand-50); color: var(--brand-ink); font-size: 12px; font-weight: 600 }
.stop.full .n { background: var(--done); color: var(--card) }
.stop .l { overflow-wrap: anywhere }
.stop .bar { height: 4px; border-radius: 99px; background: var(--line); overflow: hidden }
.stop .bar i { display: block; height: 100%; width: 0; background: var(--brand); transition: width .3s }
.stop.full .bar i { background: var(--done) }
.count { position: sticky; top: 0; z-index: 2; background: var(--bg); padding-block: 10px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 15px }
.count b { color: var(--brand-ink) }
button { font: inherit; font-size: 14px; min-height: 44px; padding: 0 16px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer }
button:focus-visible, input:focus-visible, a:focus-visible { outline: 3px solid var(--brand); outline-offset: 2px }
.before { background: var(--brand-50); border-radius: 14px; padding: 18px 20px }
.before ol { margin: 8px 0 0; padding-left: 20px; display: grid; gap: 6px }
.stage { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 12px; scroll-margin-top: 76px }
.stage header { display: flex; gap: 14px; align-items: flex-start }
.num { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--brand); color: var(--card); font-weight: 600 }
.stage.full .num { background: var(--done) }
.map { color: var(--ink-2); font-size: 15px; margin-top: 2px }
ol.checks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px }
.check { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 12px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; cursor: pointer }
.check:has(input:checked) { background: var(--done-bg); border-color: transparent }
.check input { width: 24px; height: 24px; margin: 2px 0 0; accent-color: var(--done); cursor: pointer }
.who { font-size: 13px; font-weight: 600; color: var(--brand); margin-bottom: 4px }
.do { font-weight: 500 }
.see { color: var(--ink-2); margin-top: 6px }
.see b { color: var(--ink); font-weight: 600 }
.foot { color: var(--ink-2); font-size: 14px }
@media (max-width: 600px) { .stage { padding: 16px } .check { padding: 12px } .route { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px } .stop { padding: 8px 10px; font-size: 13px } }
@media (prefers-reduced-motion: reduce) { .stop .bar i { transition: none } }
</style>
</head>
<body>
<div class="wrap">
  <header style="display:flex;flex-direction:column;gap:10px">
    <h1>Test Perfirma with Thornbury, step by step</h1>
    <p class="lead">Twelve stages in the order of the platform map: start the company and load its master data, then each centre in turn. The company\u2019s own inventories come in at their own centre, as the map and the 4 December comments say. Each step says who to be, what to do and what you should see. Tick it when it works. Thornbury Valve Works is fictional.</p>
  </header>

  <div class="count"><span><b id="done">0</b> of ${total} checks done</span><button type="button" id="reset">Clear all ticks</button></div>

  <nav aria-label="Stages"><ol class="route">
    ${STAGES.map((s, i) => `<li><a class="stop" href="#s${i + 1}" data-s="${i}"><span class="top"><span class="n">${i + 1}</span><span class="l">${esc(s.t)}</span></span><span class="bar"><i></i></span></a></li>`).join('\n    ')}
  </ol></nav>

  <section class="before" aria-labelledby="b-h">
    <h2 id="b-h">Before you start</h2>
    <ol>
      <li>Unzip the Thornbury sample pack and keep the files open beside Perfirma. They are numbered 01 to 22, and each is used at the stage that needs it.</li>
      <li>Sign in as an administrator. You are Grace Holt, the 2nd line, unless a step names someone else.</li>
      <li>To be someone else, pick them in <b>See it as</b> in the sidebar. Pick yourself again to go back.</li>
      <li>Go in order: each stage uses what the one before it built.</li>
      <li>If something does not match <b>You should see</b>, note the stage and step number and what you saw.</li>
    </ol>
  </section>

  ${STAGES.map((s, i) => `<section class="stage" id="s${i + 1}" data-s="${i}" aria-labelledby="h${i + 1}">
    <header><span class="num" aria-hidden="true">${i + 1}</span><div><h2 id="h${i + 1}">${esc(s.t)}</h2><p class="map">On the map: ${esc(s.map)}</p></div></header>
    <ol class="checks">
      ${s.checks.map(([who, act, see], j) => `<li><label class="check"><input type="checkbox" data-k="${k++}" aria-label="Stage ${i + 1}, step ${j + 1} done"><span><div class="who">${i + 1}.${j + 1} · ${esc(who)}</div><div class="do">${esc(act)}</div><div class="see"><b>You should see:</b> ${esc(see)}</div></span></label></li>`).join('\n      ')}
    </ol>
  </section>`).join('\n\n  ')}

  <p class="foot">The full guide, with every 4 December comment, has more checks. This simple version covers the same route. Your ticks are kept in this browser only.</p>
</div>
<script>
{
  const KEY = 'pf-test-thornbury-simple'
  const store = { get () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }, set (v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch {} } }
  const saved = store.get()
  const boxes = [...document.querySelectorAll('input[data-k]')]
  const show = () => {
    document.getElementById('done').textContent = boxes.filter(b => b.checked).length
    document.querySelectorAll('.stage').forEach(st => {
      const bs = [...st.querySelectorAll('input[data-k]')]; const n = bs.filter(b => b.checked).length
      const full = n === bs.length; st.classList.toggle('full', full)
      const stop = document.querySelector('.stop[data-s="' + st.dataset.s + '"]')
      stop.classList.toggle('full', full); stop.querySelector('i').style.width = (n / bs.length * 100) + '%'
      stop.title = stop.querySelector('.l').textContent + ': ' + n + ' of ' + bs.length + ' done'
    })
  }
  boxes.forEach(b => { b.checked = !!saved[b.dataset.k]; b.addEventListener('change', () => { saved[b.dataset.k] = b.checked; store.set(saved); show() }) })
  document.getElementById('reset').addEventListener('click', () => { boxes.forEach(b => { b.checked = false; delete saved[b.dataset.k] }); store.set(saved); show() })
  show()
}
</script>
</body>
</html>
`
const out = path.join(__dirname, 'Perfirma simple test guide – Thornbury.html')
fs.writeFileSync(out, html)
console.log('wrote', path.basename(out), STAGES.length, 'stages,', total, 'checks')
