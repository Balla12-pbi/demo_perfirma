import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { ControlOverview } from '@/components/ControlOverview'
import { ExampleLinks } from '@/components/ExampleLinks'
import { EX_RECORD, EX_RUNS } from '@/lib/domain/exampleFlow'

// One control, its record complete, as an example.
export default async function Example ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  return <div className="stack"><div className="small"><Link href={`/app/${orgId}/controls/inventory`}>← Control inventory</Link></div>
    <div className="notice small">An example, with made-up people and figures. Your own controls look the same once their owner has completed them.</div>
    <ExampleLinks orgId={orgId} here="control" />
    <ControlOverview orgId={orgId} d={EX_RECORD} example />
    <section className="co-card"><h3>The last six months</h3><ul className="cx-runs">{EX_RUNS.map(([m, r]) => <li key={m} className={r === 'On time' ? '' : 'late'}><i aria-hidden="true">✓</i><b>{m}</b><small>{r}</small></li>)}</ul></section>
    {c.centres.includes('flowcharts') && <Link className="mx-ex" href={`/app/${orgId}/flowcharts/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See where it sits in the process</b><small>The flowchart this control is on, with its risk, report and AI agent.</small></span><span className="go">Open the flowchart →</span></Link>}
  </div>
}
