// A control owner's runs and due dates, for their home and Control execution.
import type { Ctx } from './context'
import { rowsWhereIn } from './queries'
import type { firstLine } from './firstLine'
import type { CalControl, CalRun } from '@/lib/domain/ownerCalendar'
import { addDays, monday, onTrack, weekItems } from '@/lib/domain/ownerWeek'

type F = Awaited<ReturnType<typeof firstLine>>
export type OwnRun = CalRun & { reviewed_at: string | null, evidence_url: string | null }

export const ownRuns = (c: Ctx, f: F) => rowsWhereIn<OwnRun>(c, 'control_runs', 'id, control_id, period, due_on, status, prepared_at, reviewed_at, evidence_url', 'control_id', f.controls.map(x => x.id)).catch(e => { console.error('owner runs', c.org.id, e); return [] as OwnRun[] })

export async function ownerWeek (c: Ctx, f: F) {
  const today = new Date().toISOString().slice(0, 10); const me = f.me!
  // A control I prepare or review sits on my row; a team member's on theirs.
  const controls: CalControl[] = f.controls.map(x => ({ id: x.id, ref: x.ref, name: x.name, frequency: x.frequency, key: x.key, owner: x.role === 'team' ? x.ownerId ?? me.id : me.id }))
  const items = weekItems(controls, await ownRuns(c, f), today, c.org.fiscal_year_end_month || 12)
  const ids = [...new Set(controls.map(x => x.owner))].filter(id => id !== me.id)
  const people = [{ id: me.id, name: me.name, me: f.isMe }, ...ids.map(id => ({ id, name: f.people.find(p => p.id === id)?.name ?? 'Someone', me: false })).sort((a, b) => a.name.localeCompare(b.name))]
  const w = monday(today)
  return { items, people, today, dueThisWeek: items.filter(i => i.state === 'due' && i.due >= w && i.due <= addDays(w, 6)).length, track: onTrack(controls, items) }
}
