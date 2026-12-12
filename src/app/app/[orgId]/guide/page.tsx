import Link from 'next/link'
import { canEdit, orgContext } from '@/lib/api/context'
import { firstLine } from '@/lib/api/firstLine'
import { loadInbox } from '@/lib/api/consultations'
import { rowsWhereIn } from '@/lib/api/queries'
import { GuideTabs } from '@/components/GuideTabs'
import { redirect } from 'next/navigation'
import { isSteward } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { loadGuides } from '@/lib/api/guideTopics'
import { shownTopics } from '@/lib/domain/guideTopics'
import { readMinutes } from '@/lib/domain/guideBasics'

// GuideMate · Home. The 2nd line manages it (unless they ask to see what the 1st line sees); the 1st line can learn the basics, get a quick answer, or ask the controls team.
export default async function GuideHome ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ see?: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if ((await searchParams).see !== 'first' && isSteward(c) && await currentView(c) === 'second') redirect(`/app/${orgId}/guide/manage`)
  const TOPICS = shownTopics((await loadGuides(c)).rows)
  const f = await firstLine(c)
  const today = new Date().toISOString().slice(0, 10)
  const [mine, runs] = await Promise.all([
    canEdit(c) ? loadInbox(c, { createdBy: c.user.id }).catch(() => []) : Promise.resolve([]),
    rowsWhereIn<{ id: string, control_id: string, period: string, due_on: string | null, status: string }>(c, 'control_runs', 'id, control_id, period, due_on, status', 'control_id', f.controls.map(x => x.id)).catch(() => [])
  ])
  const base = `/app/${orgId}/guide`
  const ctl = new Map(f.controls.map(x => [x.id, x]))
  const coming = runs.filter(r => r.status !== 'reviewed' && r.due_on).sort((a, b) => a.due_on!.localeCompare(b.due_on!)).slice(0, 5)
  const popular = ['ipe', 'evidence', 'deficiencies'].map(id => TOPICS.find(t => t.id === id)!).filter(Boolean)
  const fmt = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return (
    <div className="stack">
      <GuideTabs orgId={orgId} on="/guide" />
      <section className="gh-hero">
        <div><span className="fl-eyebrow">For control owners, preparers and reviewers</span>
          <h1>Learn the basics, get quick answers, or ask the controls team</h1>
          <p>SOX guidance and advice{f.me ? `, ${f.me.name.split(' ')[0]}` : ''}: in plain words, from the company’s own guidance and the second line.</p></div>
        <div className="gh-art" aria-hidden="true"><svg width="190" height="140" viewBox="0 0 190 140" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="18" y="22" width="92" height="104" rx="10" fill="var(--brand-50)" /><path d="M36 50h56M36 68h56M36 86h38" />
          <path d="M120 38h50a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10h-24l-16 14V88h-10a10 10 0 0 1-10-10V48a10 10 0 0 1 10-10z" fill="var(--card)" /><path d="M136 58h28M136 70h18" />
          <circle cx="62" cy="108" r="0" /></svg></div>
      </section>
      <div className="gh-cards">
        <Link className="gh-card" href={`${base}/basics`}><span className="n">1</span><b>The basics</b><span>Concepts, terms and how audits work.</span>
          <ul>{TOPICS.slice(0, 4).map(t => <li key={t.id}>{t.title}</li>)}</ul><span className="go">{TOPICS.length} topics →</span></Link>
        <Link className="gh-card" href={`${base}/ask`}><span className="n">2</span><b>Ask a question</b><span>Quick answers from approved guidance, with where each comes from. Or check a report or an AI tool before you use it.</span><span className="go">Instant →</span></Link>
        <Link className="gh-card" href={`${base}/consult`}><span className="n">3</span><b>Consult the controls team</b><span>Decisions and advice: a change to a control, an exception, a judgement call.</span><span className="go">Reply in 3 working days →</span></Link>
      </div>
      <div className="gh-note"><b>Not sure?</b> Start with a question: GuideMate suggests a consultation when it is a decision for the second line.</div>
      <div className="gh-cols">
        <section className="card stack"><h2 style={{ margin: 0 }}>Popular in the basics</h2>
          <ul className="gh-list">{popular.map(t => <li key={t.id}><Link href={`${base}/basics#${t.id}`}>{t.title}</Link><span className="small muted">{readMinutes(t)} min read</span></li>)}</ul></section>
        <section className="card stack"><h2 style={{ margin: 0 }}>Your consultations</h2>
          {mine.length ? <ul className="gh-list">{mine.slice(0, 5).map(i => <li key={i.id}><Link href={`${base}/consult`}>{i.subject}</Link>
            <span className={'badge ' + (i.status === 'closed' ? 'approved' : 'in_review')}>{i.status === 'closed' ? 'Answered' : 'In review'}</span></li>)}</ul>
            : <p className="small muted" style={{ margin: 0 }}>None yet. <Link href={`${base}/consult`}>Consult the controls team</Link> when you are unsure.</p>}</section>
        <section className="card stack"><h2 style={{ margin: 0 }}>Coming up</h2>
          {coming.length ? <ul className="gh-list">{coming.map(r => <li key={r.id}><span><b>{ctl.get(r.control_id)?.ref}</b> {r.period}</span>
            <span className={'small ' + (r.due_on! < today ? 'bad-t' : 'muted')} style={r.due_on! < today ? { color: 'var(--bad)', fontWeight: 600 } : undefined}>{r.due_on! < today ? 'Overdue · ' : 'Due '}{fmt(r.due_on!)}</span></li>)}</ul>
            : <p className="small muted" style={{ margin: 0 }}>Nothing due for your controls. <Link href={`/app/${orgId}/due`}>Upcoming deadlines</Link></p>}</section>
      </div>
    </div>
  )
}
