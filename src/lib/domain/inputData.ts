// Input data, drafted from the records the controls rely on, as the platform map says: "auto-populated
// from IT dependencies and AI in controls: the input data used when a control is performed". Each
// report, interface, automated control and AI use that at least one control relies on gives one draft
// input dataset, coming from that record (and so from its IT system), for the controls that use it.
// A record that already has a dataset is left alone. Pure.

export type SourceKind = 'ipe' | 'interface' | 'automated_control' | 'ai_input'
export type SourceRecord = { id: string, ref: string, name: string, kind: SourceKind, controls: string[], owner: string | null, system: string | null }
export type DatasetDraft = { ref: string, name: string, kind: SourceKind, source_id: string, owner_person_id: string | null, controls: string[], system: string | null }

const WHAT: Record<SourceKind, string> = { ipe: 'report output', interface: 'data it carries', automated_control: 'data it processes', ai_input: 'data it reads' }

/** The records a dataset can come from, each with the controls that rely on it. */
export function sourcesFrom (d: {
  dependencies: { control_id: string, kind: string, target_id: string }[]
  reports: { id: string, ref: string, name: string, status: string, system_id: string | null, business_owner_person_id?: string | null, owner_person_id?: string | null }[]
  interfaces: { id: string, ref: string, name: string, status: string, control_id: string | null, source_system_id: string | null, target_system_id: string | null, business_owner_person_id?: string | null }[]
  automatedControls: { id: string, ref: string, status: string, control_id: string | null, system_id: string | null, business_owner_person_id?: string | null }[]
  aiUses: { id: string, ref: string, name: string, status: string, system_id?: string | null, business_owner_person_id?: string | null, owner_person_id?: string | null }[]
}): SourceRecord[] {
  const users = (kind: string, id: string, own?: string | null) => [...new Set([...(own ? [own] : []), ...d.dependencies.filter(x => x.kind === kind && x.target_id === id).map(x => x.control_id)])]
  const live = <T extends { status: string }>(l: T[]) => l.filter(x => x.status !== 'archived')
  return [
    ...live(d.reports).map(r => ({ id: r.id, ref: r.ref, name: r.name, kind: 'ipe' as const, controls: users('report', r.id), owner: r.business_owner_person_id ?? r.owner_person_id ?? null, system: r.system_id })),
    ...live(d.interfaces).map(r => ({ id: r.id, ref: r.ref, name: r.name, kind: 'interface' as const, controls: users('interface', r.id, r.control_id), owner: r.business_owner_person_id ?? null, system: r.source_system_id ?? r.target_system_id })),
    ...live(d.automatedControls).map(r => ({ id: r.id, ref: r.ref, name: r.ref, kind: 'automated_control' as const, controls: users('automated_control', r.id, r.control_id), owner: r.business_owner_person_id ?? null, system: r.system_id })),
    ...live(d.aiUses).map(r => ({ id: r.id, ref: r.ref, name: r.name, kind: 'ai_input' as const, controls: users('ai_use', r.id), owner: r.business_owner_person_id ?? r.owner_person_id ?? null, system: r.system_id ?? null }))
  ].filter(s => s.controls.length > 0)
}

/** The draft datasets: one for each source no dataset comes from yet, with a free DS- reference. */
export function draftDatasets (sources: SourceRecord[], existing: { ref: string, source_id: string | null }[]): DatasetDraft[] {
  const have = new Set(existing.map(x => x.source_id).filter(Boolean))
  const taken = new Set(existing.map(x => x.ref.toUpperCase()))
  const out: DatasetDraft[] = []
  for (const s of sources) {
    if (have.has(s.id)) continue
    let ref = `DS-${s.ref}`.slice(0, 50); let n = 2
    while (taken.has(ref.toUpperCase())) ref = `DS-${s.ref}-${n++}`.slice(0, 50)
    taken.add(ref.toUpperCase()); have.add(s.id)
    out.push({ ref, name: `${s.name}: ${WHAT[s.kind]}`.slice(0, 200), kind: s.kind, source_id: s.id, owner_person_id: s.owner, controls: s.controls, system: s.system })
  }
  return out
}
