// GET  the RCM controls on a flowchart
// PUT  { control_ids }  replace them
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string, id: string }> }

async function load (p: P) {
  const { orgId, id } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'flowcharts')
  param(id, 'flowchart')
  const chart = must(await c.supabase.from('flowcharts').select('id').eq('org_id', c.org.id).eq('id', id).maybeSingle())
  if (!chart) throw new HttpError(404, 'No such flowchart.')
  return { c, id }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, id } = await load(p)
  const rows = must(await c.supabase.from('flowchart_controls').select('control_id, rcm_controls(control_ref, name, key_control)').eq('flowchart_id', id))
  return ok({ controls: rows })
})

export const PUT = route(async (req: Request, p: P) => {
  const { c, id } = await load(p)
  require_(canEdit(c), 'Readers see approved records only.')
  const { control_ids } = z.object({ control_ids: z.array(z.string().uuid()).max(2000) }).parse(await jsonBody(req))
  must(await c.supabase.from('flowchart_controls').delete().eq('flowchart_id', id))
  const ids = [...new Set(control_ids)]
  if (ids.length) must(await c.supabase.from('flowchart_controls').insert(ids.map(control_id => ({ org_id: c.org.id, flowchart_id: id, control_id }))))
  return ok({ flowchart_id: id, controls: ids.length })
})
