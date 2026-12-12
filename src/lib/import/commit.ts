// Saving a checked import: upsert by business key, link to master data by
// name, and record what changed. Controls missing from a new RCM extract are
// marked removed, never deleted, so their history stays.
import type { Ctx } from '@/lib/api/context'
import { must } from '@/lib/api/http'
import { allRows as all } from '@/lib/api/queries'
import { diff, type DirectoryRow, type ImportKind, type MatrixRow, type RcmRow, type ReportRow, type StructureRow } from './parse'
import { itPlan, reportIdProblems } from './itLinks'
import { snapshot } from './undo'

const CHUNK = 500
async function upsert (c: Ctx, table: string, rows: Record<string, unknown>[], onConflict: string) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    must(await c.supabase.from(table).upsert(rows.slice(i, i + CHUNK), { onConflict }))
  }
}
const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

/**
 * The IT dependencies, drafted from the RCM and linked to their control as suggestions for its owner.
 * IT systems are not created here: the flow creates them from what the owner confirms. Until then the
 * system a file names is kept on the control (suggestions.systems) and on the dependency (system_hint).
 */
async function saveItLinks (c: Ctx, rs: RcmRow[], reportRows: ReportRow[], cId: Map<string, string>) {
  const org_id = c.org.id
  const known = { systems: await all<any>(c, 'it_systems', 'id, ref, name'), reports: await all<any>(c, 'reports', 'id, ref, name'), interfaces: await all<any>(c, 'interfaces', 'id, ref, name') }
  const plan = itPlan(rs, reportRows, known)
  const systems = await all<any>(c, 'it_systems', 'id, ref, name')
  const sysId = (name: string | null) => { if (!name) return null; const k = lc(name); return systems.find(x => lc(x.name) === k || lc(x.ref) === k)?.id ?? null }
  if (plan.newReports.length) await upsert(c, 'reports', plan.newReports.map(r => ({ org_id, ref: r.ref, name: r.name, system_id: sysId(r.system), system_hint: r.system, report_type: r.report_type, parameters: r.parameters, ca_procedure: r.ca_procedure,
    key_report: rs.some(x => x.key_control && x.reports.some(y => lc(y.ref ?? y.name) === lc(r.ref) || lc(y.name) === lc(r.name))) })), 'org_id,ref')
  if (plan.newInterfaces.length) await upsert(c, 'interfaces', plan.newInterfaces.map(i => ({ org_id, ref: i.ref, name: i.name })), 'org_id,ref')
  const reports = await all<any>(c, 'reports', 'id, ref, name'); const interfaces = await all<any>(c, 'interfaces', 'id, ref, name')
  const find = (list: any[], v: string) => { const k = lc(v); return list.find(x => lc(x.ref) === k || lc(x.name) === k)?.id ?? null }

  // Automated controls and BOTs: one record for each control that is one.
  const auto = rs.filter(r => r.nature === 'automated').map(r => ({ org_id, ref: r.control_ref, control_id: cId.get(lc(r.control_ref))!, system_id: r.systems.length === 1 ? sysId(r.systems[0]) : null, system_hint: r.systems.length === 1 ? r.systems[0] : null }))
  const haveAuto = new Set((await all<any>(c, 'automated_controls', 'ref')).map(x => lc(x.ref)))
  const newAuto = auto.filter(a => !haveAuto.has(lc(a.ref)))
  if (newAuto.length) await upsert(c, 'automated_controls', newAuto, 'org_id,ref')
  const bots = rs.filter(r => r.suggestions.bot && /\b(bot|rpa)\b/i.test(r.technology ?? '')).map(r => ({ org_id, ref: 'BOT-' + r.control_ref, name: 'BOT used in ' + r.control_ref, description: r.technology_role, system_id: r.systems.length === 1 ? sysId(r.systems[0]) : null, system_hint: r.systems.length === 1 ? r.systems[0] : null }))
  const haveBots = new Set((await all<any>(c, 'bots', 'ref')).map(x => lc(x.ref)))
  const newBots = bots.filter(b => !haveBots.has(lc(b.ref)))
  if (newBots.length) await upsert(c, 'bots', newBots, 'org_id,ref')
  const autoIds = await all<any>(c, 'automated_controls', 'id, ref'); const botIds = await all<any>(c, 'bots', 'id, ref')

  // Links: the file's own suggestions are replaced; what an owner confirmed, or added by hand, stays.
  const links = new Map<string, Record<string, unknown>>()
  const add = (control_id: string | undefined, kind: string, target_id: string | null) => { if (control_id && target_id) links.set(control_id + kind + target_id, { org_id, control_id, kind, target_id, source: 'file' }) }
  for (const r of rs) {
    const id = cId.get(lc(r.control_ref))
    r.systems.forEach(s => add(id, 'system', sysId(s)))
    r.reports.forEach(x => add(id, 'report', find(reports, x.ref ?? x.name) ?? find(reports, x.name)))
    r.interfaces.forEach(x => add(id, 'interface', find(interfaces, x)))
    if (r.nature === 'automated') add(id, 'automated_control', find(autoIds, r.control_ref))
    if (r.suggestions.bot && /\b(bot|rpa)\b/i.test(r.technology ?? '')) add(id, 'bot', find(botIds, 'BOT-' + r.control_ref))
  }
  const ids = rs.map(r => cId.get(lc(r.control_ref))!).filter(Boolean)
  for (let i = 0; i < ids.length; i += CHUNK) must(await c.supabase.from('control_dependencies').delete().eq('source', 'file').eq('owner_status', 'suggested').in('control_id', ids.slice(i, i + CHUNK)))
  for (let i = 0; i < links.size; i += CHUNK) must(await c.supabase.from('control_dependencies').upsert([...links.values()].slice(i, i + CHUNK), { onConflict: 'control_id,kind,target_id', ignoreDuplicates: true }))
  // A control with exactly one system: that is its system.
  for (const r of rs) if (r.systems.length === 1 && sysId(r.systems[0])) must(await c.supabase.from('rcm_controls').update({ system_id: sysId(r.systems[0]) }).eq('id', cId.get(lc(r.control_ref))!))
}

