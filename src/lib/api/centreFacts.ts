import { fiscalYear, type Ctx } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { loadQueue } from '@/lib/api/reviews'
import { loadExecutionDash } from '@/lib/api/executionDash'
import { controlsDashboard, systemsDashboard } from '@/lib/domain/dashboards'
import { CHECKS, runChecks, skippedChecks } from '@/lib/domain/integrity'
import { integrityView } from '@/lib/domain/integrityView'
import { readiness } from '@/lib/domain/monitoring'
import type { DashCentre, Fact, FactRow } from '@/lib/domain/dashBuilder'

const pretty = (s: string | null | undefined, none: string) => { const t = String(s ?? '').trim(); return t ? (t.charAt(0).toUpperCase() + t.slice(1)).replace(/_/g, ' ') : none }
/** Count by a label, biggest first. */
const tally = (labels: string[]): FactRow[] => { const m = new Map<string, number>(); for (const l of labels) m.set(l, (m.get(l) ?? 0) + 1)
  return [...m.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => (b.n ?? 0) - (a.n ?? 0) || a.label.localeCompare(b.label)) }
const pct = (a: number, b: number) => b ? `${Math.round(a / b * 100)}%` : '–'
const status = (xs: any[]) => tally(xs.map(x => pretty(x.status, 'Draft')))

