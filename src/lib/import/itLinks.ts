// Which IT records an RCM load would create. Pure, so "Check the file" can show
// the same answer as loading it. Names are matched exactly (ignoring case), so
// two spellings of a system make two drafts until mapping exists.
import type { RcmRow, ReportRow } from './parse'

type Known = { systems: { ref: string, name: string }[], reports: { ref: string, name: string }[], interfaces: { ref: string, name: string }[] }
const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const next = (prefix: string, taken: Set<string>) => { let n = 1; while (taken.has(lc(`${prefix}-${String(n).padStart(3, '0')}`))) n++; const ref = `${prefix}-${String(n).padStart(3, '0')}`; taken.add(lc(ref)); return ref }
const knownBy = (list: { ref: string, name: string }[]) => new Set(list.flatMap(x => [lc(x.ref), lc(x.name)]))

export type NewReport = { ref: string, name: string, system: string | null, report_type: string | null, parameters: string | null, ca_procedure: string | null }

const REPORT_TYPE = (v: string | null) => !v ? null : /custom/i.test(v) ? 'customised' : /query/i.test(v) ? 'query' : /spreadsheet|manual/i.test(v) ? 'spreadsheet' : /standard|canned|extract/i.test(v) ? 'standard' : null

export function itPlan (rows: RcmRow[], reportRows: ReportRow[], known: Known) {
  // An ID the file gives a system or interface is kept, unless another record already has it.
  const given = Object.assign({}, ...rows.map(r => r.it_refs ?? {})) as Record<string, string>
  const refFor = (name: string, prefix: string, taken: Set<string>) => { const g = given[lc(name)]; if (g && !taken.has(lc(g))) { taken.add(lc(g)); return g } return next(prefix, taken) }
  const systemKeys = knownBy(known.systems); const systemRefs = new Set(known.systems.map(x => lc(x.ref)))
  const newSystems: { ref: string, name: string }[] = []
  const addSystem = (name: string | null) => { if (!name || systemKeys.has(lc(name))) return; systemKeys.add(lc(name)); newSystems.push({ ref: refFor(name, 'SYS', systemRefs), name }) }
  rows.forEach(r => r.systems.forEach(addSystem))
  reportRows.forEach(r => addSystem(r.system))

  const reportKeys = knownBy(known.reports); const reportRefs = new Set(known.reports.map(x => lc(x.ref)))
  const newReports: NewReport[] = []
  const addReport = (r: Omit<NewReport, 'ref'> & { ref: string | null }) => {
    if (reportKeys.has(lc(r.ref)) || reportKeys.has(lc(r.name))) return
    const ref = r.ref ?? next('RPT', reportRefs); reportRefs.add(lc(ref)); reportKeys.add(lc(ref)); reportKeys.add(lc(r.name)); newReports.push({ ...r, ref })
  }
  reportRows.forEach(r => addReport({ ref: r.ref, name: r.name, system: r.system, report_type: REPORT_TYPE(r.report_type), parameters: r.parameters, ca_procedure: r.ca_procedure }))
  rows.forEach(r => r.reports.forEach(x => addReport({ ref: x.ref, name: x.name, system: r.systems.length === 1 ? r.systems[0] : null, report_type: null, parameters: null, ca_procedure: null })))

  const interfaceKeys = knownBy(known.interfaces); const interfaceRefs = new Set(known.interfaces.map(x => lc(x.ref)))
  const newInterfaces: { ref: string, name: string }[] = []
  rows.forEach(r => r.interfaces.forEach(name => { if (interfaceKeys.has(lc(name))) return; interfaceKeys.add(lc(name)); newInterfaces.push({ ref: refFor(name, 'INT', interfaceRefs), name }) }))

  return { newSystems, newReports, newInterfaces, automated: rows.filter(r => r.nature === 'automated').length,
    summary: { systems: newSystems.length, reports: newReports.length, interfaces: newInterfaces.length, automated: rows.filter(r => r.nature === 'automated').length,
      bots: rows.filter(r => r.suggestions.bot && /\b(bot|rpa)\b/i.test(r.technology ?? '')).length } }
}

/**
 * Report IDs the RCM uses for more than one report ("RPT-C12" for both the bank statement and the AR report),
 * and reports named only by their ID. Either way the control would be linked to the wrong report, or to one nobody can recognise.
 */
export function reportIdProblems (rows: RcmRow[], reportRows: ReportRow[], known: { ref: string, name: string }[] = []) {
  const names = new Map<string, { ref: string, names: Map<string, string> }>()
  const add = (ref: string | null, name: string) => {
    if (!ref || !name.trim() || lc(name) === lc(ref)) return
    const k = lc(ref); if (!names.has(k)) names.set(k, { ref, names: new Map() })
    names.get(k)!.names.set(lc(name), name.trim())
  }
  known.forEach(r => add(r.ref, r.name)); reportRows.forEach(r => add(r.ref, r.name)); rows.forEach(r => r.reports.forEach(x => add(x.ref, x.name)))
  const clashes = [...names.values()].filter(x => x.names.size > 1).map(x => ({ ref: x.ref, names: [...x.names.values()] }))
  const allRefs = [...reportRows.map(r => r.ref), ...rows.flatMap(r => r.reports.map(x => x.ref))].filter(Boolean) as string[]
  const unnamed = [...new Set(allRefs.filter(ref => !names.has(lc(ref))))]
  return { clashes, unnamed }
}
