// GET    one control: everything from the RCM, what Perfirma suggests, its people and IT links
// PATCH  the control owner confirms: ownership, fields, sensitivity, and the IT dependencies used.
//        Anything named that is not in an inventory is created there as a draft and linked;
//        IT systems are created here, from what the owner confirms and the systems the file named
//        on those dependencies; a confirmed threshold creates a placeholder in the risk assessments.
//        With owner_notes (from the guided flow), what the owner changed in fields the GRC holds,
//        their steps and the guesses they accepted go to the 2nd line as a message.
// POST   { reason }  "This is not my control": compliance is asked to reassign it.
import { z } from 'zod'
import { canEdit, isSteward, orgContext, requireCentre, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { controlDetails } from '@/lib/api/links'
import { allRows } from '@/lib/api/queries'
import { mayActFor } from '@/lib/domain/review'

type P = { params: Promise<{ orgId: string, controlId: string }> }
const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

async function load (p: P) {
  const { orgId, controlId } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'rcm')
  param(controlId, 'control')
  const control = must(await c.supabase.from('rcm_controls').select('*').eq('org_id', c.org.id).eq('id', controlId).maybeSingle()) as any
  if (!control) throw new HttpError(404, 'No such control.')
  return { c, control }
}

/** The named owner, or compliance on their behalf; anyone who prepares while no owner is named. */
async function mayConfirm (c: Awaited<ReturnType<typeof orgContext>>, control: any) {
  if (!canEdit(c)) return false
  if (!control.owner_person_id) return true
  const owner = must(await c.supabase.from('people').select('email').eq('id', control.owner_person_id).maybeSingle()) as any
  return mayActFor(c.role, c.user.email, owner?.email)
}

// Regulations on offer: Perfirma's standard list and the company's own. Empty, not an
// error, where the regulations tables are not there yet.
async function regulationLists (c: Awaited<ReturnType<typeof orgContext>>, controlId: string) {
  const all = await c.supabase.from('regulations').select('id, code, short_name, name, org_id, active').order('short_name')
  if (all.error) return { regulations: [] as { id: string, label: string, own: boolean }[], linked: [] as string[] }
  const links = await c.supabase.from('control_regulations').select('regulation_id').eq('control_id', controlId)
  return { regulations: (all.data ?? []).filter((r: any) => r.active && (r.org_id === null || r.org_id === c.org.id)).map((r: any) => ({ id: r.id, label: r.short_name, name: r.name, own: r.org_id !== null })),
    linked: ((links.data ?? []) as any[]).map(x => x.regulation_id) }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, control } = await load(p)
  const [details, people, wf, risk, entities, accounts, regs, teamRows] = await Promise.all([controlDetails(c, control),
    allRows<any>(c, 'people', 'id, full_name, active, team'),
    c.supabase.from('control_workflows').select('status').eq('control_id', control.id).maybeSingle().then(must),
    allRows<any>(c, 'risk_assessments', 'ref, status', q => q.eq('trigger_control_id', control.id)),
    allRows<any>(c, 'entities', 'segment, business_unit'), allRows<any>(c, 'accounts', 'id, number, name'),
    regulationLists(c, control.id),
    allRows<any>(c, 'rcm_controls', 'team, owner_function')])
  // The signed-in person, as the directory knows them: the guided flow asks them as "me".
  const email = (c.user.email ?? '').trim()
  const me = email ? ((await c.supabase.from('people').select('id, full_name').eq('org_id', c.org.id).ilike('email', email.replace(/[\\%_]/g, m => '\\' + m)).limit(1)).data ?? [])[0] as any : null
  const scope = must(await c.supabase.from('control_scope').select('account_id').eq('control_id', control.id)) as any[]
  const distinct = (a: (string | null)[]) => [...new Set(a.map(x => (x ?? '').trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y))
  // The lists the form's dropdowns offer, all from master data.
  // Teams: the directory's, then those named on other controls (the RCM's owner function, or what owners confirmed),
  // so the list is not empty when the directory has no team column.
  const lists = { teams: distinct([...people.filter(x => x.active).map(x => x.team), ...teamRows.flatMap((x: any) => [x.team, x.owner_function])]), segments: distinct(entities.map(x => x.segment)), business_units: distinct(entities.map(x => x.business_unit)),
    accounts: accounts.map(a => ({ id: a.id, label: `${a.number} ${a.name ?? ''}`.trim() })).sort((x, y) => x.label.localeCompare(y.label)),
    regulations: regs.regulations, linked_regulations: regs.linked, linked_accounts: scope.map(x => x.account_id).filter(Boolean) }
  return ok({ control: { ...control, owner: people.find(x => x.id === control.owner_person_id)?.full_name ?? control.owner_ref }, ...details, lists,
    directory: people.filter(x => x.active).map(x => ({ id: x.id, name: x.full_name, team: x.team })), workflow: wf, risk_assessments: risk, can_edit: await mayConfirm(c, control), can_ask: canEdit(c), is_steward: isSteward(c),
    me: me ? { id: me.id, name: me.full_name } : null })
})

