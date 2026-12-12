'use client'
// GuideMate · Consultation: ask the second line for advice before acting. Say what it is about,
// which control, from when and how urgent; see what they will need to consider; attach what
// helps; send it. Your requests and their progress are listed below, each opening its conversation.
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { TOPICS, type TopicKey } from '@/lib/domain/consultation'
import type { InboxItem } from '@/lib/api/consultations'
import { Conversation } from './Consultation'
import { FileDrop, type Uploaded } from './FileDrop'

const ICO: Record<string, string> = {
  check: '<path d="m5 12 5 5L20 7"/>', scale: '<path d="M12 3v18M5 21h14M3 7h18"/><path d="m6 7-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>', layers: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>', pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>', clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'
}
const Ic = ({ n, s = 16 }: { n: string, s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICO[n] }} />

type C = [string, string, string] // icon, question, what it means
// What a request is about, as the first line sees it; each maps to how the second line sorts it.
const TYPES: { k: string, l: string, topic: TopicKey, prefix?: string, ask: string, consider: C[] }[] = [
  { k: 'change', l: 'Change to a control', topic: 'change_control', ask: 'What do you want to change, and why?', consider: [
    ['scale', 'Does the control still address the risk?', 'The same risk and assertions, at a precision that would still catch a material error.'],
    ['layers', 'Which other controls rely on it?', 'Reports, estimates and controls that use its result, and the reviewer’s independence.'],
    ['doc', 'Which documents need updating?', 'The RCM, the workflow and the flowchart, from the date it changes.'],
    ['users', 'Does the external auditor need to know?', 'A change during the year usually does, before they test it.']] },
  { k: 'new', l: 'New control', topic: 'scope', prefix: 'New control', ask: 'What is the new control, and which risk does it address?', consider: [
    ['scale', 'Which risk is not covered today?', 'The account, entity and assertion the new control would protect.'],
    ['layers', 'Does it replace or rely on another control?', 'If it replaces one, both may need to run until it is tested.'],
    ['doc', 'Who owns, prepares and reviews it?', 'Different people, with the access and skills it needs.'],
    ['users', 'From when will it run?', 'The auditor tests a new key control for the part of the year it ran.']] },
  { k: 'exception', l: 'Exception or failure', topic: 'other', prefix: 'Exception or failure', ask: 'What happened, which period, and what have you done so far?', consider: [
    ['scale', 'Was the risk still covered?', 'Another control, or a later check, may have caught the same error.'],
    ['layers', 'How big could the error be?', 'The amounts involved, even if nothing went wrong this time.'],
    ['doc', 'What evidence is there?', 'What was done, by whom and when, and what is missing.'],
    ['users', 'Who else needs to know?', 'The control owner now; the second line decides on the auditor.']] },
  { k: 'report', l: 'Report / IPE', topic: 'report', ask: 'Which report would you use, and for what?', consider: [
    ['doc', 'Is the report in the inventory?', 'GuideMate can tell you, and whether it is validated.'],
    ['scale', 'How will you check it is complete and accurate?', 'Its parameters, and its total agreed to the system, each time.'],
    ['layers', 'Is its system in ITGC scope?', 'If not, more checking is needed each time it is used.'],
    ['users', 'Does it need baselining first?', 'A new or changed report may need it before it can be relied on.']] },
  { k: 'threshold', l: 'Threshold', topic: 'threshold', ask: 'Which threshold, from what to what, and why?', consider: [
    ['scale', 'Is it precise enough?', 'Given materiality, would the control still catch a material error?'],
    ['doc', 'Is there a risk assessment?', 'A threshold needs one, approved by the second line.'],
    ['layers', 'Is it the same in every entity?', 'Different thresholds need a reason.'],
    ['users', 'From when?', 'The RCM changes from that date, and the auditor may need to know.']] },
  { k: 'ai', l: 'AI in a control', topic: 'ai', ask: 'Which AI tool, for which step, and what would a person still check?', consider: [
    ['doc', 'Is the AI tool in the inventory?', 'At the version it was validated at.'],
    ['scale', 'What does a person still decide?', 'The AI suggests; someone reviews every flag and a sample.'],
    ['layers', 'Are inputs, outputs and overrides logged?', 'So the review can be evidenced.'],
    ['users', 'Where does the data go?', 'Company or customer data only to approved tools.']] },
  { k: 'evidence', l: 'Evidence', topic: 'evidence', ask: 'What evidence do you keep today, and what are you unsure of?', consider: [
    ['users', 'Does it show who and when?', 'The preparer, the reviewer and the dates.'],
    ['doc', 'Does it show what was looked at?', 'The reports, with their parameters and totals.'],
    ['scale', 'Could someone else re-perform it?', 'And reach the same answer from it alone.'],
    ['layers', 'Where is it kept, and for how long?', 'Where the workflow says, for the retention period.']] },
  { k: 'other', l: 'Other', topic: 'other', ask: 'What do you need advice on?', consider: [
    ['doc', 'What are you trying to do?', 'And by when.'], ['layers', 'Which control, report or system?', 'Name it if there is one.'],
    ['scale', 'What have you checked already?', 'The basics, the workflow, GuideMate.'], ['users', 'Who else is involved?', 'The owner, the reviewer, IT.']] }
]
const STEPS = ['Describe', 'Review what to consider', 'Send to controls team', 'Get advice']
const ROUTE: [string, string][] = [['pen', 'You'], ['inbox', 'Controls team triage'], ['shield', 'Second-line advisor'], ['done', 'Advice to you']]
// The end of this month, the period a request "before period end" is needed by.
const periodEnd = () => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }
const fileName = (path: string) => decodeURIComponent(path.split('/').pop() ?? 'file').replace(/^[0-9a-f-]{36}-/, '')

