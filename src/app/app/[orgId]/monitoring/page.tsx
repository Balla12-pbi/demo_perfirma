import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { allRows } from '@/lib/api/queries'
import { loadQueue } from '@/lib/api/reviews'
import { controlsDashboard, systemsDashboard } from '@/lib/domain/dashboards'
import { CHECKS, runChecks, skippedChecks } from '@/lib/domain/integrity'
import { integrityView } from '@/lib/domain/integrityView'
import { centreState, readiness, runsByMonth, type CentreCard } from '@/lib/domain/monitoring'
import { AI_PATH } from '@/lib/domain/navigation'
import type { CentreKey } from '@/lib/domain/centres'
import { MonitorDash, type Dash } from '@/components/MonitorDash'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

// Monitoring centre: each centre's overall status, and a link to it. The detail is in each centre; the
// analysis (integrity checks, exceptions, reports) is in Analytics & Strategy. Messages are in Communication.
export default async function Monitoring ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const fy = fiscalYear(c.org.fiscal_year_end_month)
  const today = new Date().toISOString().slice(0, 10); const year = +today.slice(0, 4)
  // A part that cannot be read says so on the page; the rest still shows.
  const problems: string[] = []
  const [data, queue, runs, threads] = await Promise.all([
    loadOrgData(c, fy), loadQueue(c),
    allRows<any>(c, 'control_runs', 'status, due_on, prepared_at').catch(e => { problems.push(`Control runs could not be read: ${e?.message ?? e}`); return [] as any[] }),
    allRows<any>(c, 'threads', 'status').catch(e => { problems.push(`Questions from the 1st line could not be read: ${e?.message ?? e}`); return [] as any[] })
  ])
  const ctl = controlsDashboard(data); const sys = systemsDashboard(data, queue.items)
  const live = data.controls.filter(x => x.status === 'active')
  const wf = ctl.workflows
  let iv: ReturnType<typeof integrityView>
  try { iv = integrityView(runChecks(data), CHECKS, skippedChecks(data).length) } catch (e) { problems.push(`The integrity checks could not run: ${(e as Error)?.message ?? e}`); iv = integrityView([], [], 0) }
  const keyReports = data.reports.filter(r => r.key_report && r.status !== 'archived')
  const flows = data.flowcharts.filter((f: any) => f.status !== 'archived')
  const r = runsByMonth(runs, year, today)
  const ranDone = r.total.on_time + r.total.late
  const openQs = threads.filter(t => t.status === 'open').length
  const on = (k: CentreKey) => c.centres.includes(k)

  // The records the review queue tracks, by kind: how many are validated and how many wait on someone.
  const queueOf = (kinds: string[]) => { const xs = queue.items.filter(x => kinds.includes(x.kind))
    return { total: xs.length, done: xs.filter(x => x.stage === 'validated').length, waiting: xs.filter(x => x.stage !== 'validated').length } }
  const deps = queueOf(['report', 'bot', 'automated_control']); const ifc = queueOf(['interface'])
  const ai = queueOf(['ai_use']); const so = queueOf(['service_org'])
  const waitLine = (q: { total: number, waiting: number }, what: string) => q.total ? (q.waiting ? `${plural(q.waiting, what)} still in review.` : 'All validated.') : `No ${what}s recorded yet.`

  const DOC = 'Documentation Centre'
  const card = (key: string, group: string, name: string, href: string, done: number | null, total: number | null, line: string, attention = false): CentreCard =>
    ({ key, group, name, href, done, total, line, state: centreState(done, total, attention) })
  const centres: CentreCard[] = [
    card('controls', DOC, 'Controls confirmed by owner', '/controls/inventory', ctl.confirmed, live.length,
      ctl.disputed ? `${plural(ctl.disputed, 'control')} disputed by the named owner, for compliance to reassign.` : 'Owners confirming the controls they run.', ctl.disputed > 0),
    card('workflows', DOC, 'Control workflows', '/controls/inventory?show=workflow', wf.approved, live.length, `Approved · ${wf.in_review} in review, ${wf.draft} draft.`),
    ...(on('flowcharts') ? [card('flowcharts', DOC, 'Flowcharts', '/flowcharts', flows.filter((f: any) => f.status === 'approved').length, flows.length, 'Approved flowcharts.')] : []),
    card('systems', DOC, 'IT systems & interfaces', '/it-systems', sys.validated + ifc.done, sys.total + ifc.total, `Validated · ${sys.inScope} systems in ITGC scope; ${plural(ifc.done, 'interface')} of ${ifc.total} validated.`),
    card('dependencies', DOC, 'IT dependencies', '/it-dependencies', deps.done, deps.total, `Validated reports, BOTs and automated controls. ${waitLine(deps, 'record')}`),
    ...(on('ai_controls') ? [card('ai', DOC, 'AI in controls', AI_PATH, ai.done, ai.total, waitLine(ai, 'AI use'))] : []),
    ...(on('service_orgs') ? [card('service-orgs', DOC, 'Service organisations', '/it-dependencies/service-orgs', so.done, so.total, waitLine(so, 'service organisation'))] : []),
    card('execution', 'Control Execution Centre', 'Control Execution Centre', '/execution/dashboard', ranDone, ranDone + r.total.overdue + r.total.upcoming,
      r.total.overdue ? `${plural(r.total.overdue, 'run')} overdue; ${r.total.upcoming} still to come this year.` : `None overdue; ${r.total.upcoming} still to come this year.`, r.total.overdue > 0),
    card('analytics', 'Analytics & Strategy', 'Data integrity', '/analytics/integrity', null, null,
      iv.total ? `${plural(iv.total, 'exception')} from the integrity checks, ${iv.blocking} blocking.` : 'The integrity checks find no exceptions.', iv.blocking > 0),
    card('governance', 'Governance Centre', 'Questions from the 1st line', '/consultation', null, null,
      openQs ? `${plural(openQs, 'question')} open, of ${threads.length} asked.` : `None open, of ${threads.length} asked.`, openQs > 0)
  ]
  const progress = [
    { label: 'Controls confirmed by owner', done: ctl.confirmed, total: live.length, note: 'controls' },
    { label: 'Control workflows approved', done: wf.approved, total: live.length, note: 'controls' },
    { label: 'IT systems validated', done: sys.validated, total: sys.total, note: 'systems' },
    { label: 'IT dependencies validated', done: deps.done, total: deps.total, note: 'dependencies' },
    { label: 'Key reports approved', done: keyReports.filter(r => r.status === 'approved').length, total: keyReports.length, note: 'key reports (IPE)' },
    ...(on('flowcharts') ? [{ label: 'Flowcharts approved', done: flows.filter((f: any) => f.status === 'approved').length, total: flows.length, note: 'flowcharts' }] : [])
  ]
  const d: Dash = {
    readiness: readiness(progress),
    kpis: [
      { label: 'Exceptions', value: String(iv.total), sub: `${iv.blocking} blocking`, tone: iv.blocking ? 'bad' : iv.total ? 'warn' : 'good', href: '/analytics/integrity' },
      { label: 'Runs overdue', value: String(r.total.overdue), sub: `${r.total.upcoming} still to come this year`, tone: r.total.overdue ? 'bad' : 'good', href: '/controls/runs' },
      { label: 'Ownership disputed', value: String(ctl.disputed), sub: 'for compliance to reassign', tone: ctl.disputed ? 'warn' : undefined, href: '/tasks' },
      { label: 'Questions from the 1st line', value: String(openQs), sub: `of ${threads.length} asked`, href: '/consultation' }
    ],
    progress,
    centres
  }
  return (
    <div className="stack">
      <div className="top"><div><h1>Monitoring centre</h1><p className="lead">Where each centre stands, at a glance.</p></div></div>
      {problems.map(p => <div key={p} className="notice bad">{p}</div>)}
      <MonitorDash d={d} base={`/app/${orgId}`} />
    </div>)
}
