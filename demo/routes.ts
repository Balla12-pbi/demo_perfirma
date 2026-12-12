// The demo's pages, as plain #names; which app paths lead to each; and, so the platform's own navigation
// can show where you are, the app path each page stands for in the 1st line and the 2nd line view.
export type View = 'first' | 'second'
export const PAGES = [
  { hash: 'start', title: 'Start here', first: '', second: '' },
  { hash: 'governance', title: 'Governance Centre', first: '', second: '/governance' },
  { hash: 'documentation', title: 'Documentation Centre', first: '/my/controls', second: '/documentation' },
  { hash: 'control', title: 'The control', first: '/my/controls', second: '/controls' },
  { hash: 'flowcharts', title: 'Flowchart inventory', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'flowchart-guide', title: 'How to create a flowchart', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'flowchart-builder', title: 'Flowchart builder', first: '/my/assistant', second: '/flowcharts' },
  { hash: 'flowchart', title: 'Its flowchart', first: '/my/flowcharts', second: '/flowcharts' },
  { hash: 'workflow', title: 'Its workflow', first: '/my/controls', second: '/controls' },
  { hash: 'landscape', title: 'Its system', first: '/my/it', second: '/it-systems' },
  { hash: 'erp', title: 'The ERP record', first: '/my/it', second: '/it-systems' },
  { hash: 'ai', title: 'Its AI', first: '/my/it/ai', second: '/ai-in-controls' },
  { hash: 'execution', title: 'Control Execution', first: '/my/execution', second: '/execution' },
  { hash: 'exec-dashboard', title: 'Control Execution dashboard', first: '/my/execution', second: '/execution/dashboard' },
  { hash: 'confirm', title: 'Confirm controls', first: '/my/execution', second: '/controls/runs' },
  { hash: 'periods', title: 'Each period', first: '/my/execution', second: '/due' },
  { hash: 'run', title: 'One period in full', first: '/my/execution/example', second: '/controls/runs' },
  { hash: 'first-line', title: '1st line designs', first: '/designs', second: '/designs' },
  { hash: 'second-line', title: '2nd line designs', first: '/designs', second: '/designs' }
] as const
export type Page = typeof PAGES[number]['hash']

// Most specific first. A path with no page here shows "That page isn't part of the demo".
const MAP: [RegExp, Page][] = [
  [/^$/, 'start'], [/^\/governance$/, 'governance'],
  [/^\/it-systems\/example\/erp$/, 'erp'], [/^\/my\/it\/reports$/, 'erp'],
  [/^\/my\/it\/ai$/, 'ai'], [/^\/ai-in-controls(\/.*)?$/, 'ai'],
  [/^\/my\/it$/, 'landscape'], [/^\/it-systems(\/example|\/systems)?$/, 'landscape'],
  [/^\/my\/execution\/example$/, 'run'],
  [/^\/my\/execution$/, 'periods'], [/^\/controls\/runs(\/.*)?$/, 'confirm'], [/^\/due$/, 'periods'], [/^\/execution$/, 'execution'], [/^\/execution\/dashboard$/, 'exec-dashboard'],
  [/^\/workflow\/.+$/, 'workflow'],
  [/^\/(my\/)?flowcharts$/, 'flowcharts'], [/^\/my\/assistant$/, 'flowchart-builder'],
  [/^\/(my\/)?flowcharts(\/.*)?$/, 'flowchart'],
  [/^\/my\/controls$/, 'control'], [/^\/controls(\/example|\/inventory)?$/, 'control'], [/^\/control\/.+$/, 'control'], [/^\/documentation(\/dashboard)?$/, 'documentation']
]
/** The platform's own pages the demo runs as they are, on the example company (real.tsx). Checked after MAP, so a
 * page drawn for the demo wins. Their hash is the app path itself: #/monitoring. */
export const REAL: RegExp[] = [/^\/governance\/dashboard$/, /^\/monitoring$/, /^\/master_data$/, /^\/access$/, /^\/communication$/, /^\/consultation$/,
  /^\/guide(\/.*)?$/, /^\/logs$/, /^\/settings$/, /^\/analytics(\/[a-z]+)?$/, /^\/data$/, /^\/it-dependencies(\/[a-z-]+)?$/, /^\/my\/tasks$/, /^\/tasks$/, /^\/setup$/,
  /^\/execution\/dashboard\/mine$/]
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
