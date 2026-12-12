// What the first-line view needs: the person, the controls they own, prepare or
// review, their team's controls, and what they have asked the second line.
import { cache } from 'react'
import { fiscalYear, type Ctx } from './context'
import { loadOrgData } from './data'
import { loadDirectory, teamOf, viewingAs, type DirPerson } from './view'

export type MyControl = {
  id: string, ref: string, name: string, frequency: string | null, key: boolean, process: string | null,
  owner: string | null, ownerId: string | null, role: 'owner' | 'preparer' | 'reviewer' | 'team',
  state: 'confirmed' | 'waiting' | 'disputed', workflow: 'none' | 'draft' | 'in_review' | 'approved' | 'archived',
  reports: { id: string, ref: string, name: string }[], ai: { id: string, ref: string, name: string }[]
}
export type Asked = { id: string, ref: string, subject: string, status: string, created_at: string, about: string }

export const firstLine = cache(async (c: Ctx) => {
  const [d, people] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)), loadDirectory(c)])
  const active = d.controls.filter(x => x.status === 'active')
  const owners = new Set(active.map(x => x.owner_person_id).filter(Boolean) as string[])
  const who = await viewingAs(c, people, owners)
  const me = who.person
  const team = me ? new Set(teamOf(people, me.id)) : new Set<string>()
  const P = new Map(people.map(p => [p.id, p]))
  const roleOf = (ctl: (typeof active)[number]): MyControl['role'] | null => {
    if (!me) return null
    if (ctl.owner_person_id === me.id) return 'owner'
    const cp = (d.controlPeople ?? []).filter(x => x.control_id === ctl.id && x.person_id === me.id)
    if (cp.some(x => x.role === 'preparer')) return 'preparer'
    if (cp.some(x => x.role === 'reviewer')) return 'reviewer'
    if (ctl.owner_person_id && team.has(ctl.owner_person_id)) return 'team'
    return null
  }
  const proc = new Map(d.processes.map(p => [p.id, p.name]))
  const rep = new Map(d.reports.map(r => [r.id, r])); const ai = new Map(d.aiUses.map(a => [a.id, a]))
  const controls: MyControl[] = active.flatMap(ctl => {
    const role = roleOf(ctl); if (!role) return []
    const wf = d.workflows.find(w => w.control_id === ctl.id)
    const deps = d.dependencies.filter(x => x.control_id === ctl.id)
    return [{
      id: ctl.id, ref: ctl.control_ref, name: ctl.name, frequency: ctl.frequency ?? null, key: !!ctl.key_control, process: (ctl.process_id && proc.get(ctl.process_id)) || null,
      owner: ctl.owner_person_id ? P.get(ctl.owner_person_id)?.name ?? null : null, ownerId: ctl.owner_person_id, role,
      state: ctl.ownership_disputed_at ? 'disputed' : ctl.confirmed_at ? 'confirmed' : 'waiting', workflow: wf ? wf.status : 'none',
      reports: deps.filter(x => x.kind === 'report').map(x => rep.get(x.target_id)).filter(Boolean).map(r => ({ id: r!.id, ref: r!.ref, name: r!.name })),
      ai: deps.filter(x => x.kind === 'ai_use').map(x => ai.get(x.target_id)).filter(Boolean).map(a => ({ id: a!.id, ref: a!.ref, name: a!.name }))
    }]
  })
  // What has been asked about these controls: changes reported, reports and AI asked for.
  const ids = controls.map(x => x.id)
  const threads = ids.length ? ((await c.supabase.from('threads').select('id, ref, subject, status, created_at, about_id').eq('org_id', c.org.id).eq('about_kind', 'control').in('about_id', ids.slice(0, 500)).order('created_at', { ascending: false }).limit(50)).data ?? []) as any[] : []
  // And the consultations the user sent themselves, about anything.
  const own = who.isMe ? ((await c.supabase.from('threads').select('id, ref, subject, status, created_at, about_id').eq('org_id', c.org.id).eq('created_by', c.user.id).order('created_at', { ascending: false }).limit(50)).data ?? []) as any[] : []
  const all = [...threads, ...own.filter(o => !threads.some(t => t.id === o.id))].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50)
  const asked: Asked[] = all.map(t => ({ id: t.id, ref: t.ref, subject: t.subject, status: t.status, created_at: t.created_at, about: controls.find(x => x.id === t.about_id)?.ref ?? 'General' }))
  const choices: Pick<DirPerson, 'id' | 'name' | 'team'>[] = who.canChoose ? people.filter(p => owners.has(p.id)).sort((a, b) => a.name.localeCompare(b.name)).map(p => ({ id: p.id, name: p.name, team: p.team })) : []
  return { data: d, people, me, isMe: who.isMe, canChoose: who.canChoose, choices, controls, asked }
})

/** Whether the first-line view may show this control: one the person owns, prepares, reviews, or their team owns. */
export async function mineOrTeam (c: Ctx, controlId: string) {
  const f = await firstLine(c)
  return f.controls.some(x => x.id === controlId)
}
