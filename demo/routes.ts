// The demo's pages, as plain #names, and which app paths lead to each.
export const PAGES = [
  { hash: 'start', title: 'Start here', path: null },
  { hash: 'control', title: 'The control', path: /\/controls\/example$/ },
  { hash: 'flowchart', title: 'Its flowchart', path: /\/flowcharts\/example$/ },
  { hash: 'workflow', title: 'Its workflow', path: /\/workflow\/example$/ },
  { hash: 'landscape', title: 'Its system', path: /\/it-systems\/example$/ },
  { hash: 'erp', title: 'The ERP record', path: /\/it-systems\/example\/erp$/ },
  { hash: 'ai', title: 'Its AI', path: /\/ai-in-controls\/example$/ },
  { hash: 'periods', title: 'Each period', path: /\/controls\/runs\/example$/ },
  { hash: 'run', title: 'One period in full', path: /\/my\/execution\/example$/ },
  { hash: 'first-line', title: '1st line designs', path: null },
  { hash: 'second-line', title: '2nd line designs', path: null }
] as const
export type Page = typeof PAGES[number]['hash']
export function routeFor (href: string): { hash: Page, anchor?: string } | null {
  if (href.startsWith('#')) return PAGES.some(p => p.hash === href.slice(1)) ? { hash: href.slice(1) as Page } : null
  const [path, anchor] = href.split('?')[0].split('#')
  const p = PAGES.find(x => x.path && x.path.test(path))
  return p ? { hash: p.hash, anchor } : null
}
