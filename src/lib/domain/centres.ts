// The platform's centres, as the architecture draws them: inputs (master data
// and company documentation) feed the platform centres; governance and
// settings oversee them all. Core centres are always on; add-ons are chosen
// per company and can be switched on later without moving any data.

export type CentreKey =
  | 'master_data' | 'governance' | 'rcm' | 'it_landscape' | 'settings'
  | 'scope_risk' | 'flowcharts' | 'control_workflows' | 'service_orgs' | 'input_data' | 'ai_controls'

export type Centre = {
  key: CentreKey
  name: string
  kind: 'core' | 'add_on'
  group: 'input' | 'platform' | 'oversight'
  summary: string
  // What a company loses by leaving it off: shown when it is switched off.
  without?: string
  // Centres whose records this one reads.
  feeds: CentreKey[]
  // A sub-centre lives inside another (control workflows inside RCM).
  parent?: CentreKey
}

export const CENTRES: Centre[] = [
  { key: 'master_data', name: 'Master data maintenance', kind: 'core', group: 'input', feeds: [],
    summary: 'Group structure, FSLI matrix, Active Directory and the RCM extract, loaded from the company.' },
  { key: 'scope_risk', name: 'Scope and risk', kind: 'add_on', group: 'platform', feeds: ['master_data'],
    summary: 'What is in scope by segment, entity, FSLI and account, and the risk assessments behind it.',
    without: 'No view of gaps such as accounts in scope that no control covers.' },
  { key: 'flowcharts', name: 'Flowcharts', kind: 'core', group: 'platform', feeds: ['master_data', 'rcm'],
    summary: 'Flowcharts created from narratives and walkthroughs, mapped to every master data dimension.',
    without: 'Little view of the end-to-end process and its inconsistencies.' },
  { key: 'rcm', name: 'Controls Centre', kind: 'core', group: 'platform', feeds: ['master_data'],
    summary: 'The RCM inventory from the GRC, linked to IT dependencies and AI in controls.' },
  { key: 'control_workflows', name: 'Control workflows', kind: 'core', group: 'platform', feeds: ['rcm'], parent: 'rcm',
    summary: 'How each control is performed, built from company documentation.' },
  { key: 'it_landscape', name: 'IT Systems and IT Dependencies', kind: 'core', group: 'platform', feeds: ['rcm', 'flowcharts'],
    summary: 'IT systems, created from what control owners confirm, and the IT dependencies: reports (IPE), automated controls, BOTs, interfaces, AI in controls and service organisations.' },
  { key: 'service_orgs', name: 'Service organisations', kind: 'add_on', group: 'platform', feeds: ['rcm', 'flowcharts'],
    summary: 'Service organisations, their SOC reports and bridge letters, and CUECs mapped to the RCM.',
    without: 'Reliance on vendors without the assurance behind it.' },
  { key: 'input_data', name: 'Input data', kind: 'add_on', group: 'platform', feeds: ['it_landscape', 'ai_controls'],
    summary: 'The data behind reports, interfaces, automated controls and AI.',
    without: 'No record of where key data comes from.' },
  { key: 'ai_controls', name: 'AI in controls', kind: 'add_on', group: 'platform', feeds: ['rcm', 'flowcharts'],
    summary: 'Where AI agents, models and AI-assisted steps are used in controls, and what needs documenting.',
    without: 'AI used in key controls without documentation or an owner.' },
  { key: 'governance', name: 'Monitoring centre', kind: 'core', group: 'oversight', feeds: [],
    summary: 'Overall status, data maintenance, integrity checks and cross-centre insights.' },
  { key: 'settings', name: 'Settings', kind: 'core', group: 'oversight', feeds: [],
    summary: 'Access, logs and reference lists.' }
]

export const centre = (key: string) => CENTRES.find(c => c.key === key)
export const isCore = (key: string) => centre(key)?.kind === 'core'

// The add-ons are built but not offered yet: the product starts with the core
// centres. Add a key here to offer it again; its data is kept meanwhile.
export const OFFERED_ADD_ONS: CentreKey[] = []
export const isOffered = (key: CentreKey) => isCore(key) || OFFERED_ADD_ONS.includes(key)

/** The centres a company sees: core always; add-ons on offer when switched on. */
export function enabledCentres (rows: { centre: string, enabled: boolean }[]): CentreKey[] {
  const on = new Set(rows.filter(r => r.enabled).map(r => r.centre))
  return CENTRES.filter(c => c.kind === 'core' || (isOffered(c.key) && on.has(c.key))).map(c => c.key)
}
