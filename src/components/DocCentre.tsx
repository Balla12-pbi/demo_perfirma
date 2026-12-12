// The Documentation Centre: the source of truth. The seven connected areas on a wheel (filter by
// process, controls or technology; hover to see how an area connects; click to see what is in it),
// and the list of areas, or the one selected.
import Link from 'next/link'
import { AREAS, CONNECTIONS, GROUP_NAME, type AreaId } from '@/lib/domain/docCentre'
import { CentreWheel } from '@/components/CentreWheel'

export type AreaFacts = { path?: string, figure?: string, soon?: string }

const ICON: Record<AreaId, string> = {
  flowcharts: '<rect x="3" y="3" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M6.5 8v5.5h11V16"/>',
  controls: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
  service_orgs: '<path d="M3 21h18M5 21V10l5-3v14M10 21V4l9 5v12"/>',
  dependencies: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  systems: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/>',
  data: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  ai: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>'
}
const DOC = '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'

export function DocCentre ({ orgId, facts }: { orgId: string, facts: Record<AreaId, AreaFacts> }) {
  return <CentreWheel orgId={orgId} cfg={{
    eyebrow: 'Source of truth', title: 'Documentation Centre', icon: DOC, core: 'Source of truth', coreIcon: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    lead: 'Connected areas describe how the processes run, which controls cover them, and the technology and data behind them.',
    groups: Object.entries(GROUP_NAME), insideLabel: 'What is documented here',
    areas: AREAS.map(a => ({ ...a, icon: ICON[a.id], ...facts[a.id] })), connections: CONNECTIONS,
    extra: <Link className="btn dc-dash" href={`/app/${orgId}/documentation/dashboard`}>Dashboard →</Link>
  }} />
}
