import Link from 'next/link'
import { canEdit, orgContext } from '@/lib/api/context'
import { firstLine } from '@/lib/api/firstLine'
import { GuideMate, type Known } from '@/components/GuideMate'
import { GuideTabs } from '@/components/GuideTabs'
import { ContentSchema } from '@/lib/domain/controlWorkflow'
import { basicsSources, workflowSource, type Source } from '@/lib/domain/guideAnswer'
import { loadGuides } from '@/lib/api/guideTopics'
import { shownTopics } from '@/lib/domain/guideTopics'
import { rowsWhereIn } from '@/lib/api/queries'

// GuideMate · Ask a question: answers from approved guidance (the basics and the person's control workflows),
// and whether a report or an AI tool can be used in a SOX control, from the inventory.
export default async function Guide ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const f = await firstLine(c)
  const d = f.data
  const sys = new Map(d.systems.map(s => [s.id, s.name]))
  const usedIn = (kind: string, id: string) => d.dependencies.filter(x => x.kind === kind && x.target_id === id).length
  const reports: Known[] = d.reports.filter(r => r.status !== 'archived').map(r => ({ id: r.id, ref: r.ref, name: r.name, kind: 'report', status: r.status,
    tested: !!r.itgc_in_scope, key: !!r.key_report, where: r.system_id ? sys.get(r.system_id) ?? null : null, used: usedIn('report', r.id) }))
  const ai: Known[] = d.aiUses.filter(a => a.status !== 'archived').map(a => ({ id: a.id, ref: a.ref, name: a.name, kind: 'ai', status: a.status, tested: false, key: false, where: null, used: usedIn('ai_use', a.id) }))
  const base = `/app/${orgId}`
  // The workflows of the person's controls (and their team's), as guidance to answer from.
  const wfs = await rowsWhereIn<any>(c, 'control_workflows', 'control_id, status, content', 'control_id', f.controls.map(x => x.id)).catch(() => [] as any[])
  const sources: Source[] = [...basicsSources(base, shownTopics((await loadGuides(c)).rows)), ...wfs.flatMap(w => { const ctl = f.controls.find(x => x.id === w.control_id); const parsed = ContentSchema.safeParse(w.content ?? {})
    return ctl && parsed.success && !parsed.data.example ? [workflowSource(base, { id: ctl.id, ref: ctl.ref, name: ctl.name }, parsed.data, w.status)] : [] })]
  const initials = (f.me?.name ?? '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  return <div className="stack"><GuideTabs orgId={orgId} on="/guide/ask" />
    <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}/guide`}>Home</Link> <span className="muted">›</span> Ask a question</nav>
    <header className="gbx-head"><h1>Ask a question</h1><p>Quick answers about reports, evidence and documentation. For a decision or an exception, raise a consultation.</p></header><GuideMate orgId={orgId} reports={reports} ai={ai} controls={f.controls.map(x => ({ id: x.id, ref: x.ref, name: x.name }))} canAsk={canEdit(c)} name={f.me?.name?.split(' ')[0] ?? null} initials={initials} sources={sources} workflows={sources.filter(x => x.kind === 'workflow').length} /></div>
}
