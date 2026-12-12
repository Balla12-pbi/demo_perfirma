// Which view someone is using: the first line (control owners and their teams)
// or the second line (compliance). It changes what the app shows, not what the
// database allows: row-level security is still the wall.
import { cookies } from 'next/headers'
import { canPreview, isSteward, type Ctx } from './context'

export type View = 'first' | 'second'
export const VIEW_COOKIE = 'pf_view'
export const AS_COOKIE = 'pf_as'

/** The view chosen in the sidebar, or the one that suits the role. */
export async function currentView (c: Ctx): Promise<View> {
  const v = (await cookies()).get(VIEW_COOKIE)?.value
  if (v === 'first' || v === 'second') return v
  return isSteward(c) ? 'second' : 'first'
}

export type DirPerson = { id: string, employee_id: string, name: string, email: string | null, title: string | null, team: string | null, manager: string | null, active: boolean }

/** The directory with the reporting line, which the shared load leaves out. */
export async function loadDirectory (c: Ctx): Promise<DirPerson[]> {
  const rows = ((await c.supabase.from('people').select('id, employee_id, full_name, email, title, team, manager_employee_id, active').eq('org_id', c.org.id).limit(50000)).data ?? []) as any[]
  const byEmp = new Map(rows.map(p => [p.employee_id, p.id]))
  return rows.map(p => ({ id: p.id, employee_id: p.employee_id, name: p.full_name, email: p.email, title: p.title, team: p.team, manager: (p.manager_employee_id && byEmp.get(p.manager_employee_id)) || null, active: p.active }))
}

/** Who the first-line view is for: the person in the directory with the user's email.
 *  The second line may look through anyone's eyes, to check what they see. */
export async function viewingAs (c: Ctx, people: DirPerson[], owners: Set<string>) {
  const me = c.user.email ? people.find(p => p.email && p.email.toLowerCase() === c.user.email!.toLowerCase()) : undefined
  const chosen = canPreview(c) ? (await cookies()).get(AS_COOKIE)?.value : undefined
  const pick = (chosen && people.find(p => p.id === chosen)) || me || (isSteward(c) ? people.find(p => owners.has(p.id)) : undefined)
  return { person: pick ?? null, isMe: !!pick && pick.id === me?.id, canChoose: canPreview(c) }
}

/** Everyone who reports to a person, at any depth. */
export function teamOf (people: DirPerson[], id: string): string[] {
  const kids = new Map<string, string[]>()
  for (const p of people) if (p.manager) kids.set(p.manager, [...(kids.get(p.manager) ?? []), p.id])
  const out: string[] = []; const seen = new Set([id])
  const walk = (x: string) => { for (const k of kids.get(x) ?? []) if (!seen.has(k)) { seen.add(k); out.push(k); walk(k) } }
  walk(id); return out
}

/** Whose view the 1st line's pages are being seen in, for their labels: "2nd line" when the 2nd line is looking. */
export async function lineName (c: Ctx): Promise<'1st line' | '2nd line'> {
  return await currentView(c) === 'second' ? '2nd line' : '1st line'
}