export async function preview (c: Ctx, kind: ImportKind, rows: unknown[]) {
  if (kind === 'structure') return diff(rows as StructureRow[], await all<StructureRow>(c, 'entities', 'code, name, segment, business_unit, region, country, parent_code'), x => x.code, ['name', 'segment', 'business_unit', 'region', 'country', 'parent_code'])
  if (kind === 'directory') return diff(rows as DirectoryRow[], await all<DirectoryRow>(c, 'people', 'employee_id, full_name, email, title, team, manager_employee_id, active'), x => x.employee_id, ['full_name', 'email', 'title', 'team', 'manager_employee_id', 'active'])
  if (kind === 'rcm') {
    const now = (await all<RcmRow & { status: string }>(c, 'rcm_controls', 'control_ref, name, description, objective, risk_ref, risk_description, frequency, nature, key_control, uses_threshold, status')).filter(x => x.status === 'active')
    return diff(rows as RcmRow[], now as unknown as RcmRow[], x => x.control_ref, ['name', 'description', 'objective', 'risk_ref', 'risk_description', 'frequency', 'nature', 'key_control', 'uses_threshold'])
  }
  const m = rows as MatrixRow[]
  const accounts = m.filter(x => x.account_number).map(x => ({ number: x.account_number!, name: x.account_name ?? '', fsli: x.fsli }))
  const existing = await all<{ number: string, name: string }>(c, 'accounts', 'number, name')
  return diff(accounts as unknown as Record<string, unknown>[], existing as unknown as Record<string, unknown>[], x => String(x.number), ['name'])
}

