// GET   the set-up plan for the centres this company chose: each step, done or not, and what comes next
// POST  { complete: true }   mark set-up finished (administrators)
import { z } from 'zod'
import { fiscalYear, isAdmin, orgContext, require_ } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { nextSteps, setupPlan } from '@/lib/domain/setup'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const fy = fiscalYear(c.org.fiscal_year_end_month)
  const data = await loadOrgData(c, fy)
  const scope = must(await c.supabase.from('scope_years').select('status').eq('org_id', c.org.id).eq('fiscal_year', fy).maybeSingle()) as { status: string } | null
  const plan = setupPlan(data, `/app/${c.org.id}`, scope?.status === 'approved')
  const org = must(await c.supabase.from('organisations').select('setup_completed_at, centres_confirmed_at').eq('id', c.org.id).single()) as { setup_completed_at: string | null, centres_confirmed_at: string | null }
  return ok({ fiscal_year: fy, steps: plan, next: nextSteps(plan).map(s => s.key), completed_at: org.setup_completed_at, centres_confirmed_at: org.centres_confirmed_at })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Finishing set-up is for administrators.')
  const { complete, centres_confirmed } = z.object({ complete: z.boolean().optional(), centres_confirmed: z.boolean().optional() }).parse(await jsonBody(req))
  const now = new Date().toISOString()
  must(await c.supabase.from('organisations').update({ ...(complete !== undefined ? { setup_completed_at: complete ? now : null } : {}), ...(centres_confirmed !== undefined ? { centres_confirmed_at: centres_confirmed ? now : null } : {}) }).eq('id', c.org.id))
  return ok({ completed: complete, centres_confirmed })
})
