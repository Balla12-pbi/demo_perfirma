// The design artifacts shared with the team, grouped by who uses each screen. Each opens at its claude.ai link,
// for people it is shared with.
export type Design = { title: string, what: string, url: string }
const u = (id: string) => 'https://claude.ai/artifact/' + id
export const FIRST_LINE: Design[] = [
  { title: 'Control Owner Workspace', what: 'Where a control owner sees their controls and what needs doing', url: u('34hdw2ENZRorpyBX2Lvih2') },
  { title: 'Control Owner View', what: 'One owner’s view of their controls', url: u('YADHFKJjmVQgKfoMHi1Typ') },
  { title: 'Control Owners', what: 'The control owners and the controls each one owns', url: u('3GZhWrqHN3Ge78TUEyEU3k') },
  { title: 'Control owner confirmation, guided chat', what: 'An owner confirms their control with a guided conversation', url: u('18RBp3J2wLY6Un6R1b9f5V') },
  { title: 'Control Execution', what: 'Performing a control and leaving its evidence', url: u('G6qTGJgUmQQGGiP6AAstCn') },
  { title: 'Workflow example: AR to GL reconciliation', what: 'How to perform AR-REC-01, step by step', url: u('4RhP9FnXaC6ADvexFprvGj') },
  { title: 'AI agent: operator view', what: 'What a control operator sees about an AI agent before using it', url: u('7Dq94snSs51YcpL8p6dKWK') },
  { title: 'Key report: operator view', what: 'What a control operator sees about a key report before relying on it', url: u('A2JP3D4vUwPyKh8mQdPuBy') },
  { title: 'Unmatched or blocked review workflow', what: 'Reviewing unmatched and blocked items', url: u('EubXgvG4tqecKxVFRFEoq6') },
  { title: 'Supplier bank change review', what: 'Reviewing a change to a supplier’s bank details', url: u('HitemcGeMvh6LvmmUiQvef') },
  { title: 'Controls Help Hub', what: 'Help for people who own and perform controls', url: u('1rLDtUw5ms7HTwSuNK3Edr') }
]
export const SECOND_LINE: Design[] = [
  { title: 'Compliance Platform Home', what: 'The second line’s home page', url: u('47z3gXhAqjF2HvLiggQAhv') },
  { title: 'Home Page', what: 'A home page design', url: u('Bb33mHw1LgdtdhR5TbXZWG') },
  { title: 'Home, dial', what: 'A home page built around a progress dial', url: u('V55TKFzMHZQFh9Fnv2mfw1') },
  { title: 'Controls Platform Map', what: 'How the platform’s parts fit together', url: u('XWgmF9XahQM5Jy8oTse5gQ') },
  { title: 'Platform map overview', what: 'An overview of the platform map', url: u('1Xw9ummpRfc81WpPLC8n4r') },
  { title: 'FY2026 SOX Scoping', what: 'Scoping the year’s SOX programme', url: u('T6E7kWn4ZnU2kwTDTaNjiU') },
  { title: 'SOX Analytics Hub', what: 'Analytics across the controls programme', url: u('Ps2qjVBwPprTYoJY71sPPT') },
  { title: 'Flowchart Inventory', what: 'Every process flowchart and its status', url: u('UNtRbRSvMXA4q6QpdiWJk1') },
  { title: 'Flowchart Builder', what: 'Drawing a process flowchart', url: u('4Uz5NYLDyxf81XzGS5GvuF') },
  { title: 'Flowchart Creation Guide', what: 'A guide to creating flowcharts', url: u('JCh5rucDUWRgPF9vuxrCRH') },
  { title: 'Automated Control Detail Page', what: 'The record of an automated control', url: u('7KKEG4iLtLTZ28tJe51wQq') },
  { title: 'IT system record', what: 'The full record of an IT system', url: u('D6a8XwcWWFjY6SSiiDpjvF') },
  { title: 'Key report record v2', what: 'The full record of a key report (IPE)', url: u('CSerEL4H72EnEPQz4s5LJp') },
  { title: 'AI agent record', what: 'The full record of an AI agent, with its operator view sign-off', url: u('B1zSmtvCgNoHiQTwgEvm5m') }
]
