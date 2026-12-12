import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { loadQueue } from '@/lib/api/reviews'
import { dependenciesHome } from '@/lib/domain/dashboards'
import { DEPENDENCY_NAMES, DEPENDENCY_TYPES } from '@/lib/domain/navigation'
import { StageBar } from '@/components/Dash'

const ABOUT: Record<string, string> = {
  reports: 'Reports and other information produced by the entity that controls rely on.',
  'automated-controls': 'Controls a system performs by itself.',
  bots: 'Robotic automations that perform or support a control.',
}

// IT Dependencies' home: each type, how many, and where they stand.
export default async function Dependencies ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  // AI in controls and service organisations have their own sub-centres, and interfaces are kept with the IT systems, so none is counted here.
  const d = dependenciesHome((await loadQueue(c)).items.filter(x => x.kind !== 'ai_use' && x.kind !== 'interface' && x.kind !== 'service_org'))
  return (
    <div className="stack">
      <div className="top"><div><h1>IT Dependencies</h1><p className="lead">What controls rely on. For each one, the control owner says how it is used, IT gives the technical information, and compliance decides the scope and what good evidence looks like.</p></div></div>
      <StageBar title={`Where the ${d.total} dependencies are`} slices={d.stages} />
      <div className="grid cols-3">{DEPENDENCY_TYPES.filter(t => t !== 'ai-uses' && t !== 'interfaces' && t !== 'service-orgs').map(t => { const x = d.types.find(y => y.resource === t)!
        return <Link key={t} href={`/app/${orgId}/it-dependencies/${t}`} className="card" style={{ color: 'inherit', textDecoration: 'none' }}><h3>{DEPENDENCY_NAMES[t]}</h3><div className="stat-value">{x.total}</div>
          <p className="small muted" style={{ margin: 0 }}>{x.validated} validated. {ABOUT[t]} Open →</p></Link> })}</div>
    </div>)
}
