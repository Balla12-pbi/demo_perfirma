// GuideMate for the 2nd line: what is waiting for an answer, what the 1st line asks about, and the
// training it reads, with the way to each. Two columns that stack on their own, so a short card leaves no gap.
import Link from 'next/link'
import type { InboxItem } from '@/lib/api/consultations'
import { inboxStats, TOPICS } from '@/lib/domain/consultation'
import type { ManagedTopic } from '@/lib/domain/guideTopics'

// The guide that covers what a consultation was about.
const GUIDE_FOR: Record<string, string> = { change_control: 'design', report: 'ipe', ai: 'ai', evidence: 'evidence', threshold: 'design', scope: 'lines' }

export function GuideOverview ({ orgId, items, topics, today }: { orgId: string, items: InboxItem[], topics: ManagedTopic[], today: string }) {
  const at = (p: string) => `/app/${orgId}${p}`
  const s = inboxStats(items, today); const shown = topics.filter(t => !t.hidden); const changed = topics.filter(t => t.from !== 'standard').length
  const open = items.filter(i => i.status === 'open').slice(0, 5); const closed = items.filter(i => i.status === 'closed' && i.kind === 'consultation' && i.outcome).slice(0, 4)
  const asked = TOPICS.map(t => ({ t, n: items.filter(i => i.topic === t.key).length, guide: topics.find(g => g.id === GUIDE_FOR[t.key]) })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 5)
  const most = Math.max(1, ...asked.map(a => a.n))
  // Who asks: each person, how many they have asked and how many still wait.
  const askers = [...new Set(items.map(i => i.by))].map(by => ({ by, n: items.filter(i => i.by === by).length, waiting: items.filter(i => i.by === by && i.status === 'open').length }))
    .sort((a, b) => b.waiting - a.waiting || b.n - a.n).slice(0, 5)
  return <>
    <div className="stats">
      <Link className="stat card" href={at('/guide/consultations')}><span className="stat-label">Waiting for you</span><b className="stat-value">{s.open}</b><span className="small muted">{s.urgent ? `${s.urgent} urgent` : 'consultations and questions'}</span></Link>
      <Link className="stat card" href={at('/guide/consultations')}><span className="stat-label">Waiting longest</span><b className="stat-value">{s.oldest === null ? '–' : `${s.oldest} d`}</b><span className="small muted">the 1st line is told 3 working days</span></Link>
      <div className="stat card"><span className="stat-label">Answered</span><b className="stat-value">{s.answered30}</b><span className="small muted">in the last 30 days</span></div>
      <Link className="stat card" href={at('/guide/training')}><span className="stat-label">Training guides</span><b className="stat-value">{shown.length}</b><span className="small muted">{changed ? `${changed} changed or added by you` : 'all standard wording'}</span></Link>
    </div>
    <div className="go-cols">
      <div className="go-col">
        <section className="card stack"><div className="gt-top"><h2>Waiting for an answer</h2><Link className="btn sm" href={at('/guide/consultations')}>Open them all</Link></div>
          {open.length ? <ul className="go-list">{open.map(i => <li key={i.id}><Link href={at(`/guide/consultations?open=${i.id}`)}><span><b>{i.subject}</b><small>{i.by}{i.about ? `, about ${i.about}` : ''}{i.assignee ? `, with ${i.assignee}` : ', not taken on'}</small></span>{i.urgent && <span className="su-tag bad">Urgent</span>}</Link></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Nothing is waiting. New questions from the 1st line arrive here.</p>}</section>
        <section className="card stack"><div className="gt-top"><h2>The training</h2><Link className="btn sm primary" href={at('/guide/training?new=1')}>+ Add a guide</Link></div>
          <ul className="go-list go-grid">{topics.slice(0, 6).map(t => <li key={t.id}><Link href={at(`/guide/training?guide=${t.id}`)}><span><b>{t.title}</b><small>{t.short}</small></span><span className={'su-tag ' + (t.hidden ? 'later' : t.from === 'standard' ? 'done' : 'next')}>{t.hidden ? 'Hidden' : t.from === 'standard' ? 'Standard' : t.from === 'own' ? 'Your own' : 'Edited'}</span></Link></li>)}</ul>
          {topics.length > 6 && <Link href={at('/guide/training')}>See all {topics.length} guides</Link>}</section>
      </div>
      <div className="go-col">
        <section className="card stack"><h2 style={{ margin: 0 }}>What the 1st line asks about</h2>
          {asked.length ? <ul className="go-bars">{asked.map(a => <li key={a.t.key}><span><b>{a.t.title}</b><i style={{ width: `${Math.round(a.n / most * 100)}%` }} /></span><em>{a.n}</em>{a.guide ? <Link className="small" href={at(`/guide/training?guide=${a.guide.id}`)}>Improve the guide</Link> : <Link className="small" href={at('/guide/training?new=1')}>Add a guide</Link>}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>No consultations yet. The subjects asked about most show here, so you know which guide to improve.</p>}</section>
        <section className="card stack"><h2 style={{ margin: 0 }}>Answered, worth sharing?</h2>
          {closed.length ? <ul className="go-list">{closed.map(i => <li key={i.id}><Link href={at(`/guide/training?from=${i.id}`)}><span><b>{i.subject}</b><small>{i.outcome}</small></span><span className="go">Make it a guide</span></Link></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>When you close a consultation, its outcome shows here to turn into a guide for everyone.</p>}</section>

        <section className="card stack"><h2>Who is asking</h2>
          {askers.length ? <ul className="go-who">{askers.map(a => <li key={a.by}><b>{a.by}</b><span className="small muted">{a.n} asked{a.waiting ? `, ${a.waiting} waiting` : ''}</span></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Nobody has asked anything yet.</p>}</section>
      </div>
    </div>
  </>
}
