// Analytics & Strategy's home, drawn like the other centres': its areas round "Insights", each line what two areas
// share. The areas, what is in them and how they connect are the platform's own (centreWheels); each opens its page.
import { CentreMap, type MapArea } from './Documentation'
import { AN_AREAS, AN_CONNECTIONS, AN_GROUPS } from '@/lib/domain/centreWheels'

const CHART = '<path d="M4 20h16M7 16v-4M11 16V8M15 16v-6M19 16V5"/>'
const COLOUR: Record<string, [string, string]> = {
  an_dashboard: ['#7E5F17', '#F4ECD9'], an_performance: ['#9C7A2A', '#F6EDD6'], an_integrity: ['#2F4A43', '#DFE6D8'],
  an_efficiency: ['#4D6A61', '#E6DECE'], an_risk: ['#A0563B', '#F5E6DF'], an_scenario: ['#4D6A61', '#E6DECE']
}
const group = Object.fromEntries(AN_GROUPS)
const areas: Record<string, MapArea> = Object.fromEntries(AN_AREAS.map(a => [a.id, {
  name: a.name, group: group[a.group], color: COLOUR[a.id][0], tint: COLOUR[a.id][1], desc: a.about, items: a.inside, href: '#' + a.path, icon: a.icon }]))

export const AnalyticsCentre = () => <CentreMap cfg={{
  eyebrow: 'READS THE DATA OF EVERY CENTRE', title: 'Analytics & Strategy', headIcon: CHART, core: 'Insights', coreIcon: CHART,
  lead: 'Turns the records of every centre into insights: whether the data holds together, where effort can be saved, where risk builds up and what happens if something fails.',
  coreColor: '#7E5F17', coreRing: '#F4ECD9', groups: AN_GROUPS.map(g => g[1]), insideLabel: 'What you find here',
  order: AN_AREAS.map(a => a.id), areas, links: AN_CONNECTIONS.map(c => [c.from, c.to, c.how]) }} />
