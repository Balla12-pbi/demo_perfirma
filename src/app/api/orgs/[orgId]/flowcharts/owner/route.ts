// POST { flowchart_id, person_id }  name a flowchart's owner, or clear it with null. Kept apart from the
//      flowchart, so it never sends an approved flowchart back to draft. Editors only; audited.
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'flowcharts')
  require_(canEdit(c), 'Readers cannot change this.')
  const b = z.object({ flowchart_id: z.string().uuid(), person_id: z.string().uuid().nullable() }).parse(await jsonBody(req))
  const f = must(await c.supabase.from('flowcharts').select('id').eq('org_id', c.org.id).eq('id', b.flowchart_id).maybeSingle())
  if (!f) throw new HttpError(404, 'No such flowchart.')
  if (b.person_id === null) must(await c.supabase.from('flowchart_owners').delete().eq('org_id', c.org.id).eq('flowchart_id', b.flowchart_id))
  else {
    const p = must(await c.supabase.from('people').select('id').eq('org_id', c.org.id).eq('id', b.person_id).maybeSingle())
    if (!p) throw new HttpError(404, 'No such person in the directory.')
    must(await c.supabase.from('flowchart_owners').upsert({ org_id: c.org.id, flowchart_id: b.flowchart_id, person_id: b.person_id, updated_at: new Date().toISOString() }, { onConflict: 'flowchart_id' }))
  }
  return ok({ saved: true })
})
