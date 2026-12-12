// What the Consultation centre and the 1st line's Consult page list: every conversation
// with the second line, with what it is about, who asked, and how far it has got.
import type { Ctx } from './context'
import { allRows, displayNames, rowsWhereIn } from './queries'
import type { Item } from '@/lib/domain/consultation'

const TABLE: Record<string, [string, string]> = { system: ['it_systems', 'ref'], report: ['reports', 'ref'], interface: ['interfaces', 'ref'], automated_control: ['automated_controls', 'ref'],
  bot: ['bots', 'ref'], ai_use: ['ai_uses', 'ref'], service_org: ['service_orgs', 'ref'], control: ['rcm_controls', 'control_ref'], process: ['processes', 'name'] }

export type InboxItem = Item & { aboutKind: string, aboutId: string | null, by: string, mine: boolean, assignee: string | null, outcome: string | null }

export async function loadInbox (c: Ctx, only?: { createdBy: string }): Promise<InboxItem[]> {
  const threads = await allRows<any>(c, 'threads', 'id, ref, kind, topic, subject, status, urgent, created_at, closed_at, assigned_to, about_kind, about_id, created_by, outcome',
    only ? q => q.eq('created_by', only.createdBy) : undefined)
  const [posts, names, labels] = await Promise.all([
    rowsWhereIn<any>(c, 'thread_posts', 'thread_id, created_at', 'thread_id', threads.map(t => t.id)),
    displayNames(c, threads.flatMap(t => [t.created_by, t.assigned_to])),
    Promise.all(Object.entries(TABLE).map(async ([kind, [table, col]]) => {
      const ids = threads.filter(t => t.about_kind === kind).map(t => t.about_id)
      return (await rowsWhereIn<any>(c, table, `id, ${col}`, 'id', ids)).map(r => [`${kind}:${r.id}`, r[col] as string] as const)
    })).then(x => new Map(x.flat()))
  ])
  const count = new Map<string, { n: number, last: string }>()
  for (const p of posts) { const v = count.get(p.thread_id) ?? { n: 0, last: '' }; v.n++; if (p.created_at > v.last) v.last = p.created_at; count.set(p.thread_id, v) }
  return threads.map(t => ({ id: t.id, ref: t.ref, kind: t.kind ?? 'question', topic: t.topic ?? null, subject: t.subject, status: t.status, urgent: !!t.urgent, created_at: t.created_at, closed_at: t.closed_at,
    assigned_to: t.assigned_to, assignee: t.assigned_to ? names.get(t.assigned_to) ?? 'Someone' : null, about: t.about_id ? labels.get(`${t.about_kind}:${t.about_id}`) ?? null : null,
    aboutKind: t.about_kind, aboutId: t.about_id, posts: count.get(t.id)?.n ?? 0, lastPost: count.get(t.id)?.last ?? t.created_at,
    by: (t.created_by && names.get(t.created_by)) || 'Someone', mine: t.created_by === c.user.id, outcome: t.outcome ?? null }))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'open' ? -1 : 1) || Number(b.urgent) - Number(a.urgent) || b.lastPost.localeCompare(a.lastPost))
}
