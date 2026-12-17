// The platform as people move through it: the Governance Centre over three centres (Documentation,
// Control Execution, Analytics & Strategy). These group what the database calls centres; the
// centres themselves, and their data, do not change.

export type NavItem = { name: string, path: string }
export type Section = { key: string, name: string, path: string, items: NavItem[] }

// The IT dependencies, in the order the Inventory lists them. Each has its own list and record pages.
export const DEPENDENCY_TYPES = ['reports', 'automated-controls', 'interfaces', 'ai-uses', 'bots', 'service-orgs'] as const
export type DependencyType = typeof DEPENDENCY_TYPES[number]
export const DEPENDENCY_NAMES: Record<DependencyType, string> = {
  reports: 'Reports (IPE)', 'automated-controls': 'Automated controls', interfaces: 'Interfaces', 'ai-uses': 'AI in controls', bots: 'BOTs', 'service-orgs': 'Service organisations'
}
export const isDependencyType = (v: string): v is DependencyType => (DEPENDENCY_TYPES as readonly string[]).includes(v)

// AI in controls is a sub-centre of the Documentation Centre of its own, at its own address (4 Dec comments, A2).
// Its records are still an IT dependency type underneath: reviewed the same way.
export const AI_PATH = '/ai-in-controls'

/** The centres only the 2nd line and administrators open. */
export const OVERSIGHT = new Set(['governance', 'analytics'])

export const SECTIONS: Section[] = [
  { key: 'governance', name: 'Governance Centre', path: '/governance', items: [
    { name: 'Dashboard', path: '/governance/dashboard' }, { name: 'Monitoring centre', path: '/monitoring' }, { name: 'Master data maintenance', path: '/master_data' }, { name: 'User access', path: '/access' },
    { name: 'Communication', path: '/communication' }, { name: 'Consultation centre', path: '/consultation' }, { name: 'GuideMate', path: '/guide' }, { name: 'Logs', path: '/logs' }, { name: 'Settings', path: '/settings' }] },
  { key: 'documentation', name: 'Documentation Centre', path: '/documentation', items: [
    // Control workflows sit inside Controls (27 Oct comments), so the list goes straight from Controls to Flowcharts.
    { name: 'Dashboard', path: '/documentation/dashboard' }, { name: 'Tasks', path: '/documentation/tasks' }, { name: 'Controls', path: '/controls' }, { name: 'Risk assessments', path: '/risk-assessments' }, { name: 'Flowcharts', path: '/flowcharts' }, { name: 'IT systems & interfaces', path: '/it-systems' },
    { name: 'IT dependencies', path: '/it-dependencies' }, { name: 'AI in controls', path: AI_PATH }, { name: 'Service organisations', path: '/it-dependencies/service-orgs' }, { name: 'Data', path: '/data' }] },
  { key: 'execution', name: 'Control Execution Centre', path: '/execution', items: [
    { name: 'Dashboard', path: '/execution/dashboard' }, { name: 'Confirm controls', path: '/controls/runs' }, { name: 'Upcoming deadlines', path: '/due' }] },
  { key: 'analytics', name: 'Analytics & Strategy', path: '/analytics', items: [
    { name: 'Dashboard', path: '/analytics/dashboard' }, { name: 'Data integrity', path: '/analytics/integrity' }, { name: 'Efficiency analytics', path: '/analytics/efficiency' },
    { name: 'Risks to consider', path: '/analytics/risk' }, { name: 'Scenario', path: '/analytics/scenario' }, { name: 'Control performance', path: '/analytics/performance' }] }
]

const within = (path: string, p: string) => path === p || path.startsWith(p + '/')
/** The section a path is in, by the closest match, including a control's or workflow's own page. */
export function sectionOf (path: string): string | null {
  if (path.startsWith('/control/') || path.startsWith('/workflow/') || path.startsWith('/chart/') || path.startsWith('/rcm')) return 'documentation'
  let best: string | null = null, len = 0
  for (const s of SECTIONS) for (const p of [s.path, ...s.items.map(i => i.path)]) if (within(path, p) && p.length > len) { best = s.key; len = p.length }
  return best
}

/** The entry of a section's list a path is on: the closest match, so AI in controls is not also IT dependencies. */
export function itemOf (path: string, items: NavItem[]): string | null {
  return items.filter(i => within(path, i.path)).sort((a, b) => b.path.length - a.path.length)[0]?.path ?? null
}

/** Where a resource's list lives, or one of its records. */
export function recordPath (resource: string, id?: string): string {
  if (resource === 'systems') return id ? `/it-systems/${id}` : '/it-systems/systems'
  if (resource === 'ai-uses') return AI_PATH + (id ? `/${id}` : '')
  if (resource === 'interfaces') return `/it-systems/interfaces${id ? `/${id}` : ''}`
  if (isDependencyType(resource)) return `/it-dependencies/${resource}${id ? `/${id}` : ''}`
  if (resource === 'controls') return id ? `/control/${id}` : '/controls/inventory'
  if (resource === 'control-workflows') return id ? `/workflow/${id}` : '/controls/inventory?show=workflow'
  return `/rcm/${resource}`
}
