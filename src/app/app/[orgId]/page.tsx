import { recordPath } from '@/lib/domain/navigation'
import Link from 'next/link'
import { canEdit, fiscalYear, isSteward, orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { firstLineViews } from '@/lib/api/firstLineViews'
import { FirstLineDash } from '@/components/FirstLineDash'
import { loadOrgData } from '@/lib/api/data'
import { loadQueue } from '@/lib/api/reviews'
import { controlsDashboard, systemsDashboard } from '@/lib/domain/dashboards'
import type { CentreKey } from '@/lib/domain/centres'
import { HomeFrame, type Found, type FrameCentre } from '@/components/HomeFrame'
import { places } from '@/lib/domain/homeSearch'
import { counts } from '@/lib/domain/execution'
import { ownerWeek } from '@/lib/api/ownerWeek'

const n = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`

// Home: the centres as one picture, and a search across what the company keeps.
export default async function Home ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (await currentView(c) === 'first') {
    const v = await firstLineViews(c); const f = v.f
    const mine = f.controls.filter(x => x.role !== 'team')
    const week = f.me ? await ownerWeek(c, f) : null
    const d = f.me && week ? {
      controls: { own: mine.filter(x => x.role === 'owner').length, prepRev: mine.filter(x => x.role !== 'owner').length, team: f.controls.length - mine.length,
        toConfirm: mine.filter(x => x.role === 'owner' && x.state === 'waiting').length },
      flowcharts: { total: v.flowcharts.length, toSign: v.tasks.filter(t => t.kind === 'sign_lane' && t.whose === 'mine').length },
      land: { systems: v.landscape.system.length, reports: v.landscape.report.length, ai: v.landscape.ai_use.length,
        owned: [...v.landscape.system, ...v.landscape.report, ...v.landscape.ai_use].filter(x => x.rank < 3).length },
      tasks: { mine: v.tasks.filter(t => t.whose === 'mine'), team: v.tasks.filter(t => t.whose === 'team').length },
      asked: f.asked, pick: f.controls.map(x => ({ id: x.id, ref: x.ref, name: x.name })), week
    } : null
    return <FirstLineDash orgId={orgId} name={f.me?.name ?? null} isMe={f.isMe} canChoose={f.canChoose} choices={f.choices} personId={f.me?.id ?? null} canAsk={canEdit(c)} d={d} />
  }
  const fy = fiscalYear(c.org.fiscal_year_end_month)
  const [data, queue, open, runs] = await Promise.all([
    loadOrgData(c, fy, true), loadQueue(c),
    c.supabase.from('integrity_exceptions').select('severity').eq('org_id', c.org.id).eq('status', 'open').limit(50000).then(r => r.data ?? []),
    c.supabase.from('control_runs').select('id, control_id, period, status, due_on, prepared_at, reviewed_at').eq('org_id', c.org.id).limit(50000).then(r => (r.data ?? []) as any[], () => [] as any[])
  ])
  const ctl = controlsDashboard(data); const sys = systemsDashboard(data, queue.items)
  const blocking = open.filter((x: any) => x.severity === 'blocking').length
  const workflows = data.workflows.length
  const has = (k: CentreKey) => c.centres.includes(k)

  // The Governance Centre over the three centres, each with what it holds or how it stands.
  const d = new Date(); const now = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const k = counts(runs.filter(r => r.due_on && r.due_on.slice(0, 4) >= String(d.getFullYear() - 1)), now)
  const centres: FrameCentre[] = [
    { id: 'gov', name: 'Governance Centre', tags: ['Oversees', 'Approves', 'Acts on insights'], path: '/governance', cta: 'Enter the Governance Centre', locked: !isSteward(c) },
    { id: 'exe', name: 'Control Execution Centre', tags: ['Confirm', 'On time', 'Evidence'], path: '/execution', cta: 'See control confirmations',
      figure: runs.length ? `${k.overdue} overdue · ${k.due_soon} due soon · ${k.on_time} on time` : 'No period opened yet' },
    { id: 'doc', name: 'Documentation Centre', tags: ['Source of truth', 'Connected areas'], path: '/documentation', cta: 'See connected areas',
      figure: `${n(ctl.total, 'control')} · ${n(workflows, 'workflow')} · ${n(sys.total, 'system')}${has('flowcharts') ? ` · ${n(data.flowcharts.length, 'flowchart')}` : ''}` },
    { id: 'an', name: 'Analytics & Strategy', tags: ['Trends', 'Effort', 'Insights'], path: '/analytics', cta: 'See insights', locked: !isSteward(c),
      figure: blocking ? n(blocking, 'blocking data exception') : undefined }
  ]

  // What the search box looks through: names and references only, never people's details.
  const kept = (x: any) => x.status !== 'archived'
  const index: Found[] = [
    ...places(isSteward(c)),
    ...data.systems.filter(kept).map((x: any) => ({ label: x.name, sub: `IT system${x.ref ? ' · ' + x.ref : ''}`, path: `/it-systems/${x.id}` })),
    ...data.reports.filter(kept).map((x: any) => ({ label: x.name, sub: `Report (IPE) · ${x.ref}`, path: `/it-dependencies/reports/${x.id}` })),
    ...data.interfaces.filter(kept).map((x: any) => ({ label: x.name, sub: `Interface · ${x.ref}`, path: recordPath('interfaces', x.id) })),
    ...(data.automatedControls ?? []).filter(kept).map((x: any) => ({ label: x.ref, sub: 'Automated control', path: `/it-dependencies/automated-controls/${x.id}` })),
    ...(data.bots ?? []).filter(kept).map((x: any) => ({ label: x.name, sub: `BOT · ${x.ref}`, path: `/it-dependencies/bots/${x.id}` })),
    ...data.aiUses.filter(kept).map((x: any) => ({ label: x.name, sub: `AI in controls · ${x.ref}`, path: recordPath('ai-uses', x.id) })),
    ...data.controls.filter((x: any) => x.status === 'active').map((x: any) => ({ label: `${x.control_ref} ${x.name ?? ''}`.trim(), sub: 'Control', path: `/control/${x.id}` }))
  ].filter(f => f.label)

  // Common questions, each to the page that answers it.
  const chips = [{ label: 'Which controls are overdue?', path: '/controls/runs?state=overdue' }, { label: 'Which controls are due this week?', path: '/due' }, ...(isSteward(c) ? [{ label: 'Where is IPE effort highest?', path: '/analytics/efficiency' }] : [])]

  return (
    <div className="stack" style={{ gap: 28 }}>
      <HomeFrame orgId={orgId} orgLine={`${c.org.name} · FY${fy}`} centres={centres} index={index} chips={chips} />
      {!data.controls.length && <div className="notice">Nothing loaded yet. Start with the <Link href={`/app/${orgId}/setup`}>set-up steps</Link>.</div>}
    </div>
  )
}
