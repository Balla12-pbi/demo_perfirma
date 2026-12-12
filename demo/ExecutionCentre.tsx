// Control Execution's home, drawn like the other centres': its areas round "Each period", each line what two
// areas share. The areas and links are the platform's own (centreWheels); the figures are the demo's illustrative ones.
import { CentreMap, type MapArea } from './Documentation'
import { EXE_FIG, EXE_DASH } from './Execution'
import { ExecutionDashboard } from '@/components/ExecutionDashboard'
import { EXE_AREAS, EXE_CONNECTIONS, EXE_GROUPS } from '@/lib/domain/centreWheels'

const CAL = '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4"/>'
const LOOK: Record<string, [string, string, string | null, string]> = {
  exe_dashboard: ['#2F4A42', '#DFE7E3', '#exec-dashboard', EXE_FIG.dashboard],
  exe_confirm: ['#2D5F8A', '#E1EAF3', '#confirm', EXE_FIG.confirm],
  exe_deadlines: ['#66708A', '#E7E9EF', '#periods', EXE_FIG.deadlines]
}
const group = Object.fromEntries(EXE_GROUPS)
const areas: Record<string, MapArea> = Object.fromEntries(EXE_AREAS.map(a => [a.id, {
  name: a.name, group: group[a.group], color: LOOK[a.id][0], tint: LOOK[a.id][1], href: LOOK[a.id][2], figure: LOOK[a.id][3],
  desc: a.about, items: a.inside, icon: a.icon }]))

export const ExecutionCentre = () => <CentreMap cfg={{
  eyebrow: 'DO THE CONTROLS', title: 'Control Execution', headIcon: CAL, core: 'Each period', coreIcon: CAL,
  lead: 'Each period, control owners confirm their controls were performed on time, link the evidence and flag anything that has changed.',
  coreColor: '#2D5F8A', coreRing: '#E1EAF3', groups: EXE_GROUPS.map(g => g[1]), insideLabel: 'What you do here',
  order: EXE_AREAS.map(a => a.id), areas, links: EXE_CONNECTIONS.map(c => [c.from, c.to, c.how]) }} />

const miss = () => dispatchEvent(new CustomEvent('demo-miss', { detail: 'Building your own dashboard uses the assistant, which isn’t part of the demo.' }))
/** Control Execution's dashboard: the platform's own page, on the demo's illustrative periods. */
export const ExecutionDash = () => <ExecutionDashboard orgId="demo" d={EXE_DASH}
  tabs={<nav className="db-tabs" aria-label="Dashboard view"><a href="#exec-dashboard" className="on" aria-current="page">Standard</a><a href="#exec-dashboard" onClick={e => { e.preventDefault(); miss() }}>Build your own</a></nav>} />
