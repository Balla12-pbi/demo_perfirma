// GET     what clearing all data would remove, counted
// DELETE  clear all of the company's data (typed confirmation, administrators
//         only): master data, every centre's records, integrity exceptions and
//         the load history. The company, its members, settings, messages and
//         the audit log stay. Cannot be undone.
import { z } from 'zod'
import { isAdmin, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { countRows } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }
const CONFIRM = 'CLEAR ALL'

// Children before parents, so nothing is left pointing at a record about to go
// (an emptied link on an approved record would send it back to draft first).
const TABLES: [string, string][] = [
  ['integrity_exceptions', 'integrity exceptions'], ['thread_posts', 'messages on records'], ['threads', 'conversations on records'], ['it_reviews', 'IT and compliance confirmations'], ['control_documents', 'control documents'], ['run_evidence', 'evidence of control runs'], ['control_runs', 'control runs'], ['control_dependencies', 'control dependencies'], ['control_people', 'preparers and reviewers'], ['automated_controls', 'automated controls'], ['bots', 'BOTs'], ['flowchart_controls', 'flowchart links'],
  ['flowchart_signoffs', 'flowchart sign-offs'], ['cuecs', 'CUECs'], ['control_workflows', 'control workflows'], ['control_scope', 'control coverage lines'],
  ['interfaces', 'interfaces'], ['operator_views', 'what operators see of reports and AI'], ['reports', 'reports (IPE)'], ['input_datasets', 'input datasets'], ['ai_uses', 'AI uses'], ['service_orgs', 'service organisations'],
  ['risk_assessments', 'risk assessments'], ['control_regulations', 'links from controls to regulations'], ['regulations', 'your own regulations'], ['rcm_controls', 'controls'], ['it_systems', 'IT systems'], ['flowcharts', 'flowcharts'],
  ['scope_cells', 'FSLI × entity in scope'], ['scope_accounts', 'accounts in scope'], ['scope_years', 'scope approvals'], ['filed_fslis', 'FSLIs as filed'],
  ['fsli_process', 'FSLI–process links'], ['accounts', 'accounts'], ['processes', 'business processes'], ['fslis', 'FSLIs'], ['entities', 'entities'],
  ['people', 'people'], ['imports', 'loads']
]

async function ctx (p: P) {
  const { orgId } = await p.params
  const c = await orgContext(orgId)
  require_(isAdmin(c), 'Clearing all data is for an administrator.')
  return c
}

export const GET = route(async (_req: Request, p: P) => {
  const c = await ctx(p)
  const counts = await Promise.all(TABLES.map(async ([t, what]) => ({ what, n: await countRows(c, t) })))
  return ok({ company: c.org.name, items: counts.filter(x => x.n), confirm: CONFIRM })
})

export const DELETE = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  const body = z.object({ confirm: z.string() }).parse(await jsonBody(req))
  if (body.confirm.trim() !== CONFIRM) throw new HttpError(400, `Type ${CONFIRM} to clear all data.`)
  let removed = 0
  for (const [t] of TABLES) {
    const r = await c.supabase.from(t).delete({ count: 'exact' }).eq('org_id', c.org.id); must(r)
    removed += r.count ?? 0
  }
  // The set-up guide starts again.
  must(await c.supabase.from('organisations').update({ setup_completed_at: null }).eq('id', c.org.id))
  return ok({ removed })
})
