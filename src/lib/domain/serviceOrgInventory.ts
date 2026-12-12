// The service organisation inventory: each service organisation with how far its SOC report (and any
// bridge letter) covers the company's year, the CUECs the company must perform and whether each is
// mapped to an RCM control, the controls, systems and flowcharts that rely on it, its subservice
// organisations, and what it still needs. Pure, so it can be tested without a page.

export type Coverage = 'covered' | 'bridged' | 'gap' | 'none'
export const COVERAGE_LABEL: Record<Coverage, string> = { covered: 'Covered by the SOC report', bridged: 'Covered with a bridge letter', gap: 'Gap to the year end', none: 'No SOC 1 report' }
export type SoIssue = 'no_soc' | 'gap' | 'opinion' | 'exceptions' | 'cuec_unmapped' | 'no_cuecs' | 'not_approved'
export const SO_ISSUE_LABEL: Record<SoIssue, string> = {
  no_soc: 'No SOC 1 report, and no controls in place recorded', gap: 'Coverage stops before the year end', opinion: 'Opinion is not unqualified', exceptions: 'Exceptions noted in the report',
  cuec_unmapped: 'A CUEC is not mapped to a control', no_cuecs: 'Relied on, with no CUECs recorded', not_approved: 'Not yet approved'
}
export const SOC_LABEL: Record<string, string> = { soc1_type1: 'SOC 1 Type I', soc1_type2: 'SOC 1 Type II', soc2_type1: 'SOC 2 Type I', soc2_type2: 'SOC 2 Type II', none: 'None' }
/** A SOC 1 covers controls over financial reporting; a SOC 2 does not, so it is not coverage. */
export const isSoc1 = (soc: string | null | undefined) => soc === 'soc1_type1' || soc === 'soc1_type2'
export type SoRow = {
  id: string, ref: string, name: string, status: string, services: string | null, whereUsed: string | null, owner: string | null, controlsInPlace: string | null, soc: string | null, opinion: string | null, exceptions: string | null,
  periodStart: string | null, periodEnd: string | null, bridgeTo: string | null, coveredTo: string | null, gapDays: number, coverage: Coverage,
  cuecs: { id: string, ref: string, description: string, control: { id: string, ref: string } | null }[],
  controls: { id: string, ref: string }[], systems: { id: string, name: string }[], flowcharts: { id: string, ref: string, title: string }[],
  subservice: string[], issues: SoIssue[]
}
type Data = {
  serviceOrgs: { id: string, ref: string, name: string, status?: string | null, services?: string | null, soc_report?: string | null, soc_period_start?: string | null, soc_period_end?: string | null,
    bridge_letter_until?: string | null, opinion?: string | null, exceptions?: string | null, subservice_orgs?: string | null, where_used?: string | null, controls_in_place?: string | null, relationship_owner_person_id?: string | null }[]
  cuecs: { id: string, ref: string, service_org_id: string, control_id?: string | null, description?: string | null, status?: string | null }[]
  controls: { id: string, control_ref: string, status?: string | null }[]
  dependencies: { control_id: string, kind: string, target_id: string }[]
  systems: { id: string, name: string, service_org_id?: string | null, status?: string | null }[]
  flowcharts: { id: string, ref: string, title: string, status?: string | null, graph?: { nodes?: { kind?: string, ref?: string, label: string }[] } | null }[]
  people?: { id: string, full_name?: string | null }[]
}
const k = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

/** The last day of the company's fiscal year: the end of `endMonth` in `year`. */
export const yearEnd = (year: number, endMonth: number) => new Date(Date.UTC(year, endMonth, 0)).toISOString().slice(0, 10)