const Names = z.array(z.string().trim().min(1).max(200)).max(50).default([])
const Body = z.object({
  due_by: z.string().trim().max(100).nullable().optional(), uses_threshold: z.boolean(), threshold_note: z.string().trim().max(300).nullable().optional(), interface_control: z.boolean(),
  uses_reports: z.boolean(), uses_ai: z.boolean(), uses_bot: z.boolean(), uses_it: z.boolean(), uses_service_org: z.boolean().default(false), automated: z.boolean().optional(),
  data_sensitivity: z.enum(['not_sensitive', 'confidential', 'personal_data', 'restricted']).nullable().optional(), regulations: z.string().trim().max(300).nullable().optional(),
  team: z.string().trim().max(200).nullable().optional(), business_unit: z.string().trim().max(200).nullable().optional(), system_id: z.string().uuid().nullable().optional(),
  // Picked from the regulations list; when sent, they replace the control's links.
  regulation_ids: z.array(z.string().uuid()).max(50).optional(),
  // Picked from the inventory, or typed as new.
  links: z.array(z.object({ kind: z.enum(['system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org']), target_id: z.string().uuid(), how_used: z.string().trim().max(2000).nullable().optional() })).max(200).default([]),
  new_systems: Names, new_reports: Names, new_interfaces: Names, new_bots: Names, new_ai: Names, new_service_orgs: Names,
  // How a dependency typed as new is used, by its name.
  how_new: z.record(z.string(), z.string().trim().max(2000)).default({}),
  preparers: z.array(z.string().trim().min(1).max(200)).max(50).default([]), reviewers: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  // From the guided flow: for the 2nd line, who keep the GRC.
  owner_notes: z.object({
    matrix_changes: z.array(z.object({ label: z.string().trim().max(100), from: z.string().trim().max(500), to: z.string().trim().max(500) })).max(20).default([]),
    howto: z.string().trim().max(4000).nullable().optional(), evidence: z.string().trim().max(600).nullable().optional(),
    accepted_guesses: z.array(z.string().trim().max(100)).max(30).default([]), checks: z.array(z.string().trim().max(400)).max(20).default([])
  }).optional()
})

const nextRef = (prefix: string, taken: { ref: string }[]) => { const refs = new Set(taken.map(x => lc(x.ref))); let n = 1; while (refs.has(lc(`${prefix}-${String(n).padStart(3, '0')}`))) n++; const ref = `${prefix}-${String(n).padStart(3, '0')}`; taken.push({ ref }); return ref }

