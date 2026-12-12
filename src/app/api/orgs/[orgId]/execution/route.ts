// POST { control_id, confirm, working_day }  whether a control is confirmed each period in Control Execution,
//      and the working day it is due: compliance, or the control's owner (for example when writing its workflow)
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'rcm')
  require_(canEdit(c), 'Readers cannot change this.')
  const b = z.object({ control_id: z.string().uuid(), confirm: z.boolean().nullable(), working_day: z.number().int().min(1).max(23).nullable() }).parse(await jsonBody(req))
  must(await c.supabase.rpc('set_execution', { p_control: b.control_id, p_confirm: b.confirm, p_working_day: b.working_day }))
  return ok({ saved: true })
})
