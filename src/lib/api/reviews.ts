// What is waiting on whom across the IT dependencies, for the queue and for one record.
import type { Ctx } from './context'
import { must } from './http'
import { allRows } from './queries'
import { groupBy, indexBy, k } from '@/lib/domain/lookup'
import { mayActFor, REVIEW_KINDS, stageOf, STAGES, type ReviewKind, type Stage } from '@/lib/domain/review'

const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const kinds = Object.keys(REVIEW_KINDS) as ReviewKind[]

export async function loadQueue (c: Ctx) {
  // One round of reads: everything the queue needs, in parallel.
  const [records, reviews, deps, people, controls, threads, runs, controlPeople] = await Promise.all([
    Promise.all(kinds.map(k => allRows<any>(c, REVIEW_KINDS[k].table, REVIEW_KINDS[k].hasName ? 'id, ref, name, status' : 'id, ref, status'))),
    allRows<any>(c, 'it_reviews', 'kind, target_id, it_owner_person_id, it_confirmed_at, compliance_confirmed_at, business_owner_person_id, business_confirmed_at'),
    allRows<any>(c, 'control_dependencies', 'kind, target_id, owner_status'),
    allRows<any>(c, 'people', 'id, full_name, email, active'),
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, owner_person_id, owner_ref, confirmed_at, ownership_disputed_at, status'),
    allRows<any>(c, 'threads', 'id, ref, subject, about_kind, about_id, asked_person_id, status, external_ref, created_at', q => q.eq('status', 'open')),
    allRows<any>(c, 'control_runs', 'id, control_id, period, due_on, status, prepared_by', q => q.in('status', ['open', 'prepared'])),
    allRows<any>(c, 'control_people', 'control_id, role, person_id')])
  // Looked up once, not searched again for every record.
  const peopleById = indexBy(people, p => p.id)
  const reviewOf = indexBy(reviews, x => k(x.kind, x.target_id))
  const depsOf = groupBy(deps, d => k(d.kind, d.target_id))
  const controlById = indexBy(controls, x => x.id)
  const namedAs = groupBy(controlPeople, p => k(p.control_id, p.role))
  const me = people.find(p => lc(p.email) === lc(c.user.email))
  const name = (id: string | null) => (id ? peopleById.get(id)?.full_name : null) ?? null
  const steward = c.role === 'second_line' || c.role === 'admin'
  const items = kinds.flatMap((kind, i) => records[i].map((r: any) => {
    const review = reviewOf.get(k(kind, r.id))
    const mine = depsOf.get(k(kind, r.id)) ?? []
    const stage: Stage = stageOf(r.status, { confirmed: mine.filter(d => d.owner_status === 'confirmed').length, total: mine.length }, review, kind)
    const owner = review?.it_owner_person_id ?? null
    return { kind, id: r.id, ref: r.ref, name: r.name ?? r.ref, status: r.status, stage, it_owner_person_id: owner, it_owner: name(owner), controls: mine.length, resource: REVIEW_KINDS[kind].resource, label: REVIEW_KINDS[kind].label,
      // A system is confirmed as a conversation, one part per person.
      confirm_href: kind === 'system' && stage !== 'waiting_owner' && stage !== 'validated' ? `/it-systems/${r.id}/confirm` : null,
      mine: stage === 'waiting_it' ? !!me && owner === me.id : stage === 'waiting_business' ? !!me && review?.business_owner_person_id === me.id : (stage === 'waiting_allocation' || stage === 'waiting_compliance') && steward }
  })).filter(x => x.stage !== 'retired')
  const live = controls.filter(x => x.status === 'active')
  const toConfirm = live.filter(x => !x.confirmed_at).map(x => ({ id: x.id, ref: x.control_ref, name: x.name, owner: name(x.owner_person_id) ?? x.owner_ref ?? null, disputed: !!x.ownership_disputed_at,
    mine: me ? x.owner_person_id === me.id : false }))
  // Runs: mine to prepare when I own the control or am a named preparer; mine to review when I am a named reviewer, or compliance.
  const today = new Date().toISOString().slice(0, 10)
  const named = (ctl: string, role: string) => (namedAs.get(k(ctl, role)) ?? []).map(p => p.person_id)
  const runRows = runs.map(r => { const ctl = controlById.get(r.control_id)
    const prep = !!me && (ctl?.owner_person_id === me.id || named(r.control_id, 'preparer').includes(me.id))
    const rev = (!!me && named(r.control_id, 'reviewer').includes(me.id)) || steward
    return { id: r.id, period: r.period, due_on: r.due_on, status: r.status, ref: ctl?.control_ref ?? '?', name: ctl?.name ?? '', late: r.status === 'open' && !!r.due_on && r.due_on < today,
      mine: r.status === 'open' ? prep : rev && r.prepared_by !== c.user.id } })
  const counts = Object.fromEntries(STAGES.map(s => [s, 0])) as Record<Stage, number>
  for (const x of items) counts[x.stage] = (counts[x.stage] ?? 0) + 1
  return {
    runs: runRows.filter(r => r.mine).sort((a, b) => (a.due_on ?? '9').localeCompare(b.due_on ?? '9')).slice(0, 200),
    counts,
    controls: { total: live.length, to_confirm: toConfirm }, items,
    threads: threads.map(t => ({ ...t, asked: name(t.asked_person_id) ?? 'Compliance', mine: t.asked_person_id ? !!me && t.asked_person_id === me.id : steward })),
    people: people.filter(p => p.active).map(p => ({ id: p.id, name: p.full_name })), can_allocate: steward, me: me?.id ?? null
  }
}

