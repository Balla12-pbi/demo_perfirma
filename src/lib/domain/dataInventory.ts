// The data inventory: the key data the controls rely on, gathered from the key fields recorded on
// reports, interfaces, automated controls and AI uses. Each data element shows every record that uses
// it, the systems those run in, the controls that rely on it, how it is defined and where it comes
// from, and what it still needs, including definitions that disagree between records. Pure.

export type DataKind = 'report' | 'interface' | 'automated_control' | 'ai_use'
export const DATA_KIND_LABEL: Record<DataKind, string> = { report: 'Report (IPE)', interface: 'Interface', automated_control: 'Automated control', ai_use: 'AI use' }
export const DATA_KIND_PATH: Record<DataKind, string> = { report: 'reports', interface: 'interfaces', automated_control: 'automated-controls', ai_use: 'ai-uses' }
export type DataIssue = 'no_definition' | 'conflicting' | 'no_source' | 'no_control'
export const DATA_ISSUE_LABEL: Record<DataIssue, string> = {
  no_definition: 'Not defined', conflicting: 'Defined differently in different records', no_source: 'Where it comes from is not said', no_control: 'No control relies on it'
}
export type DataUse = { kind: DataKind, id: string, ref: string, name: string, system: string | null, to?: string | null, controls?: string[], definition: string, type: string, source: string }
export type DataRow = { key: string, name: string, keyField: boolean, uses: DataUse[], systems: string[], controls: string[], definitions: string[], sources: string[], types: string[], issues: DataIssue[] }

type Rec = { id: string, ref: string, name?: string | null, status?: string | null, system_id?: string | null, source_system_id?: string | null, target_system_id?: string | null, control_id?: string | null, data_fields?: unknown }
type Data = {
  reports: Rec[], interfaces: Rec[], automatedControls: Rec[], aiUses: Rec[]
  systems: { id: string, name: string }[]
  controls: { id: string, control_ref: string, status?: string | null }[]
  dependencies: { control_id: string, kind: string, target_id: string }[]
}
type Field = { field?: string, key?: boolean, definition?: string, type?: string, source?: string, controls?: string }

const norm = (v: string) => v.trim().toLowerCase().replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ')
const same = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const uniq = (xs: string[]) => [...new Map(xs.map(x => x.trim()).filter(Boolean).map(x => [same(x), x])).values()].sort((a, b) => a.localeCompare(b))
const DEP: Record<DataKind, string> = { report: 'report', interface: 'interface', automated_control: 'automated_control', ai_use: 'ai_use' }