export const PATCH = route(async (req: Request, p: P) => {
  const { c, control } = await load(p)
  require_(await mayConfirm(c, control), 'Only the control owner, or compliance on their behalf, can confirm this control.')
  const b = Body.parse(await jsonBody(req))
  const org_id = c.org.id
  if (!b.data_sensitivity) throw new HttpError(400, 'Say how sensitive the data used in this control is.')
  const automated = b.automated ?? control.nature === 'automated'
  // The systems the file named on these dependencies are the owner's to confirm with them.
  const hinted = async (table: string, kind: string) => {
    const ids = b.links.filter(l => l.kind === kind).map(l => l.target_id); if (!ids.length) return [] as { id: string, system_hint: string }[]
    return ((must(await c.supabase.from(table).select('id, system_id, system_hint').eq('org_id', org_id).in('id', ids)) ?? []) as any[]).filter(x => !x.system_id && x.system_hint)
  }
  const hints = { reports: await hinted('reports', 'report'), automated_controls: await hinted('automated_controls', 'automated_control'), bots: await hinted('bots', 'bot') }
  for (const h of Object.values(hints).flat()) if (!b.new_systems.some(n => lc(n) === lc(h.system_hint))) b.new_systems.push(h.system_hint)
  const relies = b.uses_reports || b.uses_bot || b.interface_control || automated
  if (relies && !b.links.some(l => l.kind === 'system') && !b.new_systems.length && !b.system_id) throw new HttpError(400, 'Name the IT system: it is needed when a control relies on a report, interface, BOT or automation.')
  if (b.uses_threshold && !b.threshold_note) throw new HttpError(400, 'Say what the threshold is.')
  const clash = b.preparers.find(x => !/^multiple$/i.test(x) && b.reviewers.some(y => lc(y) === lc(x)))
  if (clash) throw new HttpError(400, `${clash} cannot be both preparer and reviewer.`)

  // New records in the inventories, as drafts.
  const add = async (table: string, kind: string, prefix: string, names: string[], extra: Record<string, unknown> = {}) => {
    if (!names.length) return
    const taken = await allRows<any>(c, table, 'id, ref, name')
    for (const name of names) {
      const found = taken.find(x => lc(x.name) === lc(name) || lc(x.ref) === lc(name))
      const id = found?.id ?? (must(await c.supabase.from(table).insert({ org_id, ref: nextRef(prefix, taken), name, ...extra }).select('id').single()) as any).id
      if (!b.links.some(l => l.kind === kind && l.target_id === id)) b.links.push({ kind: kind as any, target_id: id, how_used: b.how_new[name] ?? null })
    }
  }
  await add('it_systems', 'system', 'SYS', b.new_systems)
  const systems = b.links.filter(l => l.kind === 'system').map(l => l.target_id)
  const onlySystem = systems.length === 1 ? systems[0] : null
  await add('reports', 'report', 'RPT', b.new_reports, { system_id: onlySystem, key_report: !!control.key_control })
  await add('interfaces', 'interface', 'INT', b.new_interfaces, { control_id: control.id, source_system_id: onlySystem })
  await add('bots', 'bot', 'BOT', b.new_bots, { system_id: onlySystem })
  await add('ai_uses', 'ai_use', 'AI', b.uses_ai ? b.new_ai : [], { kind: 'assisted_step' })
  await add('service_orgs', 'service_org', 'SO', b.uses_service_org ? b.new_service_orgs : [])
  // Each dependency with no parent system gets the one the file named.
  const allSystems = await allRows<any>(c, 'it_systems', 'id, name')
  for (const [table, rows] of Object.entries(hints)) for (const h of rows) {
    const s = allSystems.find(x => lc(x.name) === lc(h.system_hint))
    if (s) must(await c.supabase.from(table).update({ system_id: s.id }).eq('id', h.id))
  }
  // An automated control has its record in the inventory.
  if (automated && !b.links.some(l => l.kind === 'automated_control')) {
    const found = must(await c.supabase.from('automated_controls').select('id').eq('org_id', org_id).eq('ref', control.control_ref).maybeSingle()) as any
    const id = found?.id ?? (must(await c.supabase.from('automated_controls').insert({ org_id, ref: control.control_ref, control_id: control.id, system_id: onlySystem }).select('id').single()) as any).id
    b.links.push({ kind: 'automated_control', target_id: id, how_used: null })
  }
  // An interface control with none named: a placeholder for the IT owner to complete.
  if (b.interface_control && !b.links.some(l => l.kind === 'interface')) await add('interfaces', 'interface', 'INT', [`Interface for ${control.control_ref}`], { control_id: control.id, source_system_id: onlySystem })

  const seen = new Set<string>()
  const links = b.links.filter(l => { const k = l.kind + l.target_id; if (seen.has(k)) return false; seen.add(k); return true })

  // Preparers and reviewers: from the directory, or Multiple.
  const directory = await allRows<any>(c, 'people', 'id, full_name')
  const rows = (['preparer', 'reviewer'] as const).flatMap(role => (role === 'preparer' ? b.preparers : b.reviewers).map(person_ref => ({ org_id, control_id: control.id, role, person_ref, person_id: directory.find(x => lc(x.full_name) === lc(person_ref))?.id ?? null })))
  must(await c.supabase.from('control_people').delete().eq('control_id', control.id))
  if (rows.length) must(await c.supabase.from('control_people').insert(rows))

  // Regulations picked from the list: the links are replaced, and their short names kept as
  // the text the inventory and exports already show.
  let regulations = b.regulations ?? null
  if (b.regulation_ids) {
    const offered = (must(await c.supabase.from('regulations').select('id, short_name, org_id').in('id', b.regulation_ids.length ? b.regulation_ids : ['00000000-0000-0000-0000-000000000000'])) ?? []) as any[]
    const picked = offered.filter(r => r.org_id === null || r.org_id === org_id)
    if (picked.length !== new Set(b.regulation_ids).size) throw new HttpError(400, 'One of those regulations is not on the list.')
    must(await c.supabase.from('control_regulations').delete().eq('control_id', control.id))
    if (picked.length) must(await c.supabase.from('control_regulations').insert(picked.map(r => ({ org_id, control_id: control.id, regulation_id: r.id, source: 'hand', created_by: c.user.id }))))
    regulations = picked.map(r => r.short_name).sort().join(', ') || null
  }

  must(await c.supabase.rpc('confirm_control', { p_control: control.id, p_values: { due_by: b.due_by ?? null, uses_threshold: b.uses_threshold, threshold_note: b.threshold_note ?? null, interface_control: b.interface_control,
    uses_reports: b.uses_reports, uses_ai: b.uses_ai, uses_bot: b.uses_bot, uses_it: b.uses_it || links.some(l => l.kind === 'system'), uses_service_org: b.uses_service_org, data_sensitivity: b.data_sensitivity, automated, links, regulations, team: b.team ?? null, business_unit: b.business_unit ?? null,
    system_id: b.system_id ?? onlySystem ?? control.system_id ?? null } }))
  const noted = b.owner_notes ? await noteForSecondLine(c, control, b.owner_notes) : false
  return ok({ confirmed: control.id, links: links.length, noted })
})