/** One record's three parts. */
export async function loadReview (c: Ctx, kind: ReviewKind, id: string) {
  const K = REVIEW_KINDS[kind]
  const row = must(await c.supabase.from(K.table).select('*').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as any
  if (!row) return null
  const [review, links, people] = await Promise.all([
    c.supabase.from('it_reviews').select('*').eq('org_id', c.org.id).eq('kind', kind).eq('target_id', id).maybeSingle().then(must) as Promise<any>,
    allRows<any>(c, 'control_dependencies', 'control_id, owner_status, how_used, owner_confirmed_at, confirmed_by_workflow', q => q.eq('kind', kind).eq('target_id', id)),
    allRows<any>(c, 'people', 'id, full_name, email, active')])
  const ids = links.map(l => l.control_id)
  const [controls, flows] = ids.length ? await Promise.all([
    c.supabase.from('rcm_controls').select('id, control_ref, name').eq('org_id', c.org.id).in('id', ids).then(r => (must(r) ?? []) as any[]),
    // A control's workflow covers this record when it lists it among the things checked. Unreadable: no note.
    c.supabase.from('control_workflows').select('control_id, status, content').eq('org_id', c.org.id).in('control_id', ids).then(r => (r.error ? [] : r.data ?? []) as any[])]) : [[], []]
  const covered = new Map<string, string>(flows.filter(w => Array.isArray(w.content?.checked) && w.content.checked.some((x: any) => x?.kind === kind && x?.target_id === id)).map(w => [w.control_id, w.status]))
  const owner = review?.it_owner_person_id ? people.find(p => p.id === review.it_owner_person_id) : undefined
  const stage = stageOf(row.status, { confirmed: links.filter(l => l.owner_status === 'confirmed').length, total: links.length }, review, kind)
  const steward = c.role === 'second_line' || c.role === 'admin'
  const byId = indexBy(controls, x => x.id)
  return {
    kind, label: K.label, stage, review, status: row.status, it_owner: owner?.full_name ?? null, suggested_owner: row.relationship_owner_person_id ?? row.owner_person_id ?? row.it_owner_person_id ?? null,
    owner_part: links.map(l => { const x = byId.get(l.control_id); return { control_id: l.control_id, ref: x?.control_ref ?? '?', name: x?.name ?? '', status: l.owner_status, how_used: l.how_used, confirmed_at: l.owner_confirmed_at, by_workflow: !!l.confirmed_by_workflow, workflow: covered.get(l.control_id) ?? null } }),
    people: people.filter(p => p.active).map(p => ({ id: p.id, name: p.full_name })),
    can_allocate: steward && row.status !== 'approved',
    can_it: row.status !== 'approved' && row.status !== 'archived' && !!owner && mayActFor(c.role, c.user.email, owner.email),
    can_compliance: steward && row.status === 'in_review' && !!review?.it_confirmed_at
  }
}
