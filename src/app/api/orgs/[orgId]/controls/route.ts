// GET     what clearing all controls would take with it, counted
// DELETE  clear every control in the RCM (typed confirmation); what hangs on a
//         control goes with it, links to it are emptied. Recorded in the load
//         history, and cannot be undone: reload the RCM extract to start again.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { countRows } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }
const CONFIRM = 'CLEAR'

async function ctx (p: P) {
  const { orgId } = await p.params
  const c = await orgContext(orgId)
  require_(isSteward(c), 'Clearing the controls is for the second line or an administrator.')
  return c
}

// Deleted with the controls (cascade), then emptied (the link is set to nothing).
const GOES = [['control_scope', 'control coverage lines'], ['control_workflows', 'control workflows'], ['flowchart_controls', 'flowchart links'], ['control_dependencies', 'IT and other dependencies'], ['control_people', 'preparers and reviewers'], ['automated_controls', 'automated controls']] as const
const UNLINKED = [['interfaces', 'interfaces'], ['cuecs', 'CUECs'], ['risk_assessments', 'risk assessments']] as const

export const GET = route(async (_req: Request, p: P) => {
  const c = await ctx(p)
  const [controls, goes, unlinked] = await Promise.all([
    countRows(c, 'rcm_controls'),
    Promise.all(GOES.map(async ([t, what]) => ({ what, n: await countRows(c, t) }))),
    Promise.all(UNLINKED.map(async ([t, what]) => ({ what, n: await countRows(c, t, t === 'risk_assessments' ? 'trigger_control_id' : 'control_id') })))
  ])
  return ok({ controls, goes: goes.filter(x => x.n), unlinked: unlinked.filter(x => x.n), confirm: CONFIRM })
})

export const DELETE = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  const body = z.object({ confirm: z.string() }).parse(await jsonBody(req))
  if (body.confirm.trim() !== CONFIRM) throw new HttpError(400, `Type ${CONFIRM} to clear all controls.`)
  const r = await c.supabase.from('rcm_controls').delete({ count: 'exact' }).eq('org_id', c.org.id)
  must(r)
  const removed = r.count ?? 0
  // In the load history, so the RCM's story shows the clear-out; earlier RCM loads can no longer be removed.
  must(await c.supabase.from('imports').insert({ org_id: c.org.id, kind: 'rcm', file_name: 'All controls cleared', rows_in: 0,
    summary: { added: 0, changed: 0, removed, cleared: true }, changes: [], created_by: c.user.id, undo: null }))
  return ok({ removed })
})
