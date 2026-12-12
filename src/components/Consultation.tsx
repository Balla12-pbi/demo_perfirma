'use client'
// Consultation: the 2nd line's centre for everything the 1st line asks (consultations,
// changes reported, questions on records), and the conversation both sides see.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { inboxStats, KIND_LABEL, topicTitle } from '@/lib/domain/consultation'
import type { InboxItem } from '@/lib/api/consultations'

const ago = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const ABOUT: Record<string, string> = { control: '/control/', system: '/it-systems/', report: '/it-dependencies/reports/', ai_use: '/ai-in-controls/', bot: '/it-dependencies/bots/', interface: '/it-systems/interfaces/', service_org: '/it-dependencies/service-orgs/', automated_control: '/it-dependencies/automated-controls/' }

/** A conversation: the posts, a reply box, and for the 2nd line, take it on or close it with the outcome. */
export function Conversation ({ orgId, item, steward, onChange }: { orgId: string, item: InboxItem, steward: boolean, onChange: () => void }) {
  const [posts, setPosts] = useState<any[] | null>(null); const [reply, setReply] = useState(''); const [outcome, setOutcome] = useState(''); const [closing, setClosing] = useState(false)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const load = useCallback(() => api(`/api/orgs/${orgId}/consultations/${item.id}`).then(r => setPosts(r.posts)).catch(e => setErr(e.message)), [orgId, item.id])
  useEffect(() => { setPosts(null); setClosing(false); load() }, [load])
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f(); await load(); onChange() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  const at = (p: string) => `/app/${orgId}${p}`
  return <div className="cs-conv">
    <div className="cs-convhead">
      <div><span className="fl-ref">{item.ref}</span> <span className={'su-tag ' + (item.status === 'open' ? 'next' : 'done')}>{item.status === 'open' ? 'Open' : 'Answered'}</span>{item.urgent && <span className="su-tag bad" style={{ marginLeft: 6 }}>Urgent</span>}</div>
      <h2>{item.subject}</h2>
      <p className="small muted">{KIND_LABEL[item.kind] ?? 'Question'}{topicTitle(item.topic) ? ` · ${topicTitle(item.topic)}` : ''} · asked by {item.by} on {ago(item.created_at)}
        {item.about && <> · about {item.aboutId && ABOUT[item.aboutKind] ? <Link href={at(ABOUT[item.aboutKind] + item.aboutId)}>{item.about}</Link> : item.about}</>}
        {item.assignee && <> · with {item.assignee}</>}</p>
    </div>
    {item.outcome && <div className="cs-outcome"><b>Outcome</b><span>{item.outcome}</span></div>}
    <ol className="cs-posts">{!posts ? <li className="muted">Loading…</li> : posts.map(p => <li key={p.id} className={p.me ? 'me' : ''}><span className="cs-by">{p.by} · {new Date(p.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{p.via === 'email' ? ' · by email' : ''}</span><div>{linked(p.body)}</div></li>)}</ol>
    {err && <div className="notice bad">{err}</div>}
    {item.status === 'open' && <form className="cs-reply" onSubmit={e => { e.preventDefault(); if (reply.trim()) run(() => api(`/api/orgs/${orgId}/threads/${item.id}`, { method: 'POST', json: { body: reply } }).then(() => setReply(''))) }}>
      <textarea rows={3} value={reply} onChange={e => setReply(e.target.value)} placeholder={steward ? 'Reply to the 1st line…' : 'Add to your question…'} aria-label="Reply" />
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row">{steward && (item.assigned_to ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => api(`/api/orgs/${orgId}/consultations/${item.id}`, { method: 'POST', json: { action: 'unassign' } }))}>Hand it back</button>
          : <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => api(`/api/orgs/${orgId}/consultations/${item.id}`, { method: 'POST', json: { action: 'assign' } }))}>Take it on</button>)}
          {steward && <button type="button" className="btn sm" disabled={busy} onClick={() => setClosing(!closing)}>Close with the outcome</button>}</div>
        <button className="btn primary" disabled={busy || !reply.trim()}>{busy ? 'Sending…' : 'Send'}</button></div>
    </form>}
    {closing && item.status === 'open' && <div className="cs-close">
      <label className="field">What was decided<textarea rows={3} value={outcome} onChange={e => setOutcome(e.target.value)} placeholder="For example: agreed. The threshold stays at £1,000; raising it needs a risk assessment, which we will start in January." /></label>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setClosing(false)}>Cancel</button>
        <button className="btn primary" disabled={busy || outcome.trim().length < 3} onClick={() => run(() => api(`/api/orgs/${orgId}/consultations/${item.id}`, { method: 'POST', json: { action: 'close', outcome } }))}>Close it</button></div>
    </div>}
    {item.status === 'closed' && steward && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => run(() => api(`/api/orgs/${orgId}/threads/${item.id}`, { method: 'PATCH', json: { status: 'open' } }))}>Reopen</button>}
  </div>
}