// The figures a centre's own dashboard can show, worked out from the same records its pages use.
// Each figure is worked out on its own, so one that fails leaves the others.
export async function loadCentreFacts (c: Ctx, centre: DashCentre): Promise<Record<string, Fact>> {
  const at = (p: string) => `/app/${c.org.id}${p}`
  const f: Record<string, Fact> = {}
  const safe = (fn: () => void) => { try { fn() } catch (e) { console.error('centre facts', centre, e) } }
  if (centre === 'execution') {
    const d = await loadExecutionDash(c); const t = d.totals
    const item = (x: typeof d.overdue[number]): FactRow => ({ label: `${x.ref} ${x.name}`, sub: `${x.owner ?? 'No owner'} · ${x.team} · due ${x.due_on ?? '–'}`, href: at(`/controls/runs/${x.run}`) })
    f['exe.overdue'] = { value: String(t.overdue), sub: t.sentBack ? `${t.sentBack} sent back by a reviewer` : 'past their due date', href: at('/controls/runs?state=overdue') }
    f['exe.due_soon'] = { value: String(t.dueSoon), sub: 'not yet confirmed', href: at('/due') }
    f['exe.in_review'] = { value: String(t.inReview), sub: 'confirmed by the preparer', href: at('/controls/runs') }
    f['exe.on_time'] = { value: t.onTimeRate === null ? '–' : `${t.onTimeRate}%`, sub: `${t.onTime} of ${t.onTime + t.late} on time` }
    f['exe.overdue_by_team'] = { rows: d.teams.filter(x => x.overdue).map(x => ({ label: x.team, n: x.overdue })) }
    f['exe.late_by_team'] = { rows: d.teams.filter(x => x.late).sort((a, b) => b.late - a.late).map(x => ({ label: x.team, n: x.late })) }
    f['exe.by_month'] = { rows: d.months.map(x => ({ label: x.month, n: x.onTime + x.late + x.overdue })) }
    f['exe.overdue_list'] = { rows: d.overdue.map(item) }
    f['exe.due_soon_list'] = { rows: d.dueSoon.map(item) }
    return f
  }
  const data = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month))
  const live = data.controls.filter((x: any) => x.status === 'active')
  const people = new Map((data.people as any[]).map(p => [p.id, p]))
  const proc = new Map((data.processes as any[]).map(p => [p.id, p.name]))
  const byProcess = () => tally(live.map((x: any) => (x.process_id && proc.get(x.process_id)) || 'No process'))
  const byNature = () => tally(live.map((x: any) => pretty(x.nature, 'Not set')))
  const integ = () => integrityView(runChecks(data), CHECKS, skippedChecks(data).length)

  if (centre === 'documentation') {
    const ctl = controlsDashboard(data)
    const notArchived = (xs: any[]) => xs.filter(x => x.status !== 'archived')
    const sys = notArchived(data.systems)
    safe(() => { f['doc.controls'] = { value: String(live.length), sub: `${ctl.key} key`, href: at('/controls/inventory') } })
    safe(() => { f['doc.by_process'] = { rows: byProcess() } })
    safe(() => { f['doc.by_team'] = { rows: tally(live.map((x: any) => String(people.get(x.owner_person_id)?.team ?? '').trim() || 'No team')) } })
    safe(() => { f['doc.by_nature'] = { rows: byNature() } })
    safe(() => { f['doc.confirmed'] = { value: pct(ctl.confirmed, live.length), sub: `${ctl.confirmed} of ${live.length} confirmed by their owner`, href: at('/controls/inventory') } })
    safe(() => { f['doc.no_owner'] = { rows: live.filter((x: any) => !x.owner_person_id).map((x: any) => ({ label: `${x.control_ref} ${x.name}`, href: at(`/control/${x.id}`) })) } })
    safe(() => { const w = ctl.workflows; f['doc.workflows'] = { rows: [{ label: 'Approved', n: w.approved }, { label: 'In review', n: w.in_review }, { label: 'Draft', n: w.draft }, { label: 'None yet', n: w.none }] } })
    safe(() => { f['doc.flowcharts'] = { rows: status(notArchived(data.flowcharts)) } })
    safe(() => { f['doc.systems'] = { value: String(sys.length), sub: `${sys.filter((s: any) => s.itgc_in_scope).length} in ITGC scope`, href: at('/it-systems/systems') } })
    safe(() => { f['doc.systems_by_category'] = { rows: tally(sys.map((s: any) => pretty(s.category, 'Not categorised'))) } })
    safe(() => { f['doc.dependencies'] = { rows: [{ label: 'Reports (IPE)', n: notArchived(data.reports).length }, { label: 'Automated controls', n: notArchived(data.automatedControls ?? []).length },
      { label: 'BOTs', n: notArchived(data.bots ?? []).length }, { label: 'Interfaces', n: notArchived(data.interfaces).length }] } })
    safe(() => { f['doc.key_reports'] = { rows: status(notArchived(data.reports).filter((r: any) => r.key_report)) } })
    safe(() => { f['doc.ai'] = { value: String(notArchived(data.aiUses).length), sub: 'AI uses in controls' } })
    safe(() => { f['doc.service_orgs'] = { value: String(notArchived(data.serviceOrgs).length), sub: `${notArchived(data.cuecs).length} CUECs` } })
    return f
  }
  if (centre === 'analytics') {
    safe(() => { const v = integ(); f['an.exceptions'] = { value: String(v.total), sub: `${v.blocking} blocking`, href: at('/analytics/integrity') }
      f['an.exceptions_by_category'] = { rows: v.categories.filter(x => x.n).map(x => ({ label: x.name, n: x.n })) } })
    try { const d = await loadExecutionDash(c); const t = d.totals
      f['an.on_time'] = { value: t.onTimeRate === null ? '–' : `${t.onTimeRate}%`, sub: `${t.onTime} of ${t.onTime + t.late} on time`, href: at('/analytics/performance') }
      f['an.late_by_team'] = { rows: d.teams.filter(x => x.late).sort((a, b) => b.late - a.late).map(x => ({ label: x.team, n: x.late })) }
    } catch (e) { console.error('centre facts', centre, e) }
    safe(() => { f['an.by_frequency'] = { rows: tally(live.map((x: any) => pretty(x.frequency, 'Not set'))) } })
    safe(() => { f['an.key'] = { rows: [{ label: 'Key', n: live.filter((x: any) => x.key_control).length }, { label: 'Not key', n: live.filter((x: any) => !x.key_control).length }] } })
    safe(() => { f['an.by_nature'] = { rows: byNature() } })
    safe(() => { f['an.by_process'] = { rows: byProcess() } })
    return f
  }
  // The Governance Centre.
  const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(50000).then(r => r.error ? [] : (r.data ?? []) as any[])
  const [threads, members, queue] = await Promise.all([q('threads', 'kind, status'), q('memberships', 'role'), loadQueue(c).catch(() => ({ items: [] as any[] }))])
  safe(() => { const v = integ(); f['gov.exceptions'] = { value: String(v.total), sub: `${v.blocking} blocking`, href: at('/analytics/integrity') }
    f['gov.exceptions_by_category'] = { rows: v.categories.filter(x => x.n).map(x => ({ label: x.name, n: x.n })) } })
  const open = threads.filter(t => t.status === 'open')
  f['gov.open_questions'] = { value: String(open.length), sub: `of ${threads.length} asked`, href: at('/consultation') }
  f['gov.questions_by_kind'] = { rows: tally(open.map(t => pretty(t.kind, 'Other'))) }
  const ROLE: Record<string, string> = { reader: 'Reader', preparer: 'Preparer', second_line: '2nd line', admin: 'Administrator' }
  f['gov.users_by_role'] = { rows: tally(members.map(m => ROLE[m.role] ?? pretty(m.role, 'Other'))) }
  safe(() => {
    const ctl = controlsDashboard(data); const sys = systemsDashboard(data, queue.items); const flows = data.flowcharts.filter((x: any) => x.status !== 'archived')
    const r = readiness([{ done: ctl.confirmed, total: live.length }, { done: ctl.workflows.approved, total: live.length }, { done: sys.validated, total: sys.total },
      ...(c.centres.includes('flowcharts') ? [{ done: flows.filter((x: any) => x.status === 'approved').length, total: flows.length }] : [])])
    f['gov.readiness'] = { value: `${r}%`, sub: 'controls confirmed, workflows approved, systems validated' + (c.centres.includes('flowcharts') ? ', flowcharts approved' : ''), href: at('/monitoring') }
  })
  safe(() => { const act = (data.people as any[]).filter(p => p.active !== false)
    f['gov.master_gaps'] = { rows: [{ label: 'People with no team', n: act.filter(p => !String(p.team ?? '').trim()).length }, { label: 'People with no email', n: act.filter(p => !String(p.email ?? '').trim()).length },
      { label: 'Controls with no owner', n: live.filter((x: any) => !x.owner_person_id).length }] } })
  f['gov.disputed'] = { rows: live.filter((x: any) => x.ownership_disputed_at).map((x: any) => ({ label: `${x.control_ref} ${x.name}`, href: at(`/control/${x.id}`) })) }
  return f
}
