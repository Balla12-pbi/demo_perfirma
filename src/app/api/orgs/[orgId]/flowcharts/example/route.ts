// POST  create the worked example: three sub-processes performed by three
//       teams, so each team's sign-off and the auto-filled inventories can be seen.
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { must, ok, route } from '@/lib/api/http'
import { exampleGraph } from '@/lib/domain/flowchart'

type P = { params: Promise<{ orgId: string }> }

export const POST = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'flowcharts')
  require_(canEdit(c), 'Readers see approved records only.')
  const taken = (must(await c.supabase.from('flowcharts').select('ref').eq('org_id', c.org.id).like('ref', 'FC-EXAMPLE%')) ?? []) as { ref: string }[]
  const ref = taken.length ? `FC-EXAMPLE-${taken.length + 1}` : 'FC-EXAMPLE'
  const row = must(await c.supabase.from('flowcharts').insert({ org_id: c.org.id, ref, title: 'Order to cash (example)', graph: exampleGraph() })
    .select('id, ref, title').single())
  return ok({ flowchart: row }, 201)
})