export function GuideConsult ({ orgId, controls, processes, mine, canAsk }: { orgId: string, controls: { id: string, ref: string, name: string }[], processes: { id: string, name: string }[], mine: InboxItem[], canAsk: boolean }) {
  const router = useRouter()
  const [type, setType] = useState('change')
  const [about, setAbout] = useState(controls[0] ? 'control:' + controls[0].id : '')
  const [from, setFrom] = useState(''); const [question, setQuestion] = useState('')
  const [urgency, setUrgency] = useState<'standard' | 'period' | 'urgent'>('standard')
  const [files, setFiles] = useState<Uploaded[]>([])
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sent, setSent] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const t = TYPES.find(x => x.k === type)!
  const described = question.trim().length >= 10
  const step = sent ? 3 : described ? 1 : 0
  const placeholder = TOPICS.find(x => x.key === t.topic)?.placeholder ?? ''
  const reset = () => { setQuestion(''); setFrom(''); setUrgency('standard'); setFiles([]); setSent(null); setErr('') }
  async function send () {
    setBusy(true); setErr('')
    const [kind, id] = about ? about.split(':') : ['general', null]
    const first = question.trim().split(/(?<=[.?!])\s/)[0]
    const subject = `${t.prefix ? t.prefix + ': ' : ''}${first}`.slice(0, 200)
    const origin = window.location.origin
    const body = [question.trim(), '', `About: ${t.l}`, from.trim() && `From when: ${from.trim()}`,
      `How urgent: ${urgency === 'standard' ? 'Standard (reply in 3 working days)' : urgency === 'period' ? `Before period end (needed by ${periodEnd()})` : 'Urgent: audit or close blocked'}`,
      ...files.map(f => `Attached: ${f.name} ${origin}/api/orgs/${orgId}/files?path=${encodeURIComponent(f.path)}`)].filter((x): x is string => typeof x === 'string').join('\n')
    try {
      const r = await api(`/api/orgs/${orgId}/consultations`, { method: 'POST', json: { topic: t.topic, about_kind: kind, about_id: id, subject, body: body.slice(0, 5000), urgent: urgency === 'urgent' } })
      setSent(r.ref); setOpen(r.id); router.refresh()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const rows = useMemo(() => [...mine].sort((a, b) => b.created_at.localeCompare(a.created_at)), [mine])
  const progress = (i: InboxItem) => i.status !== 'open' ? 4 : i.posts > 1 ? 3 : i.assigned_to ? 2 : 1
  const status = (i: InboxItem) => i.status !== 'open' ? ['Answered', 'good'] : i.posts > 1 ? ['Reply received', 'info'] : ['In review', 'warn']
  const item = mine.find(i => i.id === open)
  return <div className="cq">
    <ol className="cq-steps" aria-label="Progress">{STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>
      <span className="cq-sn">{i < step ? <Ic n="check" s={16} /> : i + 1}</span>{s}</li>)}</ol>
    <div className="cq-grid">
      <section className="cq-card cq-form" aria-label="Your request">
        {sent ? <div className="cq-sent"><span className="cq-big"><Ic n="done" s={26} /></span><h2>Sent to the controls team · {sent}</h2>
          <p>They usually reply within 3 working days, here and by email. Until they do, keep doing things the way they are done today, and note the reference if it matters for your evidence.</p>
          <button type="button" className="cq-btn ghost" onClick={reset}>Ask something else</button></div>
        : <>
          <h2>Your request</h2>
          <fieldset className="cq-f"><legend>What is it about?</legend>
            <div className="cq-types">{TYPES.map(x => <label key={x.k} className={'cq-type' + (type === x.k ? ' on' : '')}><input type="radio" name="cq-type" checked={type === x.k} onChange={() => setType(x.k)} />{x.l}</label>)}</div></fieldset>
          <div className="cq-two">
            <label className="cq-f">Control affected<select id="cq-about" value={about} onChange={e => setAbout(e.target.value)}>
              <option value="">Not about one control</option>
              {controls.length > 0 && <optgroup label="Your controls and your team’s">{controls.map(c => <option key={c.id} value={'control:' + c.id}>{c.ref} · {c.name}</option>)}</optgroup>}
              {processes.length > 0 && <optgroup label="Processes">{processes.map(p => <option key={p.id} value={'process:' + p.id}>{p.name}</option>)}</optgroup>}</select></label>
            <label className="cq-f">From when?<input id="cq-from" value={from} onChange={e => setFrom(e.target.value)} placeholder="For example, January 2027 close" maxLength={80} /></label>
          </div>
          <label className="cq-f">Your question<span className="cq-hint">{t.ask}</span>
            <textarea id="cq-q" rows={4} value={question} onChange={e => setQuestion(e.target.value)} placeholder={placeholder} maxLength={4000} /></label>
          <fieldset className="cq-f"><legend>How urgent is it?</legend>
            <div className="cq-urg">{([['standard', 'Standard', 'Reply in 3 working days'], ['period', 'Before period end', `Needed by ${periodEnd()}`], ['urgent', 'Urgent', 'Audit or close blocked']] as const).map(([k, l, s]) =>
              <label key={k} className={'cq-u' + (urgency === k ? ' on' : '')}><input type="radio" name="cq-urg" checked={urgency === k} onChange={() => setUrgency(k)} /><b>{l}</b><span>{s}</span></label>)}</div></fieldset>
          <div className="cq-f"><span className="cq-lab">Attachments</span>
            {files.length > 0 && <ul className="cq-files">{files.map(f => <li key={f.path}><Ic n="clip" s={14} />{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(x => x.filter(y => y.path !== f.path))}>×</button></li>)}</ul>}
            <FileDrop orgId={orgId} folder="consultations" label="Add a file, such as the current narrative or a sample report (checked for sensitive data before it goes up)" onUploaded={f => { setFiles(x => [...x, f]) }} /></div>
          {err && <div className="notice bad">{err}</div>}
          <div className="cq-foot"><span>Goes to: the controls team (second line). The reply comes here and by email.</span>
            {canAsk ? <button type="button" className="cq-btn" disabled={busy || !described} onClick={send}><Ic n="send" s={16} />{busy ? 'Sending…' : 'Send to controls team'}</button>
              : <span className="small muted">Readers cannot send consultations.</span>}</div>
        </>}
      </section>
      <div className="cq-side">
        <section className="cq-card"><h2 className="cq-h"><Ic n="spark" s={18} />Before you send, consider</h2>
          <ul className="cq-cons">{t.consider.map(([i, q, h]) => <li key={q}><Ic n={i} s={18} /><div><b>{q}</b><span>{h}</span></div></li>)}</ul></section>
        <section className="cq-card"><h2 className="cq-h"><Ic n="arrow" s={18} />Where your request goes</h2>
          <ol className="cq-route">{ROUTE.map(([i, l], k) => <li key={l} className={k === 0 ? 'on' : ''}><span><Ic n={i} s={20} /></span>{l}</li>)}</ol>
          <p className="cq-reply"><Ic n="clock" s={16} />Typical reply: 3 working days</p></section>
      </div>
    </div>
    <section className="stack" style={{ gap: 12 }}>
      <h2 className="cq-h big"><Ic n="inbox" s={20} />My requests</h2>
      {!rows.length ? <p className="muted small">Nothing yet. What you send, and the second line’s replies, will be here.</p>
        : <div className="table-wrap cq-table"><table><thead><tr><th>Ref</th><th>Request</th><th>Control</th><th>Sent</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>{rows.map(i => { const [s, tone] = status(i); const p = progress(i)
            return <tr key={i.id} className={open === i.id ? 'on' : ''} onClick={() => setOpen(open === i.id ? null : i.id)} style={{ cursor: 'pointer' }}>
              <td><button type="button" className="cq-ref" aria-expanded={open === i.id}>{i.ref}</button></td><td>{i.subject}</td><td>{i.about ?? <span className="muted">–</span>}</td>
              <td>{new Date(i.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td>
              <td><span className="cq-prog" aria-label={`Step ${p} of 4`}>{[1, 2, 3, 4].map(n => <i key={n} className={n <= p ? 'on' : ''} />)}</span></td>
              <td><span className={'cq-pill ' + tone}>{s}</span></td></tr> })}</tbody></table></div>}
      {item && <div className="cq-card"><Conversation orgId={orgId} item={item} steward={false} onChange={() => router.refresh()} /></div>}
    </section>
  </div>
}
