// GET   the company's year-end archives (second line and administrators)
// POST  { fiscal_year }  archive a fiscal year: a frozen copy, kept as it was
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { displayNames } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Year-end archives are for the second line and administrators.')
  const rows = (must(await c.supabase.from('year_archives').select('id, fiscal_year, period_start, period_end, archived_at, archived_by, counts').eq('org_id', c.org.id).order('fiscal_year', { ascending: false })) ?? []) as any[]
  const names = await displayNames(c, rows.map(r => r.archived_by))
  return ok({ archives: rows.map(r => ({ ...r, archived_by: names.get(r.archived_by) ?? 'Someone' })), end_month: c.org.fiscal_year_end_month })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Archiving a year is for the second line or an administrator.')
  const { fiscal_year } = z.object({ fiscal_year: z.number().int().min(2000).max(2100) }).parse(await jsonBody(req))
  const { data, error } = await c.supabase.rpc('archive_year', { p_org: c.org.id, p_year: fiscal_year })
  if (error) throw new HttpError(error.code === '42501' ? 403 : 400, error.message)
  return ok({ id: data })
})
