import { canEdit, orgContext } from '@/lib/api/context'
import { EMPTY_SCEN, loadScenario, why } from '@/lib/api/analyticsData'
import { AnalyticsHub } from '@/components/AnalyticsHub'

// Analytics & Strategy · Scenario: what if a system, report or vendor fails, or an owner leaves.
export default async function Page ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  let problem: string | null = null
  const [scen, org] = await Promise.all([
    loadScenario(c).catch(e => { problem = `The company’s records could not be read: ${why(e)}`; return EMPTY_SCEN }),
    c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single().then(r => r.data as { ai_drafting: boolean } | null, () => null)
  ])
  return <>
    {problem && <div className="notice bad" style={{ marginBottom: 12 }}>{problem}</div>}
    <AnalyticsHub orgId={orgId} lens="scenario" scen={scen} aiOn={!!org?.ai_drafting && !!process.env.ANTHROPIC_API_KEY} canAsk={canEdit(c)} />
  </>
}
