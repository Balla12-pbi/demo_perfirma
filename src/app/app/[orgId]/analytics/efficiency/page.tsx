import { orgContext } from '@/lib/api/context'
import { loadLenses, why } from '@/lib/api/analyticsData'
import { AnalyticsHub } from '@/components/AnalyticsHub'

// Analytics & Strategy · efficiency: worked out from the company's own records.
export default async function Page ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  try {
    const l = await loadLenses(c)
    return <AnalyticsHub orgId={orgId} lens="efficiency" eff={l.eff} rsk={l.rsk} own={l.own} />
  } catch (e) {
    console.error('analytics efficiency', orgId, e)
    return <div className="notice bad">This analysis could not be worked out: {why(e)}</div>
  }
}
