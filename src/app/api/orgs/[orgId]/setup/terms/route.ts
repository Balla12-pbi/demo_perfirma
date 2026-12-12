// POST { terms, approved }  keep the agreed terms, with the other names the 2nd line approved for them,
//      so the next file is read the same way. The business processes among them become master data.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'

const Type = z.enum(['process', 'fsli', 'segment', 'region']); const Word = z.string().trim().min(1).max(300)
const Body = z.object({ terms: z.array(z.object({ type: Type, term: Word, aliases: z.array(Word).max(100) })).max(2000), approved: z.array(z.object({ type: Type, from: Word, to: Word })).max(2000) })
const lc = (v: string) => v.trim().toLowerCase()

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'The agreed terms are kept by the second line or an administrator.')
  const b = Body.parse(await jsonBody(req))
  const org_id = c.org.id
  // Every term agreed, and every term something was changed to.
  const terms = new Map(b.terms.map(t => [t.type + lc(t.term), { ...t, aliases: [...t.aliases] }]))
  for (const a of b.approved) { const k = a.type + lc(a.to); const t = terms.get(k) ?? { type: a.type, term: a.to, aliases: [] }
    if (!t.aliases.some(x => lc(x) === lc(a.from))) t.aliases.push(a.from); terms.set(k, t) }
  const have = new Set((await allRows<{ name: string }>(c, 'processes', 'id, name')).map(x => lc(x.name)))
  const add = [...terms.values()].filter(t => t.type === 'process' && !have.has(lc(t.term))).map(t => ({ org_id, name: t.term }))
  if (add.length) must(await c.supabase.from('processes').upsert(add, { onConflict: 'org_id,name', ignoreDuplicates: true }))
  const was = await c.supabase.from('taxonomy_terms').select('type, term, aliases').eq('org_id', org_id).limit(5000)
  if (was.error) return ok({ kept: false, processes: add.length })
  const old = new Map((was.data as any[]).map(t => [t.type + lc(t.term), t]))
  const rows = [...terms].map(([k, t]) => { const o = old.get(k); return { org_id, type: t.type, term: o?.term ?? t.term, aliases: [...new Set([...(o?.aliases ?? []), ...t.aliases])].slice(0, 200), approved_by: c.user.id, approved_at: new Date().toISOString() } })
  if (rows.length) must(await c.supabase.from('taxonomy_terms').upsert(rows, { onConflict: 'org_id,type,term' }))
  return ok({ kept: true, terms: rows.length, processes: add.length })
})
