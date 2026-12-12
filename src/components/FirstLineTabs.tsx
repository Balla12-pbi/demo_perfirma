// The tabs across the top of a first-line area, and each area's pages.
import Link from 'next/link'

/** The tabs across the top of a first-line area. */
export function FirstLineTabs ({ orgId, tabs, on }: { orgId: string, tabs: [string, string][], on: string }) {
  return <nav className="fl-subtabs" aria-label="In this area">{tabs.map(([label, path]) => <Link key={path} href={`/app/${orgId}${path}`} className={on === path ? 'on' : ''} aria-current={on === path ? 'page' : undefined}>{label}</Link>)}</nav>
}
// Control documentation (the controls, how each is done, the flowcharts) apart from control performance (when each is due and done).
export const CONTROL_TABS: [string, string][] = [['My controls', '/my/controls'], ['Flowcharts', '/my/flowcharts'], ['Build with the assistant', '/my/assistant']]
export const PERFORMANCE_TABS: [string, string][] = [['Confirm controls', '/my/execution'], ['Upcoming deadlines', '/due'], ['A completed example', '/my/execution/example']]
export const IT_TABS: [string, string][] = [['IT systems', '/my/it'], ['Reports', '/my/it/reports'], ['AI agents', '/my/it/ai']]
export const GUIDE_TABS: [string, string][] = [['Home', '/guide'], ['The basics', '/guide/basics'], ['Ask a question', '/guide/ask'], ['Consult the second line', '/guide/consult']]
/** GuideMate as the 2nd line keeps it. */
export const MANAGE_TABS: [string, string][] = [['Overview', '/guide/manage'], ['Update the training', '/guide/training'], ['Consultations', '/guide/consultations'], ['What the 1st line sees', '/guide?see=first']]
