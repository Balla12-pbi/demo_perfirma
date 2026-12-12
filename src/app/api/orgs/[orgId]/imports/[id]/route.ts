// GET     what removing this load would do: per kind of record, how many deleted and how many put back
// DELETE  remove it: put the data back as it was before the load; the load stays in the history, marked removed
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, must, ok, param, route } from '@/lib/api/http'
import { loadHistory } from '@/lib/api/queries'
import { plan, remove, removable } from '@/lib/import/undo'

type P = { params: Promise<{ orgId: string, id: string }> }

async function load (p: P) {
  const { orgId, id } = await p.params
  const c = await orgContext(orgId)
  require_(isSteward(c), 'Removing a load is for the second line or an administrator.')
  param(id, 'load')
  const loads = await loadHistory(c, 'id, kind, created_at, summary, undone_at', 500)
  const meta = loads.find(r => r.id === id)
  if (!meta) throw new HttpError(404, 'No such load.')
  const v = removable(meta, loads)
  if (!v.ok) throw new HttpError(409, v.why!)
  // The copy itself, only for the one load being removed.
  const full = must(await c.supabase.from('imports').select('id, kind, created_at, summary, undone_at, undo').eq('id', id).single()) as any
  return { c, load: full, exact: v.exact }
}

const NAMES: Record<string, string> = { entities: 'entities', people: 'people', fslis: 'FSLIs', processes: 'business processes', accounts: 'accounts',
  fsli_process: 'FSLI–process links', rcm_controls: 'controls', control_scope: 'control coverage lines', it_systems: 'IT systems', reports: 'reports', interfaces: 'interfaces', bots: 'BOTs', automated_controls: 'automated controls', control_people: 'preparers and reviewers', control_dependencies: 'links from controls', scope_cells: 'FSLI × entity in scope', scope_accounts: 'accounts in scope' }

export const GET = route(async (_req: Request, p: P) => {
  const { c, load: l, exact } = await load(p)
  const { steps } = await plan(c, l)
  return ok({ exact, effect: steps.map(s => ({ what: NAMES[s.part.table] ?? s.part.table, deleted: s.del.length, restored: s.put.length })).filter(x => x.deleted || x.restored) })
})

export const DELETE = route(async (_req: Request, p: P) => {
  const { c, load: l } = await load(p)
  const done = await remove(c, l)
  must(await c.supabase.from('imports').update({ undone_at: new Date().toISOString(), undone_by: c.user.id }).eq('id', l.id))
  return ok({ removed: l.id, effect: done })
})