/** What an RCM load would not be able to link to master data, and the IT records it would create. */
export async function rcmReview (c: Ctx, rows: RcmRow[], reportRows: ReportRow[]) {
  const [processes, people, entities, fslis, accounts, systems, reports, interfaces] = await Promise.all([all<any>(c, 'processes', 'name, code'), all<any>(c, 'people', 'employee_id, email, full_name'),
    all<any>(c, 'entities', 'code, name'), all<any>(c, 'fslis', 'name'), all<any>(c, 'accounts', 'number'), all<any>(c, 'it_systems', 'ref, name'), all<any>(c, 'reports', 'ref, name'), all<any>(c, 'interfaces', 'ref, name')])
  const has = (list: any[], keys: string[], v: string) => list.some(x => keys.some(k => lc(x[k]) === lc(v)))
  const out: { row: null, message: string }[] = []
  const note = (what: string, values: string[]) => { const u = [...new Set(values)]; if (u.length) out.push({ row: null, message: `${u.length} ${what} not in master data, so not linked: ${u.slice(0, 6).join(', ')}${u.length > 6 ? '…' : ''}` }) }
  if (processes.length) note('processes', rows.filter(r => r.process && !has(processes, ['name', 'code'], r.process)).map(r => r.process!))
  if (people.length) note('owners', rows.filter(r => r.owner && !has(people, ['email', 'employee_id', 'full_name'], r.owner)).map(r => r.owner!))
  if (people.length) note('preparers or reviewers', rows.flatMap(r => [...r.preparers, ...r.reviewers]).filter(p => !/^multiple$/i.test(p.name) && !has(people, ['email', 'employee_id', 'full_name'], p.name)).map(p => p.name))
  note('entities', rows.flatMap(r => r.entities).filter(e => !has(entities, ['code', 'name'], e)))
  note('FSLIs', rows.flatMap(r => r.fslis).filter(f => !has(fslis, ['name'], f)))
  note('GL accounts', rows.flatMap(r => r.accounts).filter(a => !has(accounts, ['number'], a)))
  const ids = reportIdProblems(rows, reportRows, reports)
  ids.clashes.forEach(x => out.push({ row: null, message: `Report ID ${x.ref} is used for ${x.names.length} different reports: ${x.names.join('; ')}. Give each report its own ID in the RCM, or the controls are linked to the wrong one.` }))
  if (ids.unnamed.length) out.push({ row: null, message: `${ids.unnamed.length} report${ids.unnamed.length === 1 ? ' has' : 's have'} an ID but no name: ${ids.unnamed.slice(0, 6).join(', ')}${ids.unnamed.length > 6 ? '…' : ''}. Add the report names so owners can recognise them.` })
  return { warnings: out, it: itPlan(rows, reportRows, { systems, reports, interfaces }) }
}

