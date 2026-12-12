// GET ?table=&record=&actor=&from=&to=&before=<id>&limit=   the audit log, newest first (read-only).
// Every member sees who did what and when; what changed (the values) is for people who can edit,
// since a reader does not see drafts.
import { canEdit, orgContext } from '@/lib/api/context'
import { must, ok, pageLimit, route } from '@/lib/api/http'
import { displayNames } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }
const DAY = /^\d{4}-\d{2}-\d{2}$/

export const GET = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const u = new URL(req.url).searchParams
  const limit = pageLimit(u)
  const values = canEdit(c)
  let q = c.supabase.from('audit_log').select(values ? 'id, actor_id, action, table_name, record_id, before, after, at' : 'id, actor_id, action, table_name, record_id, at').eq('org_id', c.org.id)
  const table = u.get('table'); if (table && /^[a-z_]{1,63}$/.test(table)) q = q.eq('table_name', table)
  const record = u.get('record'); if (record && /^[0-9a-f-]{36}$/i.test(record)) q = q.eq('record_id', record)
  const actor = u.get('actor'); if (actor && /^[0-9a-f-]{36}$/i.test(actor)) q = q.eq('actor_id', actor)
  const from = u.get('from'); if (from && DAY.test(from)) q = q.gte('at', from)
  const to = u.get('to'); if (to && DAY.test(to)) q = q.lt('at', new Date(Date.parse(to) + 86400000).toISOString().slice(0, 10))
  const before = Number(u.get('before')); if (before > 0) q = q.lt('id', before)
  const rows = (must(await q.order('id', { ascending: false }).limit(limit)) ?? []) as any[]
  const names = await displayNames(c, rows.map(r => r.actor_id))
  return ok({ entries: rows.map(r => ({ ...r, actor: r.actor_id ? names.get(r.actor_id) ?? 'Someone' : 'Perfirma (automatic)' })), next: rows.length === limit ? rows.at(-1)?.id : null, values })
})
