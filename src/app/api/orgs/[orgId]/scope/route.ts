// GET   ?fy=2026                     the year's scope: cells (entity × FSLI), accounts, and its approval
// PUT   { fy, cells, accounts }      replace the year's selection (second line); sends the year back to draft
// POST  { fy, action }               submit | approve | reject | reopen the year's scope
import { z } from 'zod'
import { fiscalYear, isSteward, orgContext, require_, requireCentre } from '@/lib/api/context'
import { FiscalYear as FY, HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { check, TARGET, type Action } from '@/lib/domain/workflow'
import { replaceScope } from '@/lib/api/scope'

type P = { params: Promise<{ orgId: string }> }

async function ctx (p: P) {
  const c = await orgContext((await p.params).orgId)
  requireCentre(c, 'scope_risk')
  return c
}

async function year (c: Awaited<ReturnType<typeof ctx>>, fy: number) {
  const existing = must(await c.supabase.from('scope_years').select('status, prepared_by, approved_by, approved_at, sod_waived, review_note')
    .eq('org_id', c.org.id).eq('fiscal_year', fy).maybeSingle())
  return existing as any
}

export const GET = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  const fy = FY.parse(new URL(req.url).searchParams.get('fy') ?? fiscalYear(c.org.fiscal_year_end_month))
  const [cells, accounts, y] = await Promise.all([
    c.supabase.from('scope_cells').select('entity_id, fsli_id').eq('org_id', c.org.id).eq('fiscal_year', fy).then(must),
    c.supabase.from('scope_accounts').select('account_id').eq('org_id', c.org.id).eq('fiscal_year', fy).then(must),
    year(c, fy)
  ])
  return ok({ fiscal_year: fy, cells, accounts: (accounts ?? []).map((a: any) => a.account_id), approval: y ?? { status: 'draft' } })
})

export const PUT = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  require_(isSteward(c), 'The scope is set by the second line or an administrator.')
  const body = z.object({
    fy: FY,
    cells: z.array(z.object({ entity_id: z.string().uuid(), fsli_id: z.string().uuid() })).max(20000),
    accounts: z.array(z.string().uuid()).max(20000).default([])
  }).parse(await jsonBody(req, 4 * 1024 * 1024))
  await replaceScope(c, body.fy, body.cells, body.accounts)
  return ok({ fiscal_year: body.fy, cells: body.cells.length, accounts: body.accounts.length })
})

export const POST = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  const { fy, action, note } = z.object({ fy: FY, action: z.enum(['submit', 'approve', 'reject', 'reopen']), note: z.string().trim().max(2000).optional() }).parse(await jsonBody(req))
  let y = await year(c, fy)
  if (!y) { must(await c.supabase.from('scope_years').insert({ org_id: c.org.id, fiscal_year: fy })); y = { status: 'draft', prepared_by: null } }
  const verdict = check(action as Action, y, { id: c.user.id, role: c.role }, c.org.sod_mode)
  if (!verdict.ok) throw new HttpError(400, verdict.why!)
  if (action === 'reject' && !note) throw new HttpError(400, 'Say why it is being sent back.')
  const updated = must(await c.supabase.from('scope_years').update({ status: TARGET[action as Action], review_note: note ?? null })
    .eq('org_id', c.org.id).eq('fiscal_year', fy).select('status, prepared_by, approved_by, approved_at, sod_waived, review_note').single())
  return ok({ fiscal_year: fy, approval: updated })
})
