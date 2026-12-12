// A centre's Dashboard sub-centre: the person's own dashboard, built with the assistant.
import Link from 'next/link'
import type { Ctx } from '@/lib/api/context'
import { loadCentreFacts } from '@/lib/api/centreFacts'
import { CENTRE_IN, CENTRE_LABEL, type DashCentre } from '@/lib/domain/dashBuilder'
import { DashBuilder } from '@/components/DashBuilder'

const HOME: Record<DashCentre, string> = { governance: '/governance', documentation: '/documentation', execution: '/execution', analytics: '/analytics' }

export async function CentreDashboard ({ c, centre, tabs }: { c: Ctx, centre: DashCentre, tabs?: React.ReactNode }) {
  const facts = await loadCentreFacts(c, centre)
  return <div className="stack">
    <div className="top"><div><div className="small"><Link href={`/app/${c.org.id}${HOME[centre]}`}>← {CENTRE_LABEL[centre]}</Link></div><h1>Dashboard</h1>
      <p className="lead">Your own view of {CENTRE_IN[centre]}. Tell the assistant what you want to see and it builds the dashboard for you; you can change it at any time. It is kept for you, in this browser.</p></div></div>
    {tabs}
    <DashBuilder orgId={c.org.id} centre={centre} facts={facts} />
  </div>
}
