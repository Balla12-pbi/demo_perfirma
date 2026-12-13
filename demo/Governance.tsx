// The Governance Centre's home, drawn like the Documentation Centre's: its areas round "Oversight", each line
// what two areas share. The areas, what is in them and how they connect are the platform's own (govCentre).
import { CentreMap, type MapArea } from './Documentation'
import { GOV_AREAS, GOV_CONNECTIONS, GOV_GROUPS } from '@/lib/domain/govCentre'

const SHIELD = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>'
const COLOUR: Record<string, [string, string]> = {
  dashboard: ['#2F4A43', '#DFE6D8'], monitoring: ['#3A3832', '#E6DECE'], communication: ['#8C6A1E', '#F4ECD9'],
  consultation: ['#A0563B', '#F5E6DF'], guidemate: ['#7A5E1E', '#F1EAD8'], logs: ['#4D6A61', '#E6DECE'],
  access: ['#6E8A7E', '#EEF1E8'], master_data: ['#4D6A61', '#E6DECE'], settings: ['#2F4A43', '#E6DECE']
}
// Where each area sits, so no two labels overlap: nine areas on the even ring crowd its left and right ends.
const PT: Record<string, [number, number]> = {
  dashboard: [500, 50], monitoring: [715, 80], communication: [920, 185], consultation: [875, 340], guidemate: [645, 355],
  logs: [355, 355], access: [125, 340], master_data: [80, 185], settings: [285, 80]
}
const group = Object.fromEntries(GOV_GROUPS)
const areas: Record<string, MapArea> = Object.fromEntries(GOV_AREAS.map(a => [a.id, {
  name: a.name, group: group[a.group], color: COLOUR[a.id][0], tint: COLOUR[a.id][1], desc: a.about, items: a.inside, href: '#' + a.path, icon: a.icon, pt: PT[a.id] }]))

export const GovernanceHome = () => <CentreMap cfg={{
  eyebrow: 'OVERSEES EVERY CENTRE', title: 'Governance Centre', headIcon: SHIELD, core: 'Oversight', coreIcon: SHIELD,
  lead: 'Keeps the platform healthy: the data every centre relies on, who can do what, how the 1st and 2nd line talk, and a record of every change.',
  coreColor: '#2F4A43', coreRing: '#D9CFBC', groups: GOV_GROUPS.map(g => g[1]), insideLabel: 'What you do here',
  order: GOV_AREAS.map(a => a.id), areas, links: GOV_CONNECTIONS.map(c => [c.from, c.to, c.how]) }} />
