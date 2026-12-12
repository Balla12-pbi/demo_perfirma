import Link from 'next/link'
import { isSteward, orgContext } from '@/lib/api/context'
import { allRows, rowsWhereIn } from '@/lib/api/queries'
import { currentView, viewingAs, type DirPerson } from '@/lib/api/view'
import { occurrences, type CalControl, type CalRun } from '@/lib/domain/ownerCalendar'
import { OwnerCalendar, type CalPerson } from '@/components/OwnerCalendar'
import { PERFORMANCE_TABS, FirstLineTabs } from '@/components/FirstLineTabs'

// When controls are due: a 1st-line page. A control owner sees their own controls and,
// if they manage anyone, their direct reports'. Compliance sees it through "See it as"
// in the first-line view, or picks any manager's team in the second-line view (?manager=).
export default async function Due ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ manager?: string, year?: string }> }) {
  const { orgId } = await params
  const sp = await searchParams
  const c = await orgContext(orgId)
  const first = (await currentView(c)) === 'first'
  const today = new Date().toISOString().slice(0, 10)
  const y = Number(sp.year); const year = Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : +today.slice(0, 4)

  const [rows, controls] = await Promise.all([
    allRows<any>(c, 'people', 'id, employee_id, email, full_name, title, team, manager_employee_id, active'),
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, frequency, key_control, owner_person_id', q => q.eq('status', 'active'))
  ])
  const byEmp = new Map(rows.filter(p => p.employee_id).map(p => [p.employee_id, p.id]))
  const people: DirPerson[] = rows.map(p => ({ id: p.id, employee_id: p.employee_id, name: p.full_name, email: p.email, title: p.title, team: p.team,
    manager: (p.manager_employee_id && byEmp.get(p.manager_employee_id)) || null, active: p.active !== false }))
  const P = new Map(people.map(p => [p.id, p]))
  const reportsOf = new Map<string, string[]>()
  for (const p of people) if (p.manager && p.manager !== p.id && p.active) reportsOf.set(p.manager, [...(reportsOf.get(p.manager) ?? []), p.id])
  const owners = new Set(controls.map(x => x.owner_person_id).filter(Boolean) as string[])
  const owns = (id: string) => controls.filter(x => x.owner_person_id === id).length
  const teamOwns = (id: string) => [id, ...(reportsOf.get(id) ?? [])].reduce((a, p) => a + owns(p), 0)

  let lead: string | null = null; let isMe = false
  let managers: { id: string, name: string, reports: number, controls: number }[] = []
  if (first) {
    // The person whose first-line view this is: the user, or whoever compliance is seeing it as.
    const who = await viewingAs(c, people, owners)
    lead = who.person?.id ?? null; isMe = who.isMe
  } else {
    managers = [...reportsOf.keys()].filter(id => teamOwns(id) > 0)
      .map(id => ({ id, name: P.get(id)?.name ?? 'Someone', reports: reportsOf.get(id)!.length, controls: teamOwns(id) })).sort((a, b) => a.name.localeCompare(b.name))
    const me = people.find(p => p.email && c.user.email && p.email.toLowerCase() === c.user.email.toLowerCase())?.id
    lead = (managers.find(m => m.id === sp.manager) ?? managers.find(m => m.id === me) ?? [...managers].sort((a, b) => b.controls - a.controls)[0])?.id ?? null
  }

  const crumbs = <nav aria-label="Breadcrumb" className="small">{first
    ? <FirstLineTabs orgId={orgId} tabs={PERFORMANCE_TABS} on="/due" />
    : <><Link href={`/app/${orgId}`}>Home</Link> / <Link href={`/app/${orgId}/controls`}>Controls</Link> / <Link href={`/app/${orgId}/controls/owners`}>Control owners</Link> / <b>Upcoming deadlines</b></>}</nav>
  if (!lead) return <div className="stack">{crumbs}<h1>Upcoming deadlines</h1>
    <p className="notice">{first
      ? (isSteward(c) ? 'You are not in the directory. Choose a control owner under “See it as” on the home page to see their page.' : 'Your email is not in the company directory yet, so no controls are linked to you. Ask the second line to add you.')
      : 'No one with direct reports owns a control yet. Load people with their managers, and controls with their owners, to see a team here.'}</p></div>

  const ids = [lead, ...(reportsOf.get(lead) ?? [])]
  const team: CalPerson[] = ids.map(id => ({ id, name: P.get(id)?.name ?? 'Someone', role: P.get(id)?.title ?? null, manager: id === lead }))
  const mine: CalControl[] = controls.filter(x => ids.includes(x.owner_person_id))
    .map(x => ({ id: x.id, ref: x.control_ref, name: x.name, frequency: x.frequency, key: !!x.key_control, owner: x.owner_person_id }))
  const runs = await rowsWhereIn<CalRun>(c, 'control_runs', 'id, control_id, period, due_on, status, prepared_at', 'control_id', mine.map(x => x.id))
  const occ = occurrences(mine, runs, year, c.org.fiscal_year_end_month || 12, today)

  return (
    <div className="stack">
      {crumbs}
      <OwnerCalendar orgId={orgId} managers={managers} managerId={lead} team={team} controls={mine} occ={occ} year={year} today={today} firstLine={first} isMe={isMe} />
    </div>
  )
}