export const POST = route(async (req: Request, p: P) => {
  const { c, control } = await load(p)
  require_(await mayConfirm(c, control), 'Only the named control owner can say this.')
  const { reason } = z.object({ reason: z.string().trim().min(1).max(2000) }).parse(await jsonBody(req))
  must(await c.supabase.rpc('dispute_control_owner', { p_control: control.id }))
  must(await c.supabase.rpc('open_thread', { p_org: c.org.id, p_kind: 'control', p_about: control.id, p_subject: `Not the owner of ${control.control_ref}`, p_body: reason, p_asked: null }))
  return ok({ disputed: true })
})

/** The owner's notes as one message to the 2nd line. The confirmation already stands, so a failure here is reported, not thrown. */
async function noteForSecondLine (c: Awaited<ReturnType<typeof orgContext>>, control: any, n: NonNullable<z.infer<typeof Body>['owner_notes']>) {
  const parts: string[] = []
  const list = (xs: string[]) => xs.map(x => `• ${x}`).join('\n')
  if (n.matrix_changes.length) parts.push('Changed from the RCM (please update the GRC):\n' + list(n.matrix_changes.map(x => `${x.label}: ${x.from} → ${x.to}`)))
  if (n.checks.length) parts.push('Worth a second look:\n' + list(n.checks))
  if (n.accepted_guesses.length) parts.push(`Perfirma’s guesses accepted without change: ${n.accepted_guesses.join(', ')}.`)
  if (n.howto) parts.push('How to do the control, in the owner’s words:\n' + n.howto)
  if (n.evidence) parts.push(`Evidence is kept: ${n.evidence}`)
  if (!parts.length) return false
  const k = n.matrix_changes.length
  const subject = k ? `${control.control_ref} confirmed: ${k} change${k === 1 ? '' : 's'} for the GRC` : `${control.control_ref} confirmed by its owner`
  const r = await c.supabase.rpc('open_thread', { p_org: c.org.id, p_kind: 'control', p_about: control.id, p_subject: subject, p_body: parts.join('\n\n').slice(0, 8000), p_asked: null })
  return !r.error
}

