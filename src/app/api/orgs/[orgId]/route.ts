// GET    the company, your role, its centres
// PATCH  { name?, sod_mode?, fiscal_year_end_month? }  (administrators)
// DELETE { confirm }  the company, for good (administrators)
import { z } from 'zod'
import { fiscalYear, isAdmin, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { CENTRES } from '@/lib/domain/centres'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  return ok({ org: c.org, role: c.role, me: c.user, centres: CENTRES.filter(x => c.centres.includes(x.key)), fiscal_year: fiscalYear(c.org.fiscal_year_end_month) })
})

const Patch = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  sod_mode: z.enum(['enforced', 'single_admin']).optional(),
  fiscal_year_end_month: z.number().int().min(1).max(12).optional()
}).strict()

export const PATCH = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Company settings are for administrators.')
  const body = Patch.parse(await jsonBody(req))
  const org = must(await c.supabase.from('organisations').update(body).eq('id', c.org.id).select('id, name, sod_mode, fiscal_year_end_month').single())
  return ok({ org })
})

// DELETE { confirm: the company's name }  (administrators) — the company and everything in it, for good.
// Its uploaded files go first, while the administrator can still reach them; then the database deletes
// the company and, with it, every record it holds. The audit log keeps the record of the deletion.
export const DELETE = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Deleting the company is for an administrator.')
  const { confirm } = z.object({ confirm: z.string() }).parse(await jsonBody(req))
  if (confirm.trim().toLowerCase() !== c.org.name.trim().toLowerCase()) throw new HttpError(400, `Type the company’s name, ${c.org.name}, to delete it.`)
  // The database checks first (an administrator, the right name, the migration run), before any file goes.
  must(await c.supabase.rpc('delete_company', { p_org: c.org.id, p_name: confirm, p_check: true }))
  const bucket = c.supabase.storage.from('evidence')
  const files: string[] = []
  const walk = async (dir: string, depth = 0): Promise<void> => {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await bucket.list(dir, { limit: 1000, offset })
      if (error || !data?.length) return
      for (const x of data) { const path = `${dir}/${x.name}`; if (x.id) files.push(path); else if (depth < 8) await walk(path, depth + 1) }
      if (data.length < 1000) return
    }
  }
  await walk(c.org.id)
  for (let i = 0; i < files.length; i += 500) { const { error } = await bucket.remove(files.slice(i, i + 500)); if (error) throw new HttpError(502, 'The company’s files could not be removed, so nothing was deleted. Try again.') }
  must(await c.supabase.rpc('delete_company', { p_org: c.org.id, p_name: confirm }))
  return ok({ deleted: c.org.name, files: files.length })
})
