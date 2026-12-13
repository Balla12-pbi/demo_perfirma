// User access management: who can sign in and with what role, matched to the directory, and the
// access review: people with work in Perfirma but no access, access held by people outside the
// directory or with nothing to do, owners whose role cannot confirm, invitations left waiting, and
// the administrators the company depends on. Pure, so it can be tested without a page.

export type Role = 'reader' | 'preparer' | 'second_line' | 'admin'
export const ROLE_LABEL: Record<Role, string> = { reader: 'Reader', preparer: 'Preparer', second_line: '2nd line', admin: 'Administrator' }
export const ROLES: Role[] = ['reader', 'preparer', 'second_line', 'admin']

/**
 * What each role can do, as the platform enforces it, and over which records: nobody is limited to their
 * team's records; ownership limits only who confirms a control. The Governance Centre and Analytics & Strategy
 * are for the 2nd line and administrators.
 */
export const CAN: { what: string, roles: Partial<Record<Role, string>> }[] = [
  { what: 'Open the Documentation Centre and the Control Execution Centre', roles: { reader: 'Approved records', preparer: 'All records', second_line: 'All records', admin: 'All records' } },
  { what: 'Open the Governance Centre: monitoring, master data, user access, communication, consultations, logs', roles: { second_line: 'Yes', admin: 'Yes' } },
  { what: 'Open Analytics & Strategy', roles: { second_line: 'Yes', admin: 'Yes' } },
  { what: 'Confirm a control: that it is theirs and how it is done', roles: { preparer: 'Controls they own', second_line: 'Any, for the owner', admin: 'Any, for the owner' } },
  { what: 'Prepare records, record control runs, sign off a flowchart lane', roles: { preparer: 'Any record', second_line: 'Any record', admin: 'Any record' } },
  { what: 'Ask questions and report changes on a record', roles: { preparer: 'Any record', second_line: 'Any record', admin: 'Any record' } },
  { what: 'Approve or send back records', roles: { second_line: 'Prepared by someone else', admin: 'Prepared by someone else' } },
  { what: 'Load master data and the RCM, run integrity checks, send messages', roles: { second_line: 'Yes', admin: 'Yes' } },
  { what: 'Invite people, change roles, switch add-ons on, set segregation of duties', roles: { admin: 'Yes' } }
]

export type AccessFinding = 'no_access' | 'cannot_confirm' | 'not_in_directory' | 'left' | 'idle_invite' | 'one_admin' | 'sod_waived'
export const FINDING_LABEL: Record<AccessFinding, string> = {
  no_access: 'Has work to do, but no access', cannot_confirm: 'Owns controls, but as a reader cannot confirm them', not_in_directory: 'Has access, but is not in the directory',
  left: 'Has access, but is marked as left in the directory', idle_invite: 'Invited over 30 days ago, never signed in', one_admin: 'Only one administrator',
  sod_waived: 'Segregation of duties is waived for the administrator'
}
export const FINDING_TONE: Record<AccessFinding, 'bad' | 'warn'> = { no_access: 'bad', cannot_confirm: 'bad', not_in_directory: 'warn', left: 'bad', idle_invite: 'warn', one_admin: 'warn', sod_waived: 'warn' }

export type AccessRow = { kind: 'member' | 'invite' | 'person', id: string, name: string, email: string, role: Role | null, since: string | null, team: string | null,
  owns: number, performs: number, findings: AccessFinding[] }

type Data = {
  members: { user_id: string, role: Role, email?: string | null, full_name?: string | null, created_at?: string | null }[]
  invitations: { id: string, email: string, role: Role, created_at?: string | null }[]
  people: { id: string, email?: string | null, full_name?: string | null, active?: boolean | null, team?: string | null }[]
  controls: { id: string, owner_person_id?: string | null, status?: string | null }[]
  controlPeople: { control_id: string, person_id?: string | null }[]
  sodMode: string
}
const e = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()

export function accessReview (d: Data, today: string) {
  const live = new Set(d.controls.filter(c => c.status !== 'removed').map(c => c.id))
  const owns = new Map<string, number>(); const performs = new Map<string, Set<string>>()
  for (const c of d.controls) if (live.has(c.id) && c.owner_person_id) owns.set(c.owner_person_id, (owns.get(c.owner_person_id) ?? 0) + 1)
  for (const p of d.controlPeople) if (p.person_id && live.has(p.control_id)) { const s = performs.get(p.person_id) ?? new Set(); s.add(p.control_id); performs.set(p.person_id, s) }
  const byEmail = new Map(d.people.filter(p => e(p.email)).map(p => [e(p.email), p]))
  const memberEmails = new Set(d.members.map(m => e(m.email))); const inviteEmails = new Set(d.invitations.map(i => e(i.email)))
  const monthAgo = new Date(Date.parse(today + 'T00:00:00Z') - 30 * 864e5).toISOString().slice(0, 10)
  const work = (pid?: string) => pid ? { owns: owns.get(pid) ?? 0, performs: performs.get(pid)?.size ?? 0 } : { owns: 0, performs: 0 }

  const rows: AccessRow[] = []
  for (const m of d.members) {
    const p = byEmail.get(e(m.email)); const w = work(p?.id); const f: AccessFinding[] = []
    if (!p) f.push('not_in_directory'); else if (p.active === false) f.push('left')
    if (m.role === 'reader' && w.owns + w.performs) f.push('cannot_confirm')
    rows.push({ kind: 'member', id: m.user_id, name: m.full_name || p?.full_name || m.email || 'Unknown', email: m.email ?? '', role: m.role, since: m.created_at?.slice(0, 10) ?? null, team: p?.team ?? null, ...w, findings: f })
  }
  for (const i of d.invitations) {
    const p = byEmail.get(e(i.email)); const w = work(p?.id); const f: AccessFinding[] = []
    if ((i.created_at ?? '').slice(0, 10) && (i.created_at ?? '').slice(0, 10) < monthAgo) f.push('idle_invite')
    if (i.role === 'reader' && w.owns + w.performs) f.push('cannot_confirm')
    rows.push({ kind: 'invite', id: i.id, name: p?.full_name || i.email, email: i.email, role: i.role, since: i.created_at?.slice(0, 10) ?? null, team: p?.team ?? null, ...w, findings: f })
  }
  // People in the directory with work in Perfirma but no way in.
  for (const p of d.people) {
    if (p.active === false || (e(p.email) && (memberEmails.has(e(p.email)) || inviteEmails.has(e(p.email))))) continue
    const w = work(p.id); if (!w.owns && !w.performs) continue
    rows.push({ kind: 'person', id: p.id, name: p.full_name || p.email || 'Unknown', email: p.email ?? '', role: null, since: null, team: p.team ?? null, ...w, findings: ['no_access'] })
  }
  const admins = d.members.filter(m => m.role === 'admin').length
  const company: AccessFinding[] = []
  if (admins === 1) company.push('one_admin'); if (d.sodMode === 'single_admin') company.push('sod_waived')
  const order = { member: 0, invite: 1, person: 2 }
  rows.sort((a, b) => Number(!a.findings.length) - Number(!b.findings.length) || order[a.kind] - order[b.kind] || a.name.localeCompare(b.name))
  const byRole = Object.fromEntries(ROLES.map(r => [r, d.members.filter(m => m.role === r).length])) as Record<Role, number>
  return { rows, company, byRole, members: d.members.length, invites: d.invitations.length, noAccess: rows.filter(r => r.kind === 'person').length }
}
