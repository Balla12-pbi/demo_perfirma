// GuideMate · The basics: what a control owner needs to know about SOX, in plain words. Shared by the
// Basics page, the Home tab (with reading times) and Ask a question, which answers from them.
export type Block = string | { h: string } | { list: string[] } | { table: [string, string, string][] }
export type Topic = { id: string, title: string, short: string, cat: 'SOX' | 'Controls' | 'Audit', icon: string, related: string[], body: Block[] }
export const CATEGORIES = ['SOX', 'Controls', 'Audit'] as const
export const TOPICS: Topic[] = [
  { id: 'sox', title: 'SOX compliance', short: 'Why the company documents and tests its controls over financial reporting.', cat: 'SOX', icon: 'shield', related: ['lines','controls','deficiencies'], body: [
    { h: 'What SOX is' },
    'The Sarbanes-Oxley Act (SOX) applies to companies listed in the United States. It asks management to take responsibility for the accuracy of the financial statements, and to prove it has controls that make them reliable.',
    { h: 'What it asks of the company' },
    { list: ['Section 302: each quarter, the CEO and CFO certify that the accounts are fairly stated and that they are responsible for the controls behind them.',
      'Section 404(a): each year, management assesses whether its internal control over financial reporting (ICFR) works, and says so in the annual report.',
      'Section 404(b): for larger filers, the external auditor gives its own opinion on those controls.'] },
    { h: 'Your part in it' },
    'In practice: each risk that could misstate the accounts has a key control; each control owner performs it and keeps evidence; the second line and the auditors test it. Your controls are part of that chain.'] },
  { id: 'controls', title: 'Types of control', short: 'The kinds of control and what each relies on.', cat: 'Controls', icon: 'layers', related: ['design','itgc','ipe'], body: [
    { h: 'The kinds of control' },
    { list: ['A key control is one the company relies on to address a risk of material misstatement. Key controls are the ones tested.',
      'Preventive controls stop an error happening (an approval, a system block). Detective controls find it afterwards (a reconciliation, a review).',
      'A manual control is done by a person. An IT-dependent manual control is done by a person using system data, such as a report, so the data must be right too.',
      'An automated control is done by a system (a three-way match, a billing block). It works the same way every time, as long as nobody changes it: that is what IT general controls protect.'] }] },
  { id: 'ipe', title: 'What is a report / IPE?', short: 'Information produced by the entity, and why you check it is complete and accurate.', cat: 'Controls', icon: 'db', related: ['evidence','itgc','controls'], body: [
    { h: 'What counts as IPE' },
    'IPE (information produced by the entity) is any report, extract, query or spreadsheet the company produces and a control relies on: an aged debtors listing, a GL balance, a list of journals, a credit note register.',
    { h: 'Before you rely on a report' },
    'A control is only as good as the data it looks at. If the report leaves out items, or the wrong parameters are used, the control can pass while the risk is not addressed. So before relying on a report:',
    { list: ['Check the parameters: entity, period, date, account, filters. Keep a screenshot.', 'Check it is complete: the total or row count agrees to the system or another source.',
      'Check it is accurate: a few items agree back to the system.', 'Use the report in the inventory: a standard or baselined report is relied on with less checking than a new query or a spreadsheet.'] },
    { h: 'Where to check' },
    'GuideMate tells you whether a report is in the inventory, and what to keep when you use it.'] },
  { id: 'evidence', title: 'Control evidence', short: 'What good evidence looks like, so a reviewer or auditor can re-perform the control.', cat: 'Controls', icon: 'folder', related: ['ipe','design','phases'], body: [
    { h: 'What evidence is for' },
    'Evidence shows that the control was done, by the right person, on time, and that it worked. Someone who was not there should be able to follow it and reach the same answer.',
    { h: 'What to keep' },
    { list: ['Who did it, and who reviewed it, with dates (sign-offs in the system count).', 'What was looked at: the reports, with their parameters and totals.',
      'What was found: every exception, how it was investigated and resolved, and any threshold applied.', 'What the reviewer checked, not only that they signed.', 'Kept where the workflow says, for the retention period.'] },
    { h: 'What is not enough' },
    'Not enough: a signature with no detail, a screenshot with no date or parameters, “reviewed, no issues” with nothing to show what was reviewed.'] },
  { id: 'audits', title: 'Types of audit', short: 'Group, statutory, regulatory and SOC reports: who does them and why.', cat: 'Audit', icon: 'stack', related: ['phases','lines','deficiencies'], body: [
    { h: 'Who audits what' },
    { table: [['Group audit', 'The external auditor of the consolidated accounts', 'Gives the opinion on the group accounts and, under SOX 404(b), on ICFR. It instructs component auditors at the subsidiaries that matter.'],
      ['Statutory audit', 'Local auditors of each legal entity', 'Audits each company’s own accounts as local law requires. Often relies on the same controls as the group audit.'],
      ['Regulatory audit', 'Regulators, or auditors on their behalf', 'Checks compliance with sector rules (banking, insurance, data, tax). Can ask for the same evidence.'],
      ['SOC report', 'The service organisation’s auditor', 'A SOC 1 report covers a supplier’s controls that matter for our accounts (BlackLine, payroll provider). Type 1: design at a date. Type 2: operating over a period. It lists the controls we must run ourselves (CUECs).']] }] },
  { id: 'phases', title: 'Audit phases', short: 'Planning, interim (controls and substantive testing), and the final audit.', cat: 'Audit', icon: 'calendar', related: ['audits','evidence','design'], body: [
    { h: 'The three phases' },
    { list: ['Planning: the auditor understands the business, sets materiality, decides which accounts and entities are in scope and does walkthroughs: following one transaction through the process and its controls.',
      'Interim: testing controls. For each key control, the design (would it address the risk?) and the operating effectiveness (did it work all year?) by sampling occurrences and re-performing them. Some substantive testing of transactions can start.',
      'Final (year-end): roll-forward of controls to the year end, substantive testing of balances (confirmations, reconciliations, estimates), and the opinions.'] },
    { h: 'What it means for you' },
    'When the auditor asks you for evidence, it is usually for a sample: a few months, weeks or days of your control. That is why every occurrence needs its evidence.'] },
  { id: 'deficiencies', title: 'CD, SD and MW explained', short: 'What each means and how they differ.', cat: 'Audit', icon: 'scale', related: ['design','sox','phases'], body: [
    { h: 'The three levels' },
    { table: [['Control deficiency (CD)', 'A control is missing, badly designed, or did not work as designed, so a misstatement might not be prevented or found in time.', 'Reported to management and fixed. Most findings are CDs.'],
      ['Significant deficiency (SD)', 'A deficiency, or several together, less severe than a material weakness but important enough to deserve the attention of those overseeing financial reporting.', 'Reported to the audit committee.'],
      ['Material weakness (MW)', 'A deficiency, or several together, such that there is a reasonable possibility that a material misstatement will not be prevented or found in time.', 'Disclosed publicly in the annual report; the ICFR opinion is adverse.']] },
    { h: 'How severity is judged' },
    'Severity depends on how likely a misstatement is and how big it could be, not on whether one happened. A compensating control can reduce it. Several small deficiencies in the same area can add up to a significant one, which is why a late or undocumented control matters even when nothing went wrong.'] },
  { id: 'itgc', title: 'IT general controls (ITGCs)', short: 'Why the systems, reports and AI you rely on need their own controls.', cat: 'Controls', icon: 'server', related: ['ipe','ai','controls'], body: [
    { h: 'What ITGCs are' },
    'ITGCs are the controls over the systems themselves. They are what lets you rely on a report or an automated control without re-checking it every time.',
    { h: 'The three areas' },
    { list: ['Access: only the right people can use or change the system and its data.', 'Change management: changes to programs, configuration, reports and AI prompts are tested and approved.',
      'Operations: jobs, interfaces and backups run as they should, and failures are dealt with.'] },
    { h: 'When one fails' },
    'If an ITGC fails, the reports and automated controls on that system cannot be relied on as they were, and controls using them may need more work.'] },
  { id: 'ai', title: 'Using AI in a control', short: 'What to check and keep when an AI agent helps with a control.', cat: 'Controls', icon: 'spark', related: ['itgc','evidence','ipe'], body: [
    { h: 'What to check and keep' },
    { list: ['Use only an AI agent recorded in the inventory, at the version it was validated at.', 'The agent suggests; you decide. You are responsible for what you accept.',
      'Keep the run log ID and version, check nothing is missing, review every flagged item and a sample of the rest, and note why you changed anything.', 'Never paste company data into AI tools that are not approved.'] },
    { h: 'Where to check' },
    'GuideMate tells you whether an AI tool is in the inventory and what its operator view says.'] },
  { id: 'design', title: 'Control design vs operation', short: 'Is the control right, and was it done as designed?', cat: 'Controls', icon: 'pen', related: ['evidence', 'deficiencies', 'phases'], body: [
    { h: 'Two questions about every control' },
    'Auditors and the second line ask two separate questions. Design: if the control is done as described, would it prevent or find the error the risk is about? Operation: was it actually done that way, every time, by the right person, all year?',
    { h: 'Design' },
    { list: ['It addresses the risk: the right population, the right check, at the right precision (a threshold that would catch a material error).', 'It is done often enough, and early enough, to stop or find the error in time.', 'The person doing it has the authority and knowledge, and someone else reviews it.', 'The reports it relies on are complete and accurate (IPE).'] },
    { h: 'Operation' },
    { list: ['It was done every time it should have been, on time.', 'The evidence shows what was checked, what was found and how exceptions were resolved.', 'The reviewer was not the preparer, and their review shows what they looked at.'] },
    { h: 'Why the difference matters' },
    'A well-designed control that is skipped one month fails on operation; a control done perfectly every month but checking the wrong thing fails on design. Either is a deficiency. That is why the workflow says both why the control exists and exactly how it is done.'] },
  { id: 'lines', title: 'Three lines and who does what', short: 'Control owners, the second line and internal audit.', cat: 'SOX', icon: 'users', related: ['sox', 'audits', 'deficiencies'], body: [
    { h: 'The three lines' },
    { table: [['First line', 'Control owners, preparers and reviewers in the business', 'Run the controls every period, keep the evidence, and say when a process, system or report changes.'],
      ['Second line', 'The internal controls (SOX) team', 'Sets the standards, keeps the RCM and the workflows, advises on changes and exceptions, and checks the controls are working.'],
      ['Third line', 'Internal audit', 'Independently tests the controls and reports to the audit committee. The external auditor may rely on its work.']] },
    { h: 'Who to ask' },
    'How to perform your control: its workflow and GuideMate. Whether something is allowed, a change to a control, or an exception: consult the second line before you act. A question from an auditor about your evidence: answer it, and tell the second line.'] }
]

/** A topic's words as plain text, for searching and quoting. */
export const topicText = (t: Topic) => t.body.map(b => typeof b === 'string' ? b : 'h' in b ? b.h : 'list' in b ? b.list.join(' ') : b.table.map(r => r.join(': ')).join(' ')).join(' ')
/** Minutes to read a topic, at about 200 words a minute. */
export const readMinutes = (t: Topic) => Math.max(1, Math.round(`${t.title} ${topicText(t)}`.split(/\s+/).length / 200))
