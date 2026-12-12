// The homes of Control Execution and Analytics & Strategy, drawn as the Documentation Centre is: their
// sub-centres around the centre, in groups, with what each is for and how they connect.

export type WheelDef = { id: string, name: string, group: string, path: string, about: string, inside: string[], icon: string }
const DASH = '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>'

export const EXE_GROUPS: [string, string][] = [['overview', 'Overview'], ['period', 'Each period']]
export const EXE_AREAS: WheelDef[] = [
  { id: 'exe_dashboard', name: 'Dashboard', group: 'overview', path: '/execution/dashboard',
    about: 'Where confirming the controls stands today: what is overdue, what is coming up, what waits for a reviewer and which teams are behind. Or build your own with the assistant.',
    inside: ['Overdue and due soon', 'Waiting for a reviewer', 'On time this year', 'By month and by team', 'Build your own'], icon: DASH },
  { id: 'exe_confirm', name: 'Control execution', group: 'period', path: '/controls/runs',
    about: 'Each period, the owner confirms the control was performed, when, and where the evidence is, and flags anything that has changed. The reviewer then signs it off.',
    inside: ['Confirm a control was performed', 'Link the evidence', 'Flag a change', 'Review and sign off'],
    icon: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4"/>' },
  { id: 'exe_deadlines', name: 'Upcoming deadlines', group: 'period', path: '/due',
    about: 'A calendar of when each control falls due, for you and the people who report to you.',
    inside: ['When each control falls due', 'Yours and your team’s', 'By month'],
    icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>' }
]
export const EXE_CONNECTIONS = [
  { from: 'exe_deadlines', to: 'exe_confirm', how: 'When a control falls due, its owner confirms it' },
  { from: 'exe_confirm', to: 'exe_dashboard', how: 'Each confirmation shows on the dashboard: on time, late or overdue' },
  { from: 'exe_deadlines', to: 'exe_dashboard', how: 'What falls due in the next 14 days' }
]

export const AN_GROUPS: [string, string][] = [['follow', 'Follow'], ['check', 'Check'], ['improve', 'Improve']]
export const AN_AREAS: WheelDef[] = [
  { id: 'an_dashboard', name: 'Dashboard', group: 'follow', path: '/analytics/dashboard',
    about: 'Your own dashboard of the figures you follow, built by telling the assistant what you want to see.',
    inside: ['Your own figures', 'Built by chatting with the assistant', 'As a number, bar chart or table'], icon: DASH },
  { id: 'an_integrity', name: 'Data integrity', group: 'check', path: '/analytics/integrity',
    about: 'The company’s own checks that owners, reports, AI and IT systems are recorded correctly. Every other analysis depends on it, so start here.',
    inside: ['The company’s own checks', 'Exceptions by category', 'Blocking exceptions first', 'Where to fix each'],
    icon: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>' },
  { id: 'an_efficiency', name: 'Efficiency analytics', group: 'improve', path: '/analytics/efficiency',
    about: 'Programme effort that adds no assurance, and the hours a year that could be saved.',
    inside: ['Standardise review procedures', 'Fewer reviewer levels', 'Overlapping reports', 'Hours a year saved'],
    icon: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>' },
  { id: 'an_risk', name: 'Risks to consider', group: 'improve', path: '/analytics/risk',
    about: 'Where the controls could fail: preparers and reviewers with too much to do, significant risks covered by one control, and judgemental controls with a skills gap.',
    inside: ['Preparer and reviewer workload', 'Risks covered by one control', 'Judgemental controls with a skills gap'],
    icon: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.5"/>' },
  { id: 'an_scenario', name: 'Scenario', group: 'improve', path: '/analytics/scenario',
    about: 'Ask what if: a system, report or vendor fails, or an owner leaves. Which controls, risks and IT dependencies are hit, traced through the RCM.',
    inside: ['Ask what if', 'A system, report or vendor fails', 'An owner leaves', 'Traced through the RCM'],
    icon: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M9 9.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2"/>' },
  { id: 'an_performance', name: 'Control performance', group: 'follow', path: '/analytics/performance',
    about: 'How each control has run, period after period: on time or late, sent back, how long the review takes, and the time spent against the workflow’s estimate.',
    inside: ['On time or late, period after period', 'Sent back and review time', 'By team and by process', 'Time against the estimate'],
    icon: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' }
]
export const AN_CONNECTIONS = [
  { from: 'an_integrity', to: 'an_efficiency', how: 'Efficiency relies on owners, workflows and reports being recorded correctly' },
  { from: 'an_integrity', to: 'an_risk', how: 'The risk flags rely on owners, reviewers and risks being recorded correctly' },
  { from: 'an_integrity', to: 'an_scenario', how: 'A what-if is traced through the RCM, so its links must be right' },
  { from: 'an_risk', to: 'an_scenario', how: 'Test a risk with a what-if: what is hit if it fails' },
  { from: 'an_integrity', to: 'an_dashboard', how: 'The exceptions can go on your dashboard' },
  { from: 'an_performance', to: 'an_dashboard', how: 'On time and late by team can go on your dashboard' }
]
