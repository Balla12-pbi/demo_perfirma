// The shared handling behind /api/orgs/:orgId/r/:resource — one set of
// routes for every inventory in every centre.
import { canEdit, isSteward, orgContext, require_, requireCentre, type Ctx } from './context'
import { HttpError } from './http'
import { resource as find, type Resource } from '@/lib/domain/resources'
import { GraphSchema } from '@/lib/domain/flowchart'

export async function resourceContext (orgId: string, key: string): Promise<{ c: Ctx, r: Resource }> {
  const r = find(key)
  if (!r) throw new HttpError(404, 'No such inventory.')
  const c = await orgContext(orgId)
  requireCentre(c, r.centre)
  return { c, r }
}

export function requireWrite (c: Ctx, r: Resource) {
  if (r.write === 'steward') require_(isSteward(c), `${r.label} is kept by the second line or an administrator.`)
  else require_(canEdit(c), 'Readers see approved records only.')
}

/** Checks a field's own type cannot express: a flowchart's drawing must hang together. */
export function validateExtra (r: Resource, values: Record<string, unknown>) {
  if (r.key === 'flowcharts' && values.graph !== undefined) {
    const g = GraphSchema.safeParse(values.graph)
    if (!g.success) throw new HttpError(400, 'The flowchart does not hang together: ' + g.error.issues.map(i => i.message).slice(0, 3).join(' '))
    values.graph = g.data
  }
  return values
}

/** Escape a search term for a PostgREST ilike filter. */
export const likeTerm = (q: string) => '%' + q.replace(/[%_\\,()*]/g, ' ').trim().slice(0, 100) + '%'