export function ConsultationCentre ({ orgId, items, today, steward, me, start }: { orgId: string, items: InboxItem[], today: string, steward: boolean, me: string, start?: string }) {
  const router = useRouter()
  const [status, setStatus] = useState<'open' | 'closed' | 'all'>('open'); const [kind, setKind] = useState(''); const [mineOnly, setMineOnly] = useState(false)
  const s = useMemo(() => inboxStats(items, today), [items, today])
  const list = items.filter(i => (status === 'all' || i.status === status) && (!kind || i.kind === kind) && (!mineOnly || i.assigned_to === me))
  const [sel, setSel] = useState<string | null>(items.some(i => i.id === start) ? start! : list[0]?.id ?? null)
  const item = items.find(i => i.id === sel) ?? null
  return <div className="stack">
    <div className="top"><div><h1>Consultation centre</h1><p className="lead">What the 1st line asks the 2nd line: consultations, changes reported to controls, and questions on records. Reply here; the person who asked sees it in GuideMate and by email.</p></div></div>
    <div className="stats">
      <div className="stat card"><span className="stat-label">Open</span><b className="stat-value">{s.open}</b><span className="small muted">{s.unassigned} not yet taken on</span></div>
      <div className="stat card"><span className="stat-label">Urgent</span><b className="stat-value" style={{ color: s.urgent ? 'var(--bad)' : undefined }}>{s.urgent}</b><span className="small muted">open and marked urgent</span></div>
      <div className="stat card"><span className="stat-label">Waiting longest</span><b className="stat-value">{s.oldest === null ? '–' : `${s.oldest} d`}</b><span className="small muted">since the oldest open one was asked</span></div>
      <div className="stat card"><span className="stat-label">Answered</span><b className="stat-value">{s.answered30}</b><span className="small muted">in the last 30 days</span></div>
    </div>
    <div className="cs-wrap">
      <section className="cs-list">
        <div className="cs-filters">
          <div className="fl-tabs" role="tablist">{(['open', 'closed', 'all'] as const).map(k => <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{k === 'open' ? 'Open' : k === 'closed' ? 'Answered' : 'All'}</button>)}</div>
          <select value={kind} onChange={e => setKind(e.target.value)} aria-label="Kind"><option value="">Every kind</option>{s.byKind.map(k => <option key={k.kind} value={k.kind}>{KIND_LABEL[k.kind]} ({k.n} open)</option>)}</select>
          {steward && <label className="small row" style={{ gap: 6 }}><input type="checkbox" checked={mineOnly} onChange={e => setMineOnly(e.target.checked)} />Taken on by me</label>}
        </div>
        {!list.length && <p className="muted" style={{ padding: 12 }}>Nothing here.</p>}
        <ul>{list.map(i => <li key={i.id}><button type="button" className={'cs-item' + (sel === i.id ? ' on' : '')} onClick={() => setSel(i.id)}>
          <span className="cs-itemtop"><span className="fl-ref">{i.ref}</span>{i.urgent && i.status === 'open' && <span className="su-tag bad">Urgent</span>}<span className="cs-kind">{KIND_LABEL[i.kind] ?? 'Question'}</span><span className="muted small" style={{ marginLeft: 'auto' }}>{ago(i.lastPost)}</span></span>
          <b>{i.subject}</b>
          <span className="small muted">{i.by}{i.about ? ` · ${i.about}` : ''} · {i.posts} {i.posts === 1 ? 'message' : 'messages'}{i.assignee ? ` · with ${i.assignee}` : i.status === 'open' ? ' · not taken on' : ''}</span>
        </button></li>)}</ul>
      </section>
      <section className="cs-detail">{item ? <Conversation orgId={orgId} item={item} steward={steward} onChange={() => router.refresh()} /> : <p className="muted">Pick a conversation.</p>}</section>
    </div>
  </div>
}

/** A message with its web links made clickable (an attachment, a policy). */
function linked (text: string) {
  return String(text ?? '').split(/(https?:\/\/[^\s]+)/g).map((part, i) => /^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part.includes('/files?path=') ? 'Open the file ↗' : part}</a> : part)
}
