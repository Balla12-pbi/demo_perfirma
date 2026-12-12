// The Governance Centre's home: what the centre is for, its sub-centres, and how they connect. An
// explanation only: the figures are in each sub-centre (and in the Dashboard), not here.

export type GovGroup = 'oversight' | 'data_access' | 'dialogue'
export type GovAreaId = 'dashboard' | 'monitoring' | 'master_data' | 'access' | 'communication' | 'consultation' | 'guidemate' | 'logs' | 'settings'
export type GovArea = { id: GovAreaId, name: string, group: GovGroup, path: string, about: string, inside: string[], icon: string }

export const GOV_GROUPS: [GovGroup, string][] = [['oversight', 'Oversight'], ['data_access', 'Data & access'], ['dialogue', 'Dialogue']]

// Clockwise from the top of the wheel.
export const GOV_AREAS: GovArea[] = [
  { id: 'dashboard', name: 'Dashboard', group: 'oversight', path: '/governance/dashboard',
    about: 'Your own dashboard of the figures you follow, built by telling the assistant what you want to see.',
    inside: ['Your own figures', 'Built by chatting with the assistant', 'As a number, bar chart or table', 'Kept for you'],
    icon: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>' },
  { id: 'monitoring', name: 'Monitoring centre', group: 'oversight', path: '/monitoring',
    about: 'Where each centre stands at a glance, and what needs attention. The analysis behind it is in Analytics & Strategy.',
    inside: ['Where each centre stands', 'Readiness of the documentation', 'Headline figures you choose', 'What needs attention'],
    icon: '<path d="M3 12h4l3-7 4 14 3-7h4"/>' },
  { id: 'communication', name: 'Communication', group: 'dialogue', path: '/communication',
    about: 'What the 1st line asks and reports, how long it waits for an answer, and the updates the 2nd line sends.',
    inside: ['Questions from the 1st line', 'Changes reported', 'Updates from the 2nd line', 'How long each waits'],
    icon: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>' },
  { id: 'consultation', name: 'Consultation centre', group: 'dialogue', path: '/consultation',
    about: 'Advice the 1st line asks of the 2nd line, answered and closed with an outcome.',
    inside: ['Advice asked by the 1st line', 'Answered by the 2nd line', 'Closed with an outcome'],
    icon: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"/>' },
  { id: 'guidemate', name: 'GuideMate', group: 'dialogue', path: '/guide',
    about: 'The 1st line’s guide, managed here: update the training they read, answer the consultations they send, and see what they ask about most.',
    inside: ['Update the training', 'Answer consultations', 'What the 1st line asks about', 'See what the 1st line sees'],
    icon: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 17v4H6"/><path d="M9 8h6M9 11h4"/>' },
  { id: 'logs', name: 'Logs', group: 'oversight', path: '/logs',
    about: 'Every change to every record: who made it, when and what changed. It can only be added to.',
    inside: ['Every change to every record', 'Who, when and what', 'Can only be added to'],
    icon: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 10h7M9 14h7M9 18h4"/>' },
  { id: 'access', name: 'User access', group: 'data_access', path: '/access',
    about: 'Who can sign in and with what role, checked against the directory and the work each person holds.',
    inside: ['Who can sign in', 'Each person’s role', 'Invitations', 'Checked against the directory'],
    icon: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>' },
  { id: 'master_data', name: 'Master data', group: 'data_access', path: '/master_data',
    about: 'The group structure, FSLI matrix, directory of people and the RCM that every other centre relies on.',
    inside: ['Group structure', 'FSLI matrix', 'Directory of people', 'RCM upload'],
    icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>' },
  { id: 'settings', name: 'Settings', group: 'data_access', path: '/settings',
    about: 'The add-on centres the company uses, segregation of duties and integrations.',
    inside: ['Add-on centres', 'Segregation of duties', 'Integrations'],
    icon: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>' }
]

/** How the sub-centres connect, and what passes between them. */
export const GOV_CONNECTIONS: { from: GovAreaId, to: GovAreaId, how: string }[] = [
  { from: 'master_data', to: 'monitoring', how: 'Each centre’s progress is measured against the RCM and the directory' },
  { from: 'master_data', to: 'access', how: 'The directory shows who has work, so access can be checked against it' },
  { from: 'settings', to: 'access', how: 'Segregation of duties decides what each role may do' },
  { from: 'settings', to: 'monitoring', how: 'The add-on centres switched on here are monitored too' },
  { from: 'monitoring', to: 'dashboard', how: 'Pick the figures you follow for your own dashboard' },
  { from: 'monitoring', to: 'communication', how: 'What needs attention can be raised with the 1st line' },
  { from: 'communication', to: 'consultation', how: 'A question that needs advice becomes a consultation' },
  { from: 'guidemate', to: 'consultation', how: 'Advice asked in GuideMate arrives in the Consultation centre, for the 2nd line to answer' },
  { from: 'master_data', to: 'logs', how: 'Every change to the master data is logged' },
  { from: 'access', to: 'logs', how: 'Every change of role or access is logged' },
  { from: 'consultation', to: 'logs', how: 'Each answer and outcome is kept' }
]
