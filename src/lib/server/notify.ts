// Who hears about what, by email. In the app, everything is in My tasks anyway.
import { createHmac } from 'node:crypto'
import type { Ctx } from '@/lib/api/context'
import { allRows } from '@/lib/api/queries'
import { appUrl, emailConfigured, sendEmail } from './email'

async function enabled (c: Ctx) {
  if (!emailConfigured()) return false
  const { data } = await c.supabase.from('organisations').select('email_notifications').eq('id', c.org.id).maybeSingle()
  return !!data?.email_notifications
}
async function emailsOfUsers (c: Ctx, ids: (string | null | undefined)[]) {
  const want = [...new Set(ids.filter(Boolean))] as string[]
  if (!want.length) return []
  const { data } = await c.supabase.from('profiles').select('user_id, email').in('user_id', want)
  return (data ?? []).map((x: any) => x.email as string)
}
async function complianceEmails (c: Ctx) {
  const m = await allRows<any>(c, 'memberships', 'user_id, role', q => q.in('role', ['second_line', 'admin']))
  return emailsOfUsers(c, m.map(x => x.user_id))
}

/** A question was asked, or answered: tell the others in it. */
export async function notifyThread (c: Ctx, threadId: string, event: 'opened' | 'reply') {
  if (!(await enabled(c))) return
  const { data: t } = await c.supabase.from('threads').select('id, ref, subject, about_kind, about_id, asked_person_id, created_by, reply_token').eq('id', threadId).maybeSingle()
  if (!t) return
  const posts = await allRows<any>(c, 'thread_posts', 'author_id, body, created_at', q => q.eq('thread_id', threadId))
  const last = posts.sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)
  const asked = t.asked_person_id ? (await c.supabase.from('people').select('email').eq('id', t.asked_person_id).maybeSingle()).data?.email : null
  const others = await emailsOfUsers(c, [t.created_by, ...posts.map(p => p.author_id)].filter(id => id !== c.user.id))
  const to = [...(asked ? [asked] : await complianceEmails(c)), ...others].filter(e => e && e.toLowerCase() !== (c.user.email ?? '').toLowerCase())
  const link = appUrl(t.about_kind === 'control' && t.about_id ? `/app/${c.org.id}/control/${t.about_id}` : `/app/${c.org.id}/consultation`)
  await sendEmail({ to, replyToken: t.reply_token, subject: `${event === 'opened' ? 'Question' : 'Reply'} ${t.ref}: ${t.subject}`,
    text: `${last?.body ?? ''}\n\n${process.env.EMAIL_REPLY_DOMAIN ? 'Reply to this email to answer, or open it in Perfirma:' : 'Open it in Perfirma to answer:'} ${link}\n\n${c.org.name} · ${t.ref}` })
}

/** A run was sent back: tell whoever prepared it. */
export async function notifyRunSentBack (c: Ctx, run: { id: string, period: string, prepared_by: string | null }, controlRef: string, note: string) {
  if (!(await enabled(c))) return
  await sendEmail({ to: await emailsOfUsers(c, [run.prepared_by]), subject: `Sent back: ${controlRef} for ${run.period}`,
    text: `${note}\n\nOpen the run: ${appUrl(`/app/${c.org.id}/controls/runs/${run.id}`)}` })
}

/** Reminders for runs due soon or late, to each control's owner and named preparers. */
export async function remindRuns (c: Ctx, period: string, withinDays = 3) {
  if (!(await enabled(c))) return { sent: 0, configured: emailConfigured() }
  const runs = await allRows<any>(c, 'control_runs', 'id, control_id, due_on, status', q => q.eq('period', period).eq('status', 'open'))
  const soon = new Date(Date.now() + withinDays * 864e5).toISOString().slice(0, 10)
  const due = runs.filter(r => r.due_on && r.due_on <= soon)
  if (!due.length) return { sent: 0, configured: true }
  const [controls, people, prep] = await Promise.all([allRows<any>(c, 'rcm_controls', 'id, control_ref, owner_person_id'), allRows<any>(c, 'people', 'id, email'), allRows<any>(c, 'control_people', 'control_id, role, person_id')])
  const byPerson = new Map<string, string[]>()
  for (const r of due) {
    const ctl = controls.find(x => x.id === r.control_id); if (!ctl) continue
    const ids = [ctl.owner_person_id, ...prep.filter(p => p.control_id === r.control_id && p.role === 'preparer').map(p => p.person_id)]
    for (const id of new Set(ids.filter(Boolean))) { const e = people.find(p => p.id === id)?.email; if (e) byPerson.set(e, [...(byPerson.get(e) ?? []), `${ctl.control_ref}, due ${r.due_on}`]) }
  }
  let sent = 0
  for (const [to, lines] of byPerson) sent += await sendEmail({ to: [to], subject: `Controls due for ${period}`, text: `${lines.join('\n')}\n\nOpen them: ${appUrl(`/app/${c.org.id}/tasks`)}` })
  return { sent, configured: true }
}

/** A new question goes to the company's ticketing tool, signed; a ticket number in the answer is kept. */
export async function dispatchTicket (c: Ctx, threadId: string) {
  const { data: target } = await c.supabase.rpc('ticket_target', { p_org: c.org.id })
  const hook = (target ?? [])[0] as { url: string, secret: string | null } | undefined
  if (!hook?.url) return
  const { data: t } = await c.supabase.from('threads').select('id, ref, subject, about_kind, about_id, created_at').eq('id', threadId).maybeSingle()
  if (!t) return
  const body = JSON.stringify({ event: 'question.opened', company: c.org.id, ref: t.ref, subject: t.subject, about: { kind: t.about_kind, id: t.about_id }, url: appUrl(`/app/${c.org.id}/tasks`), opened_at: t.created_at })
  try {
    const res = await fetch(hook.url, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'Content-Type': 'application/json',
      ...(hook.secret ? { 'X-Perfirma-Signature': createHmac('sha256', hook.secret).update(body).digest('hex') } : {}) }, body })
    const answer = await res.json().catch(() => null) as { external_ref?: string, ticket?: string } | null
    const ref = (answer?.external_ref ?? answer?.ticket ?? '').toString().trim().slice(0, 100)
    if (res.ok && ref) await c.supabase.from('threads').update({ external_ref: ref }).eq('id', threadId)
  } catch (e) { console.error('Ticket webhook failed', (e as Error).message) }
}
