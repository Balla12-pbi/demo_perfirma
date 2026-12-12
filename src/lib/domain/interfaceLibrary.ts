// The interfaces library: each interface with where its data comes from and goes to, how it runs,
// the controls that rely on it, the flowcharts that show it, and what it still needs. Pure, so it can
// be tested without a page.

export const NATURE_LABEL: Record<string, string> = { automated_batch: 'Automated · batch', automated_real_time: 'Automated · real time', semi_manual: 'Semi-manual', manual: 'Manual' }
export type IfIssue = 'no_control' | 'no_source' | 'no_target' | 'no_nature' | 'no_owner' | 'no_doc' | 'not_approved'
export const ISSUE_LABEL: Record<IfIssue, string> = {
  no_control: 'No control relies on it', no_source: 'Where it comes from is not said', no_target: 'Where it goes is not said', no_nature: 'How it runs is not said',
  no_owner: 'No IT owner', no_doc: 'Automated, with no configuration documented', not_approved: 'Not yet approved'
}
export type IfRow = {
  id: string, ref: string, name: string, status: string,
  from: { name: string, outside: boolean } | null, to: { name: string, outside: boolean } | null,
  nature: string | null, frequency: string | null, middleware: string | null,
  controls: { id: string, ref: string, key: boolean }[], flowcharts: { id: string, ref: string, title: string }[],
  itOwner: string | null, businessOwner: string | null, issues: IfIssue[]
}
type Data = {
  interfaces: { id: string, ref: string, name: string, status?: string | null, source_system_id?: string | null, target_system_id?: string | null, control_id?: string | null,
    external_source?: string | null, external_target?: string | null, nature?: string | null, frequency?: string | null, uses_middleware?: boolean | null, middleware?: string | null,
    it_owner_person_id?: string | null, business_owner_person_id?: string | null, config_url?: string | null, last_modified?: string | null }[]
  systems: { id: string, name: string, status?: string | null }[]
  controls: { id: string, control_ref: string, status?: string | null, key_control?: boolean | null }[]
  dependencies: { control_id: string, kind: string, target_id: string }[]
  flowcharts: { id: string, ref: string, title: string, status?: string | null, graph?: { nodes?: { kind?: string, ref?: string, label: string }[] } | null }[]
  people: { id: string, full_name?: string | null }[]
}
const k = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()

export function interfaceRows (d: Data): IfRow[] {
  const sys = new Map(d.systems.map(s => [s.id, s.name])); const ppl = new Map(d.people.map(p => [p.id, p.full_name ?? '']))
  const live = new Map(d.controls.filter(c => c.status !== 'removed').map(c => [c.id, c]))
  return d.interfaces.filter(i => i.status !== 'archived').map(i => {
    const end = (id?: string | null, ext?: string | null) => id && sys.get(id) ? { name: sys.get(id)!, outside: false } : ext?.trim() ? { name: ext.trim(), outside: true } : null
    const ids = new Set([...(i.control_id ? [i.control_id] : []), ...d.dependencies.filter(x => x.kind === 'interface' && x.target_id === i.id).map(x => x.control_id)])
    const controls = [...ids].map(id => live.get(id)).filter(Boolean).map(c => ({ id: c!.id, ref: c!.control_ref, key: !!c!.key_control })).sort((a, b) => a.ref.localeCompare(b.ref))
    const flowcharts = d.flowcharts.filter(f => f.status !== 'archived' && (f.graph?.nodes ?? []).some(n => n.kind === 'interface' && (k(n.ref) === k(i.ref) || k(n.label) === k(i.name))))
      .map(f => ({ id: f.id, ref: f.ref, title: f.title }))
    const from = end(i.source_system_id, i.external_source); const to = end(i.target_system_id, i.external_target)
    const auto = (i.nature ?? '').startsWith('automated')
    const issues: IfIssue[] = []
    if (!controls.length) issues.push('no_control'); if (!from) issues.push('no_source'); if (!to) issues.push('no_target'); if (!i.nature) issues.push('no_nature')
    if (!i.it_owner_person_id) issues.push('no_owner'); if (auto && !i.config_url) issues.push('no_doc'); if (i.status !== 'approved') issues.push('not_approved')
    return { id: i.id, ref: i.ref, name: i.name, status: i.status ?? 'draft', from, to, nature: i.nature ?? null, frequency: i.frequency ?? null,
      middleware: i.uses_middleware ? (i.middleware?.trim() || 'Yes') : null, controls, flowcharts,
      itOwner: i.it_owner_person_id ? ppl.get(i.it_owner_person_id) || null : null, businessOwner: i.business_owner_person_id ? ppl.get(i.business_owner_person_id) || null : null, issues }
  })
}

/** The systems and outside parties the interfaces join, with how many interfaces each end has, for the map. */
export function interfaceMap (rows: IfRow[]) {
  const ends = new Map<string, { name: string, outside: boolean, n: number }>()
  const add = (e: IfRow['from']) => { if (!e) return; const x = ends.get(e.name) ?? { ...e, n: 0 }; x.n++; ends.set(e.name, x) }
  for (const r of rows) { add(r.from); add(r.to) }
  const nodes = [...ends.values()].sort((a, b) => Number(a.outside) - Number(b.outside) || b.n - a.n || a.name.localeCompare(b.name))
  const links = new Map<string, { from: string, to: string, ids: string[] }>()
  for (const r of rows) if (r.from && r.to) { const key = r.from.name + '→' + r.to.name; const l = links.get(key) ?? { from: r.from.name, to: r.to.name, ids: [] }; l.ids.push(r.id); links.set(key, l) }
  return { nodes, links: [...links.values()] }
}

export type IfFilters = { system?: string, nature?: string, issue?: IfIssue | 'any', text?: string }
export function ifMatches (r: IfRow, f: IfFilters) {
  if (f.system && r.from?.name !== f.system && r.to?.name !== f.system) return false
  if (f.nature && (r.nature ?? '') !== f.nature) return false
  if (f.issue === 'any' ? !r.issues.length : f.issue && !r.issues.includes(f.issue)) return false
  const words = k(f.text).split(/\s+/).filter(w => w.length > 1)
  const hay = [r.ref, r.name, r.from?.name, r.to?.name, r.middleware, r.itOwner, r.businessOwner, ...r.controls.map(c => c.ref)].join(' ').toLowerCase()
  return words.every(w => hay.includes(w))
}