export function dataRows (d: Data): DataRow[] {
  const sys = new Map(d.systems.map(s => [s.id, s.name])); const ref = new Map(d.controls.filter(c => c.status !== 'removed').map(c => [c.id, c.control_ref]))
  const recControls = (kind: DataKind, r: Rec) => [...(r.control_id && ref.has(r.control_id) ? [ref.get(r.control_id)!] : []),
    ...d.dependencies.filter(x => x.kind === DEP[kind] && x.target_id === r.id).map(x => ref.get(x.control_id)).filter(Boolean) as string[]]
  const by = new Map<string, { name: string, keyField: boolean, uses: DataUse[], controls: string[] }>()
  const add = (kind: DataKind, list: Rec[]) => {
    for (const r of list) {
      if (r.status === 'archived' || !Array.isArray(r.data_fields)) continue
      const ctl = recControls(kind, r)
      for (const f of r.data_fields as Field[]) {
        const name = String(f?.field ?? '').trim(); if (!name) continue
        const key = norm(name); const e = by.get(key) ?? { name, keyField: false, uses: [], controls: [] }
        e.keyField ||= !!f.key
        e.uses.push({ kind, id: r.id, ref: r.ref, name: r.name ?? r.ref, system: sys.get(r.system_id ?? r.source_system_id ?? '') ?? null,
          ...(kind === 'interface' ? { to: sys.get(r.target_system_id ?? '') ?? null } : {}), controls: ctl,
          definition: String(f.definition ?? '').trim(), type: String(f.type ?? '').trim(), source: String(f.source ?? '').trim() })
        e.controls.push(...ctl, ...String(f.controls ?? '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean))
        by.set(key, e)
      }
    }
  }
  add('report', d.reports); add('interface', d.interfaces); add('automated_control', d.automatedControls); add('ai_use', d.aiUses)
  return [...by.entries()].map(([key, e]) => {
    const definitions = uniq(e.uses.map(u => u.definition)); const sources = uniq(e.uses.map(u => u.source))
    const issues: DataIssue[] = []
    if (!definitions.length) issues.push('no_definition'); else if (definitions.length > 1) issues.push('conflicting')
    if (!sources.length) issues.push('no_source'); if (!e.controls.length) issues.push('no_control')
    return { key, name: e.name, keyField: e.keyField, uses: e.uses, systems: uniq(e.uses.map(u => u.system ?? '')), controls: uniq(e.controls), definitions, sources,
      types: uniq(e.uses.map(u => u.type)), issues }
  }).sort((a, b) => Number(b.keyField) - Number(a.keyField) || b.uses.length - a.uses.length || a.name.localeCompare(b.name))
}

export type DataFilters = { kind?: DataKind, system?: string, issue?: DataIssue | 'any', keyOnly?: boolean, text?: string }
export function dataMatches (r: DataRow, f: DataFilters) {
  if (f.keyOnly && !r.keyField) return false
  if (f.kind && !r.uses.some(u => u.kind === f.kind)) return false
  if (f.system && !r.systems.includes(f.system)) return false
  if (f.issue === 'any' ? !r.issues.length : f.issue && !r.issues.includes(f.issue)) return false
  const words = String(f.text ?? '').toLowerCase().split(/\s+/).filter(w => w.length > 1)
  const hay = [r.name, ...r.definitions, ...r.sources, ...r.systems, ...r.controls, ...r.uses.flatMap(u => [u.ref, u.name])].join(' ').toLowerCase()
  return words.every(w => hay.includes(w))
}

// Lineage: how one data element travels, from the system it starts in, through any interface that
// carries it into another system, to the report, automated control or AI use that the controls rely on.
// An interface is joined to the next record when it carries the same data element into that record's
// system. One path per end record; an interface that feeds no recorded use ends at its target system.
export type LineageStep = { kind: 'system' | DataKind | 'control', label: string, id?: string }
export function lineage (r: DataRow): LineageStep[][] {
  const ifs = r.uses.filter(u => u.kind === 'interface'); const ends = r.uses.filter(u => u.kind !== 'interface')
  const rec = (u: DataUse): LineageStep => ({ kind: u.kind, label: u.ref, id: u.id })
  const ctl = (u: DataUse): LineageStep[] => (u.controls ?? []).map(c => ({ kind: 'control', label: c }))
  const into = (system: string | null, seen: Set<string>): LineageStep[] => {
    const i = ifs.find(x => x.to && system && same(x.to) === same(system) && !seen.has(x.id)); if (!i) return system ? [{ kind: 'system', label: system }] : []
    seen.add(i.id); return [...into(i.system, seen), rec(i), { kind: 'system', label: system! }]
  }
  const used = new Set<string>(); const paths: LineageStep[][] = []
  for (const u of ends) { const seen = new Set<string>(); paths.push([...into(u.system, seen), rec(u), ...ctl(u)]); seen.forEach(x => used.add(x)) }
  for (const i of ifs) if (!used.has(i.id)) paths.push([...(i.system ? [{ kind: 'system' as const, label: i.system }] : []), rec(i), ...(i.to ? [{ kind: 'system' as const, label: i.to }] : []), ...ctl(i)])
  return paths
}

// The input datasets: how many are signed off (approved), and the ones still waiting.
export type DatasetSignoff = { total: number, approved: number, waiting: { id: string, ref: string, name: string, status: string }[] }
export function datasetSignoff (ds: { id: string, ref: string, name?: string | null, status?: string | null }[]): DatasetSignoff {
  const live = ds.filter(d => d.status !== 'archived')
  return { total: live.length, approved: live.filter(d => d.status === 'approved').length,
    waiting: live.filter(d => d.status !== 'approved').map(d => ({ id: d.id, ref: d.ref, name: d.name ?? d.ref, status: d.status ?? 'draft' })) }
}