export function serviceOrgRows (d: Data, fye: string): SoRow[] {
  const live = new Map(d.controls.filter(c => c.status !== 'removed').map(c => [c.id, c.control_ref]))
  const who = new Map((d.people ?? []).map(p => [p.id, p.full_name ?? null]))
  return d.serviceOrgs.filter(s => s.status !== 'archived').map(s => {
    const cuecs = d.cuecs.filter(c => c.service_org_id === s.id && c.status !== 'archived').map(c => ({ id: c.id, ref: c.ref, description: c.description ?? '',
      control: c.control_id && live.has(c.control_id) ? { id: c.control_id, ref: live.get(c.control_id)! } : null })).sort((a, b) => a.ref.localeCompare(b.ref))
    const ids = new Set([...d.dependencies.filter(x => x.kind === 'service_org' && x.target_id === s.id).map(x => x.control_id), ...cuecs.flatMap(c => c.control ? [c.control.id] : [])])
    const controls = [...ids].filter(id => live.has(id)).map(id => ({ id, ref: live.get(id)! })).sort((a, b) => a.ref.localeCompare(b.ref))
    const systems = d.systems.filter(x => x.service_org_id === s.id && x.status !== 'archived').map(x => ({ id: x.id, name: x.name }))
    const flowcharts = d.flowcharts.filter(f => f.status !== 'archived' && (f.graph?.nodes ?? []).some(n => n.kind === 'vendor' && (k(n.ref) === k(s.ref) || k(n.label) === k(s.name))))
      .map(f => ({ id: f.id, ref: f.ref, title: f.title }))
    // Coverage: the SOC period, carried on by a bridge letter, against the year end.
    const hasSoc = isSoc1(s.soc_report) && !!s.soc_period_end
    const end = hasSoc ? s.soc_period_end!.slice(0, 10) : null
    const bridge = hasSoc && s.bridge_letter_until && s.bridge_letter_until.slice(0, 10) > end! ? s.bridge_letter_until.slice(0, 10) : null
    const coveredTo = bridge ?? end
    const coverage: Coverage = !coveredTo ? 'none' : coveredTo >= fye ? (bridge && end! < fye ? 'bridged' : 'covered') : 'gap'
    const gapDays = coveredTo && coverage === 'gap' ? days(coveredTo, fye) : 0
    const issues: SoIssue[] = []
    if (coverage === 'none' && !s.controls_in_place?.trim()) issues.push('no_soc'); if (coverage === 'gap') issues.push('gap')
    if (s.opinion && s.opinion !== 'unqualified') issues.push('opinion'); if (s.exceptions?.trim()) issues.push('exceptions')
    if (cuecs.some(c => !c.control)) issues.push('cuec_unmapped'); if (!cuecs.length && (controls.length || systems.length)) issues.push('no_cuecs')
    if (s.status !== 'approved') issues.push('not_approved')
    return { id: s.id, ref: s.ref, name: s.name, status: s.status ?? 'draft', services: s.services ?? null, whereUsed: s.where_used?.trim() || null, owner: s.relationship_owner_person_id ? who.get(s.relationship_owner_person_id) ?? null : null,
      controlsInPlace: s.controls_in_place?.trim() || null, soc: s.soc_report ?? null, opinion: s.opinion ?? null, exceptions: s.exceptions?.trim() || null,
      periodStart: s.soc_period_start?.slice(0, 10) ?? null, periodEnd: end, bridgeTo: bridge, coveredTo, gapDays, coverage, cuecs, controls, systems, flowcharts,
      subservice: (s.subservice_orgs ?? '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean), issues }
  })
}

export type SoFilters = { coverage?: Coverage, issue?: SoIssue | 'any', text?: string }
export function soMatches (r: SoRow, f: SoFilters) {
  if (f.coverage && r.coverage !== f.coverage) return false
  if (f.issue === 'any' ? !r.issues.length : f.issue && !r.issues.includes(f.issue)) return false
  const words = k(f.text).split(/\s+/).filter(w => w.length > 1)
  const hay = [r.ref, r.name, r.services, r.whereUsed, r.owner, ...r.subservice, ...r.controls.map(c => c.ref), ...r.systems.map(x => x.name), ...r.cuecs.map(c => c.ref)].join(' ').toLowerCase()
  return words.every(w => hay.includes(w))
}
