import Link from 'next/link'
import { isSteward, orgContext } from '@/lib/api/context'
import { commsSummary, THREAD_LABEL } from '@/lib/domain/comms'
import { MessagesPanel } from '@/components/MessagesPanel'

// Communication, in the Governance Centre: what the 1st line asks and reports, how long it waits for
// an answer, and the messages the 2nd line sends.
export default async function Communication ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(50000).then(r => r.error ? [] : (r.data ?? []) as any[])
  // kind and urgent come with migration 0020; before it, every conversation is a question.
  let threads = await q('threads', 'id, ref, subject, kind, status, urgent, created_at, closed_at')
  if (!threads.length) threads = await q('threads', 'id, ref, subject, status, created_at, closed_at')
  const messages = await q('messages', 'id, created_at')
  const s = commsSummary(threads, messages, new Date().toISOString().slice(0, 10))
  const max = Math.max(1, ...s.months.flatMap(m => [m.opened, m.sent]))
  const at = (p: string) => `/app/${orgId}${p}`
  return (
    <div className="fi il cm">
      <section className="fi-hero">
        <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg></span>
          <div><div className="fi-eye"><Link href={at('/governance')}>Governance Centre</Link> · Communication</div><h1>Communication</h1>
            <p className="small" style={{ margin: '4px 0 0', color: 'var(--ink-2)' }}>What the 1st line asks and reports, how long it waits for an answer, and the updates the 2nd line sends.</p></div></div>
      </section>
      <section className="fi-card" aria-label="At a glance">
        <span className="fi-lbl">At a glance</span>
        <div className="fi-stats">{s.kinds.map(k => <div key={k.kind}><span className={'fi-orb' + (k.oldest > 7 ? ' due' : '')}>{k.open}</span><span>{THREAD_LABEL[k.kind]} open<small className="il-sub">{k.open ? `oldest ${k.oldest} day${k.oldest === 1 ? '' : 's'}` : 'none waiting'}{k.median != null ? ` · usually answered in ${k.median} day${k.median === 1 ? '' : 's'}` : ''}</small></span></div>)}
          <div><span className="fi-orb">{s.sent90}</span><span>Messages sent<small className="il-sub">in the last 90 days</small></span></div></div>
      </section>
      <div className="il-grid">
        <section className="fi-card" aria-label="Month by month">
          <span className="fi-lbl">The last six months</span>
          <div className="cm-chart" role="img" aria-label={s.months.map(m => `${m.label}: ${m.opened} opened, ${m.sent} sent`).join('; ')}>{s.months.map(m => <div key={m.key} className="cm-m">
            <div className="cm-bars"><i className="in" style={{ height: `${m.opened / max * 100}%` }} title={`${m.opened} opened by the 1st line`} /><i className="out" style={{ height: `${m.sent / max * 100}%` }} title={`${m.sent} messages sent`} /></div>
            <span>{m.label}</span></div>)}</div>
          <div className="so-tl-key small"><span><i className="cm-k in" />Opened by the 1st line</span><span><i className="cm-k out" />Messages from the 2nd line</span></div>
        </section>
        <section className="fi-card" aria-label="Waiting longest">
          <div className="fi-row"><span className="fi-lbl">Waiting longest for an answer</span><Link className="small" href={at('/consultation')}>All in the Consultation centre →</Link></div>
          {s.waiting.length ? <ul className="il-issues cm-wait">{s.waiting.map(w => <li key={w.id}><Link href={at('/consultation')}><span>{w.urgent && <b className="cm-urg">Urgent</b>}{w.ref ? <span className="fi-ref">{w.ref} </span> : null}{w.subject}<small className="il-sub">{THREAD_LABEL[w.kind]}</small></span><b>{w.days}d</b></Link></li>)}</ul>
            : <p className="small muted">Nothing is waiting: every question has its answer.</p>}
        </section>
      </div>
      <MessagesPanel orgId={orgId} canSend={isSteward(c)} />
    </div>)
}