export async function commit (c: Ctx, kind: ImportKind, rows: unknown[], fileName: string | null, changes: { type: string, key: string, fields?: string[] }[], reportRows: ReportRow[] = [], more: Record<string, unknown> = {}) {
  const org_id = c.org.id
  // The data this load touches, as it stands, so the load can be removed.
  const undo = await snapshot(c, kind)
  if (kind === 'structure') {
    await upsert(c, 'entities', (rows as StructureRow[]).map(r => ({ org_id, ...r })), 'org_id,code')
  }

  if (kind === 'directory') {
    await upsert(c, 'people', (rows as DirectoryRow[]).map(r => ({ org_id, ...r })), 'org_id,employee_id')
  }

  if (kind === 'fsli_matrix') {
    const m = rows as MatrixRow[]
    const fslis = new Map<string, { name: string, statement: string | null }>()
    m.forEach(r => { const k = lc(r.fsli); const was = fslis.get(k); fslis.set(k, { name: r.fsli, statement: was?.statement ?? r.statement }) })
    await upsert(c, 'fslis', [...fslis.values()].map(f => ({ org_id, ...f })), 'org_id,name')
    const procs = new Map<string, { name: string, code: string | null }>()
    m.filter(r => r.process).forEach(r => procs.set(lc(r.process), { name: r.process!, code: r.process_code ?? procs.get(lc(r.process))?.code ?? null }))
    await upsert(c, 'processes', [...procs.values()].map(p => ({ org_id, ...p })), 'org_id,name')
    const fId = new Map((await all<{ id: string, name: string }>(c, 'fslis', 'id, name')).map(x => [lc(x.name), x.id]))
    const pId = new Map((await all<{ id: string, name: string }>(c, 'processes', 'id, name')).map(x => [lc(x.name), x.id]))
    const accts = new Map<string, Record<string, unknown>>()
    m.filter(r => r.account_number).forEach(r => accts.set(r.account_number!, { org_id, number: r.account_number, name: r.account_name ?? r.account_number, fsli_id: fId.get(lc(r.fsli)) ?? null }))
    await upsert(c, 'accounts', [...accts.values()], 'org_id,number')
    const links = new Map<string, Record<string, unknown>>()
    m.filter(r => r.process).forEach(r => { const f = fId.get(lc(r.fsli)); const p = pId.get(lc(r.process)); if (f && p) links.set(f + p, { org_id, fsli_id: f, process_id: p, relation: r.relation }) })
    await upsert(c, 'fsli_process', [...links.values()], 'fsli_id,process_id')
  }

  if (kind === 'rcm') {
    const rs = rows as RcmRow[]
    const pId = new Map((await all<{ id: string, name: string, code: string | null }>(c, 'processes', 'id, name, code')).flatMap(x => [[lc(x.name), x.id], ...(x.code ? [[lc(x.code), x.id]] : [])] as [string, string][]))
    const people = await all<{ id: string, employee_id: string, email: string | null, full_name: string }>(c, 'people', 'id, employee_id, email, full_name')
    const owner = (v: string | null) => { if (!v) return null; const k = lc(v)
      return people.find(p => lc(p.email) === k || lc(p.employee_id) === k || lc(p.full_name) === k)?.id ?? null }
    // An owner compliance named in Perfirma stays, whatever the extract says.
    const kept = new Map((await all<{ control_ref: string, owner_person_id: string | null, owner_ref: string | null, owner_override: boolean }>(c, 'rcm_controls', 'control_ref, owner_person_id, owner_ref, owner_override'))
      .filter(x => x.owner_override).map(x => [lc(x.control_ref), x]))
    // What compliance filled in where the extract was blank stays until the GRC has a value.
    const filled = new Map((await all<{ control_ref: string, segment: string | null, assertions: string | null, control_kind: RcmRow['control_kind'] }>(c, 'rcm_controls', 'control_ref, segment, assertions, control_kind'))
      .map(x => [lc(x.control_ref), x]))
    const eKnown = new Set((await all<{ code: string, name: string }>(c, 'entities', 'code, name')).flatMap(x => [lc(x.code), lc(x.name)]))
    const fKnown = new Set((await all<{ name: string }>(c, 'fslis', 'name')).map(x => lc(x.name)))
    await upsert(c, 'rcm_controls', rs.map(r => ({ org_id, control_ref: r.control_ref, name: r.name, description: r.description, objective: r.objective,
      risk_ref: r.risk_ref, risk_description: r.risk_description, process_id: r.process ? pId.get(lc(r.process)) ?? null : null,
      owner_person_id: kept.get(lc(r.control_ref))?.owner_person_id ?? owner(r.owner), owner_ref: kept.get(lc(r.control_ref))?.owner_ref ?? r.owner,
      frequency: r.frequency, nature: r.nature, key_control: r.key_control, uses_threshold: r.uses_threshold, threshold_note: r.threshold_note,
      sub_process: r.sub_process, segment: r.segment ?? filled.get(lc(r.control_ref))?.segment ?? null, assertions: r.assertions ?? filled.get(lc(r.control_ref))?.assertions ?? null,
      control_kind: r.control_kind ?? filled.get(lc(r.control_ref))?.control_kind ?? null, technology: r.technology, technology_role: r.technology_role,
      manual_review: r.manual_review, owner_function: r.owner_function, evidence_retained: r.evidence_retained, related_itgc: r.related_itgc, due_by: r.due_by,
      uses_reports: r.reports.length > 0, uses_it: r.systems.length > 0 || r.reports.length > 0 || r.nature === 'automated',
      suggestions: { ...r.suggestions, systems: r.systems, unlinked: [...r.entities.filter(e => !eKnown.has(lc(e))), ...r.fslis.filter(f => !fKnown.has(lc(f)))] },
      status: 'active', source: 'import' })), 'org_id,control_ref')
    // Gone from the GRC: removed here too, kept for the record.
    const keep = new Set(rs.map(r => lc(r.control_ref)))
    const gone = (await all<{ id: string, control_ref: string, status: string, source: string }>(c, 'rcm_controls', 'id, control_ref, status, source'))
      .filter(x => x.source === 'import' && x.status === 'active' && !keep.has(lc(x.control_ref))).map(x => x.id)
    for (let i = 0; i < gone.length; i += CHUNK) must(await c.supabase.from('rcm_controls').update({ status: 'removed' }).in('id', gone.slice(i, i + CHUNK)))
    // What each control covers, from the extract's entity and FSLI columns.
    const cId = new Map((await all<{ id: string, control_ref: string }>(c, 'rcm_controls', 'id, control_ref')).map(x => [lc(x.control_ref), x.id]))
    const eId = new Map((await all<{ id: string, code: string, name: string }>(c, 'entities', 'id, code, name')).flatMap(x => [[lc(x.code), x.id], [lc(x.name), x.id]] as [string, string][]))
    const fId = new Map((await all<{ id: string, name: string }>(c, 'fslis', 'id, name')).map(x => [lc(x.name), x.id]))
    const withScope = rs.filter(r => r.entities.length || r.fslis.length || r.accounts.length)
    const ids = withScope.map(r => cId.get(lc(r.control_ref))!).filter(Boolean)
    // Entities and FSLIs come from the file. Accounts are replaced only where the file names some,
    // so accounts compliance added in Perfirma stay while the extract has none.
    for (let i = 0; i < ids.length; i += CHUNK) must(await c.supabase.from('control_scope').delete().in('control_id', ids.slice(i, i + CHUNK)).is('account_id', null))
    const withAccounts = rs.filter(r => r.accounts.length).map(r => cId.get(lc(r.control_ref))!).filter(Boolean)
    for (let i = 0; i < withAccounts.length; i += CHUNK) must(await c.supabase.from('control_scope').delete().in('control_id', withAccounts.slice(i, i + CHUNK)).not('account_id', 'is', null))
    type ScopeRow = { org_id: string, control_id: string, entity_id: string | null, fsli_id: string | null, account_id?: string | null }
    const aId = new Map((await all<{ id: string, number: string }>(c, 'accounts', 'id, number')).map(x => [lc(x.number), x.id]))
    const scope = withScope.flatMap((r): ScopeRow[] => {
      const control_id = cId.get(lc(r.control_ref)); if (!control_id) return []
      const ents = r.entities.map(e => eId.get(lc(e)) ?? null).filter(Boolean) as string[]
      const fs = r.fslis.map(f => fId.get(lc(f)) ?? null).filter(Boolean) as string[]
      const accts = r.accounts.map(a => aId.get(lc(a)) ?? null).filter(Boolean) as string[]
      const lines: ScopeRow[] = !fs.length ? ents.map(entity_id => ({ org_id, control_id, entity_id, fsli_id: null }))
        : (ents.length ? ents : [null]).flatMap(entity_id => fs.map(fsli_id => ({ org_id, control_id, entity_id, fsli_id })))
      return [...lines, ...accts.map(account_id => ({ org_id, control_id, entity_id: null, fsli_id: null, account_id }))]
    })
    for (let i = 0; i < scope.length; i += CHUNK) must(await c.supabase.from('control_scope').insert(scope.slice(i, i + CHUNK)))

    // Preparers and reviewers, from the directory.
    const allIds = rs.map(r => cId.get(lc(r.control_ref))!).filter(Boolean)
    const named = rs.filter(r => r.preparers.length || r.reviewers.length)
    for (let i = 0; i < allIds.length; i += CHUNK) if (named.length) must(await c.supabase.from('control_people').delete().in('control_id', named.map(r => cId.get(lc(r.control_ref))!).slice(i, i + CHUNK)))
    const seenPerson = new Set<string>()
    const peopleRows = named.flatMap(r => (['preparer', 'reviewer'] as const).flatMap(role => (role === 'preparer' ? r.preparers : r.reviewers).map(p => ({ org_id, control_id: cId.get(lc(r.control_ref))!, role, person_id: owner(p.name), person_ref: p.name, function: p.fn }))))
      .filter(x => { const k = x.control_id + x.role + lc(x.person_ref); if (seenPerson.has(k)) return false; seenPerson.add(k); return true })
    for (let i = 0; i < peopleRows.length; i += CHUNK) must(await c.supabase.from('control_people').insert(peopleRows.slice(i, i + CHUNK)))

    await saveItLinks(c, rs, reportRows, cId)
  }

  const counts = { added: changes.filter(x => x.type === 'added').length, changed: changes.filter(x => x.type === 'changed').length, removed: changes.filter(x => x.type === 'removed').length }
  return must(await c.supabase.from('imports').insert({ org_id, kind, file_name: fileName, rows_in: rows.length, summary: { ...counts, ...more }, changes: changes.slice(0, 5000), created_by: c.user.id, undo })
    .select('id, kind, rows_in, summary, created_at').single())
}
