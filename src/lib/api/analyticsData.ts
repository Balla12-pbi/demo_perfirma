import { fiscalYear, type Ctx } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { scenarioData } from '@/lib/api/scenarioData'
import { CHECKS, runChecks, skippedChecks } from '@/lib/domain/integrity'
import { integrityView } from '@/lib/domain/integrityView'
import { efficiency, risk } from '@/lib/domain/analyticsLenses'
import { companySample } from '@/lib/domain/analyticsCompany'
import type { ScenData } from '@/lib/domain/scenario'

export const EMPTY_SCEN: ScenData = { controls: [], systems: [], reports: [], ai: [], bots: [], automated: [], interfaces: [], serviceOrgs: [], cuecs: [], deps: [], people: [], roles: [] }
export const why = (e: unknown) => (e as { message?: string })?.message || String(e)

/** Efficiency and Risk, on the company's own records. */
export async function loadLenses (c: Ctx) {
  const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(20000).then(r => { if (r.error) throw new Error(r.error.message); return (r.data ?? []) as any[] })
  const [d, extra, reports, runs] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)), q('rcm_controls', 'id, risk_ref, risk_description'),
    q('reports', 'id, ref, name, system_id, status, data_fields'), q('control_runs', 'control_id, due_on, status')])
  const more = new Map(extra.map(x => [x.id, x]))
  const { sample, coverage } = companySample({ controls: d.controls.map((x: any) => ({ ...x, ...more.get(x.id) })), workflows: d.workflows as any, controlPeople: (d.controlPeople ?? []) as any,
    people: d.people as any, processes: d.processes as any, entities: d.entities as any, controlScope: d.controlScope as any, fslis: d.fslis as any, reports, systems: d.systems as any,
    dependencies: d.dependencies as any, runs, fiscalYearEndMonth: c.org.fiscal_year_end_month })
  return { eff: efficiency(sample), rsk: risk(sample), own: coverage }
}

/** The data integrity checks, in brief. */
export async function loadIntegrity (c: Ctx) {
  const d = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month))
  const v = integrityView(runChecks(d), CHECKS, skippedChecks(d).length)
  return { total: v.total, blocking: v.blocking }
}

export const loadScenario = (c: Ctx) => scenarioData(c)
