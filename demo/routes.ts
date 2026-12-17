// The demo's pages, as plain #names; which app paths lead to each; and, so the platform's own navigation
// can show where you are, the app path each page stands for in the 1st line and the 2nd line view.
import org from './fixture/org.json'
export type View = 'first' | 'second'
export const PAGES = [
  { hash: 'start', title: 'Start here', first: '', second: '' },
  { hash: 'governance', title: 'Governance Centre', first: '', second: '/governance' },
  { hash: 'documentation', title: 'Documentation Centre', first: '/my/controls', second: '/documentation' },
  { hash: 'control', title: 'The control', first: '/my/controls', second: '/controls' },
  { hash: 'doc-tasks', title: 'Tasks', first: '/documentation/tasks', second: '/documentation/tasks' },
  { hash: 'risk-assessments', title: 'Risk assessment inventory', first: '/my/controls', second: '/risk-assessments' },
  { hash: 'flowcharts', title: 'Flowchart inventory', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'flowchart-guide', title: 'How to create a flowchart', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'flowchart-builder', title: 'Flowchart builder', first: '/my/assistant', second: '/flowcharts' },
  { hash: 'flowchart', title: 'Its flowchart', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'workflow', title: 'Its workflow', first: '/my/controls', second: '/controls' },
  { hash: 'landscape', title: 'Its system', first: '/my/it', second: '/it-systems' },
  { hash: 'erp', title: 'The ERP record', first: '/my/it', second: '/it-systems' },
  { hash: 'ai', title: 'Its AI', first: '/my/it/ai', second: '/ai-in-controls' },
  { hash: 'analytics', title: 'Analytics & Strategy', first: '', second: '/analytics' },
  { hash: 'execution', title: 'Control Execution Centre', first: '/my/execution', second: '/execution' },
  { hash: 'exec-dashboard', title: 'Control Execution Centre dashboard', first: '/my/execution', second: '/execution/dashboard' },
  { hash: 'confirm', title: 'Confirm controls', first: '/my/execution', second: '/controls/runs' },
  { hash: 'periods', title: 'Each period', first: '/my/execution', second: '/due' },
  { hash: 'run', title: 'One period in full', first: '/my/execution/example', second: '/controls/runs' },
  { hash: 'first-line', title: '1st line designs', first: '/designs', second: '/designs' },
  { hash: 'second-line', title: '2nd line designs', first: '/designs', second: '/designs' }
] as const
export type Page = typeof PAGES[number]['hash']

// The example's worked records (AR-REC-01, its flowchart, the ERP, AI-003) open the demo's own pages for them.
const ID: Record<string, string> = (org as any).uid
// Most specific first. A path with no page here shows "That page isn't part of the demo".
const MAP: [RegExp, Page][] = [
  [/^$/, 'start'], [/^\/governance$/, 'governance'], [/^\/analytics$/, 'analytics'],
  [/^\/it-systems\/example\/erp$/, 'erp'], [new RegExp('^/it-systems/' + ID['SYS-ERP'] + '$'), 'erp'],
  [/^\/ai-in-controls(\/example)?$/, 'ai'], [new RegExp('^/ai-in-controls/' + ID['AI-003'] + '$'), 'ai'],
  [/^\/it-systems(\/example|\/systems)?$/, 'landscape'],
  [/^\/my\/execution\/example$/, 'run'],
  // The 1st line's Control execution is the same page as the 2nd line's.
  [/^\/my\/execution$/, 'confirm'],
  [/^\/controls\/runs(\/(?![0-9a-f-]{36}$)[^/]+)?$/, 'confirm'], [/^\/execution$/, 'execution'], [/^\/execution\/dashboard$/, 'exec-dashboard'],
  [/^\/workflow\/(?![0-9a-f-]{36}$)[^/]+$/, 'workflow'], [new RegExp('^/workflow/' + ID['AR-REC-01'] + '$'), 'workflow'],
  [/^\/documentation\/tasks$/, 'doc-tasks'],
  [/^\/(risk-assessments|scope_risk\/risk-assessments)$/, 'risk-assessments'],
  [/^\/flowcharts$/, 'flowcharts'],
  [/^\/flowcharts(\/.*)?$/, 'flowchart'], [new RegExp('^/chart/' + ID['FC-019'] + '$'), 'flowchart'],
  [/^\/controls\/example$/, 'control'], [new RegExp('^/control/' + ID['AR-REC-01'] + '$'), 'control'], [/^\/control\/(?![0-9a-f-]{36}$)[^/]+$/, 'control'],
  [/^\/documentation$/, 'documentation']
]
/** The platform's own pages the demo runs as they are, on the example company (real.tsx). Checked after MAP, so a
 * page drawn for the demo wins. Their hash is the app path itself: #/monitoring. */
export const REAL: RegExp[] = [/^\/controls(\/inventory)?$/, /^\/due$/, /^\/governance\/dashboard$/, /^\/documentation\/dashboard$/, /^\/monitoring$/, /^\/master_data$/, /^\/access$/, /^\/communication$/, /^\/consultation$/,
  /^\/guide(\/.*)?$/, /^\/logs$/, /^\/settings$/, /^\/analytics(\/[a-z]+)?$/, /^\/data$/, /^\/it-dependencies(\/[a-z-]+)?$/, /^\/my\/tasks$/, /^\/tasks$/, /^\/setup$/,
  /^\/execution\/dashboard\/mine$/,
  /^\/my\/(controls|flowcharts|assistant|execution|it)$/, /^\/my\/it\/[a-z-]+$/, /^\/control\/[0-9a-f-]{36}(\/confirm)?$/, /^\/workflow\/[0-9a-f-]{36}$/,
  /^\/chart\/[0-9a-f-]{36}$/, /^\/it-systems\/[0-9a-f-]{36}$/, /^\/ai-in-controls\/[0-9a-f-]{36}$/, /^\/it-dependencies\/[a-z-]+\/[0-9a-f-]{36}$/, /^\/controls\/runs\/[0-9a-f-]{36}$/]
export function routeFor (href: string): { hash: string } | null {
  if (href.startsWith('#/')) return { hash: href.slice(1) }
  if (href.startsWith('#')) return PAGES.some(p => p.hash === href.slice(1)) ? { hash: href.slice(1) as Page } : null
  const [p0, q] = href.split('#')[0].split('?')
  const path = p0.replace(/^\/app\/[^/]+/, '').replace(/\/$/, '')
  const m = MAP.find(([r]) => r.test(path))
  if (m && !(path === '/execution/dashboard' && /mine=1/.test(q ?? ''))) return { hash: m[1] }
  const real = path === '/execution/dashboard' ? '/execution/dashboard/mine' : path
  return REAL.some(r => r.test(real)) ? { hash: real + (q ? '?' + q : '') } : null
}

/** Where the demo is now, for usePathname. */
export const here: { view: View, page: Page, path: string | null, as: string | null } = { view: 'second', page: 'start', path: null, as: null }
export const pathnameNow = () => '/app/demo' + (here.path ?? PAGES.find(p => p.hash === here.page)?.[here.view] ?? '')
