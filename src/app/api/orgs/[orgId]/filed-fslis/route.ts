// GET   what a filing is checked against: the FSLIs in the matrix, and those already filed
// POST  { filing, names }  add the FSLIs as filed that the second line ticked (the filing itself is read in
//       the browser and never uploaded). Names already there are left as they are.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const [fslis, filed] = await Promise.all([
    c.supabase.from('fslis').select('name').eq('org_id', c.org.id).order('name'),
    c.supabase.from('filed_fslis').select('name').eq('org_id', c.org.id)
  ])
  return ok({ matrix: (must(fslis) ?? []).map((x: any) => x.name), filed: (must(filed) ?? []).map((x: any) => x.name) })
})

const Body = z.object({ filing: z.enum(['10-K', '10-Q', '20-F', 'annual_report']), names: z.array(z.string().trim().min(1).max(300)).min(1).max(300) })

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'The FSLIs as filed are kept by the second line.')
  const { filing, names } = Body.parse(await jsonBody(req))
  const have = new Set((must(await c.supabase.from('filed_fslis').select('name').eq('org_id', c.org.id)) ?? []).map((x: any) => x.name.toLowerCase()))
  const add = [...new Map(names.filter(n => !have.has(n.toLowerCase())).map(n => [n.toLowerCase(), n])).values()]
  if (add.length) must(await c.supabase.from('filed_fslis').insert(add.map(name => ({ org_id: c.org.id, name, filing }))))
  return ok({ added: add.length, skipped: names.length - add.length })
})
