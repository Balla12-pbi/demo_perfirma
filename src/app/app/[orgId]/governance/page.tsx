import { GOV_AREAS, GOV_CONNECTIONS, GOV_GROUPS } from '@/lib/domain/govCentre'
import { CentreWheel } from '@/components/CentreWheel'

const SHIELD = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>'

// The Governance Centre's home: what the centre is for and its sub-centres, explained. No figures here:
// they are in each sub-centre, and in the Dashboard.
export default async function Governance ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  return <CentreWheel orgId={orgId} cfg={{
    eyebrow: 'Oversees every centre', title: 'Governance Centre', icon: SHIELD, core: 'Oversight', coreIcon: SHIELD,
    lead: 'Keeps the platform healthy: the data every centre relies on, who can do what, how the 1st and 2nd line talk, and a record of every change.',
    tone: 'gov', groups: GOV_GROUPS, insideLabel: 'What you do here', areas: GOV_AREAS, connections: GOV_CONNECTIONS
  }} />
}
