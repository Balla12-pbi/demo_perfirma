'use client'
// Confirming an IT system, one person at a time, as a short conversation: compliance
// allocates the owners, IT confirms the technical facts, the business owner confirms how
// finance relies on it, and compliance confirms the ITGC scope. Each person sees the part
// that is theirs, and what the others said with who said it.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { recordPath } from '@/lib/domain/navigation'
import { counts, STATUS_LABEL, statusOf, type GAnswers, type GQ } from '@/lib/domain/guided'
import { allocation, businessPayload, checks, itPayload, PARTS, questions, reportQ, suggestScope, type Part, type SystemData } from '@/lib/domain/systemConfirm'
import { Guided, Mark, PersonPick, type Stage, type SummaryRow } from './Guided'

type Data = SystemData & { part: Part, me: { id: string, name: string } | null, names: { it: string | null, business: string | null }, can: Record<'allocate' | 'it' | 'business' | 'scope', boolean> }
const HOST: Record<string, string> = { on_premise: 'Our own data centre', cloud: 'A provider hosts it', saas: 'A cloud service', hybrid: 'A mix of both' }
const PART_INDEX: Record<string, number> = { allocate: 0, it: 1, business: 2 }

export function SystemConfirm ({ orgId, systemId }: { orgId: string, systemId: string }) {
  const url = `/api/orgs/${orgId}/systems/${systemId}/confirm`
  const [d, setD] = useState<Data | null>(null); const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false); const [sent, setSent] = useState<null | { part: Part, second: string | null }>(null)
  const [scope, setScope] = useState<boolean | null>(null); const [reason, setReason] = useState('')
  const load = useCallback(() => api(url).then(setD).catch(e => setErr(e.message)), [url])
  useEffect(() => { load() }, [load])
  // Freeze the part once loaded: sending moves the record on, and the page then says what happens next.
  const [part, setPart] = useState<Part | null>(null)
  useEffect(() => { if (d && !part) setPart(d.part) }, [d, part])
  const qs = useMemo(() => d && part ? questions(d, part) : [], [d, part])

  if (err) return <div className="notice bad">{err}</div>
  if (!d || !part) return <p className="muted">Loading the system…</p>
  const s = d.system
  const it = d.review?.answers?.it ?? {}; const biz = d.review?.answers?.business ?? {}
  const mayAnswer = part === 'allocate' || part === 'it' || part === 'business' || part === 'scope' ? d.can[part] : false
  const who = part === 'it' ? d.names.it : part === 'business' ? d.names.business : 'compliance'
  const onBehalf = mayAnswer && (part === 'it' || part === 'business') && (!d.me || d.me.name !== who)

  const order = ['waiting_owner', 'waiting_allocation', 'waiting_it', 'waiting_business', 'waiting_compliance', 'validated']
  const at = order.indexOf(d.stage)
  const st = (i: number): Stage['state'] => at > i ? 'done' : at === i ? 'now' : ''
  const stages: Stage[] = [
    { title: 'Raised by control owners', sub: `${d.controls.length} control${d.controls.length === 1 ? '' : 's'} rely on it`, state: at > 0 ? 'done' : 'now' },
    { title: 'Owners allocated', sub: d.names.it ? `IT: ${d.names.it}` : 'By compliance', state: st(1) },
    { title: 'Confirmed by IT', sub: d.names.it ?? 'The IT owner', state: st(2) },
    { title: 'Confirmed by the business owner', sub: d.names.business ?? 'The business owner', state: d.review?.business_owner_person_id || at < 3 ? st(3) : 'done' },
    { title: 'Scope confirmed', sub: d.stage === 'validated' ? (s.status === 'approved' ? 'Validated' : '') : 'Compliance validates it', state: at >= 5 ? 'done' : at === 4 ? 'now' : '' }
  ]

  // The record filling in: this part's answers as they are given, the others' with who gave them.
  const summary = (a: GAnswers) => {
    const mine = (q: string) => part === 'it' || part === 'business' || part === 'allocate' ? qs.find(x => x.id === q) && a[q] ? a[q].l : null : null
    const fromIt = (q: string, fallback: string | null = null): SummaryRow => part === 'it' ? { label: '', value: mine(q) ?? '', q } : { label: '', value: it[q]?.l ?? fallback ?? '', tag: it[q] ? { label: 'From IT', tone: 'it' } : undefined }
    const fromBiz = (q: string): SummaryRow => part === 'business' ? { label: '', value: mine(q) ?? '', q } : { label: '', value: biz[q]?.l ?? '', tag: biz[q] ? { label: 'From the business owner', tone: 'business' } : undefined }
    const named = (label: string, r: SummaryRow) => ({ ...r, label })
    const types = d.reports.map(r => `${r.ref}: ${(part === 'it' ? a[reportQ(r)]?.l : it[reportQ(r)]?.l) ?? 'not said yet'}`)
    return [
      { title: 'Owners', rows: [
        part === 'allocate' ? { label: 'IT owner', value: mine('itowner') ?? '', q: 'itowner' } : { label: 'IT owner', value: d.names.it ?? '', tag: d.names.it ? { label: 'Compliance', tone: 'rcm' } : undefined },
        part === 'allocate' ? { label: 'Business owner', value: mine('bizowner') ?? '', q: 'bizowner' } : { label: 'Business owner', value: (d.names.business ?? '') + (d.review?.business_confirmed_at ? ', confirmed' : ''), tag: d.names.business ? { label: 'Compliance', tone: 'rcm' } : undefined },
        part === 'allocate' ? { label: 'Due', value: mine('due') ?? '', q: 'due' } : { label: 'Due', value: d.review?.due_by ? new Date(d.review.due_by + 'T00:00:00').toLocaleDateString('en-GB') : '' }] as SummaryRow[] },
      { title: 'The system', rows: [
        ...(it.split || qs.some(q => q.id === 'split') ? [named('One or several', fromIt('split'))] : []),
        named('Name', fromIt('name', s.name)), named('Technical name', fromIt('tech', s.technical_name)), named('Where it runs', fromIt('hosting', s.hosting ? HOST[s.hosting] : null)),
        named('SOC 1 report', fromIt('soc')), named('Vendor', fromIt('vendor', s.vendor))] },
      { title: 'What depends on it', rows: [
        { label: 'Controls', value: d.controls.length ? `${d.controls.length}, ${d.controls.filter(c => c.key).length} of them key` : 'None linked', tag: { label: 'From control owners', tone: 'owner' } },
        { label: 'Reports', value: types.length ? types.join('\n') : 'None linked' },
        { label: 'Interfaces', value: d.interfaces.length ? d.interfaces.map(i => i.name).join(', ') : 'None recorded' },
        named('IT processes', fromIt('itgc'))] },
      { title: 'How finance relies on it', rows: [named('Processes', fromBiz('procs')), named('Impact if wrong', fromBiz('crit')), named('Changes coming', fromBiz('change'))] }
    ].map(sec => ({ ...sec, rows: sec.rows.filter(r => r.label) }))
  }

  async function send (body: object, p: Part) {
    setBusy(true); setErr('')
    try { const r = await api(url, { method: 'POST', json: body }); setSent({ part: p, second: r.second_system_id ?? null }); setD(r) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  // A person from the directory, with the suggestion first.
  const custom = (q: GQ, a: GAnswers, answer: (v: unknown) => void) => <PersonPick key={q.id} people={d.people} suggested={q.prefill as string | undefined} value={a[q.id]?.v as string | undefined} onPick={answer} exclude={q.id === 'bizowner' ? (a.itowner?.v as string) : undefined} />

  const know = <><b>How it works</b>
    <span>Each person answers only their part: compliance allocates, IT confirms the technical facts, the business owner says how finance relies on it, and compliance confirms the scope.</span>
    <span>Your answers are kept on this device until you send them.</span>
    {onBehalf && <span className="oc-behalf">You’re answering on behalf of {who}.</span>}</>

  const intro = <>
    <div className="oc-bot"><Mark /><div className="oc-bubble">{part === 'allocate' ? `Control owners named ${s.name} when they confirmed their controls. Before it can be validated it needs an IT owner and a business owner.`
      : part === 'it' ? `Hi${d.me ? ' ' + d.me.name.split(' ')[0] : ''}. ${onBehalf ? `You’re confirming ${s.ref} for ${d.names.it}.` : `You’re the IT owner of ${s.ref}, which ${d.controls.length} finance control${d.controls.length === 1 ? '' : 's'} rely on.`} Compliance needs the technical facts confirmed.`
      : `Hi${d.me ? ' ' + d.me.name.split(' ')[0] : ''}. ${d.names.it ?? 'IT'} has confirmed ${s.name}. A few questions on how finance relies on it, then compliance confirms the scope.`}</div></div>
    <div className="oc-bot"><Mark /><div className="oc-bubble">Most answers are one tap: Perfirma has filled in what it could, and says where each answer came from.</div></div>
    <div className="oc-card"><span className="oc-eyebrow">{s.ref} · {d.controls.length} control{d.controls.length === 1 ? '' : 's'} rely on it</span><b>{s.name}</b>
      <span className="small muted">{d.controls.map(c => `${c.ref}${c.key ? ' (key)' : ''}`).join(', ') || 'No controls linked yet'}{d.reports.length ? ` · Reports: ${d.reports.map(r => r.ref).join(', ')}` : ''}</span></div>
  </>

  const reviewFor = (a: GAnswers, goTo: (id: string) => void) => {
    const n = counts(qs, a)
    const rows = qs.filter(q => a[q.id])
    const payload = part === 'allocate' ? () => send({ part: 'allocate', ...((x => ({ it_owner: x.it_owner, business_owner: x.business_owner, due_by: x.due_by }))(allocation(a))) }, part)
      : part === 'it' ? () => send({ part: 'it', values: itPayload(d, qs, a) }, part) : () => send({ part: 'business', values: businessPayload(qs, a) }, part)
    const next = part === 'allocate' ? `${a.itowner?.l ?? 'The IT owner'} gets a task to confirm the system` : part === 'it' ? (d.names.business ? `${d.names.business} confirms how finance relies on it` : 'Compliance confirms the scope') : 'Compliance confirms the scope'
    return <section className="stack" aria-label="Review">
      <div className="card stack">
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}><Mark /><div className="stack" style={{ gap: 4 }}><h2 style={{ margin: 0 }}>That’s your part. Here it is before you send it.</h2>
          <span className="muted">Change anything that isn’t right. Then {next.charAt(0).toLowerCase() + next.slice(1)}.</span></div></div>
        <div className="row" style={{ gap: 6 }}><span className="oc-pill confirmed">{n.confirmed} confirmed</span><span className="oc-pill changed">{n.changed} changed</span><span className="oc-pill draft">{n.draft} drafts kept</span><span className="oc-pill added">{n.added} answered</span></div>
      </div>
      <div className="card stack">{rows.map(q => { const stx = statusOf(q, a)
        return <div key={q.id} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 8, flexWrap: 'nowrap', gap: 12 }}>
          <span className="stack" style={{ gap: 2, minWidth: 0 }}><span className="small muted">{q.short}</span><span style={{ whiteSpace: 'pre-line' }}>{a[q.id].l}</span></span>
          <span className="row" style={{ gap: 6, flex: 'none' }}><span className={'oc-pill ' + stx}>{STATUS_LABEL[stx]}</span><button type="button" className="oc-lnk" onClick={() => goTo(q.id)}>Change</button></span></div> })}</div>
      {err && <div className="notice bad">{err}</div>}
      <div className="card row" style={{ justifyContent: 'space-between' }}><span className="small muted">{next}.</span>
        <button type="button" className="btn primary" disabled={busy || !mayAnswer} onClick={payload}>{busy ? 'Sending…' : part === 'allocate' ? 'Allocate and send to IT' : 'Send'}</button></div>
    </section>
  }

  // Compliance's part: the whole record, what to look at, and the decision.
  const scopeReview = () => {
    const ck = checks(d); const sug = suggestScope(d); const choice = scope ?? sug.in_scope
    const keptAll = (k: Record<string, any>, tone: 'it' | 'business', label: string) => Object.entries(k).filter(([key]) => !['by', 'at'].includes(key) && k[key]?.l && !k[key]?.skipped).map(([key, x]) =>
      <div key={tone + key} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 6, flexWrap: 'nowrap', gap: 12 }}>
        <span className="stack" style={{ gap: 2, minWidth: 0 }}><span className="small muted">{x.q}</span><span style={{ whiteSpace: 'pre-line' }}>{x.l}</span></span><span className={'oc-tag ' + tone}>{label}</span></div>)
    return <section className="stack" aria-label="Confirm the scope">
      <div className="card stack">
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}><Mark /><div className="stack" style={{ gap: 4 }}><h2 style={{ margin: 0 }}>{s.ref} is ready for you.</h2>
          <span className="muted">{d.names.it ?? 'IT'}{d.review?.business_confirmed_at ? ` and ${d.names.business}` : ''} {d.review?.business_confirmed_at ? 'have' : 'has'} confirmed {d.review?.business_confirmed_at ? 'their parts' : 'their part'}. Check what needs a look, then confirm whether it is in scope for IT general controls.</span></div></div>
        {it.split?.v === 'one' && <div className="notice good small">“{s.name}” is recorded as one system; the other names are modules of it.</div>}
        {ck.length ? ck.map(x => <div key={x.title} className="notice warn small"><b>{x.title}.</b> {x.text}</div>) : <div className="notice good small">Nothing that doesn’t add up.</div>}
      </div>
      <div className="card stack"><h3 style={{ margin: 0 }}>What IT confirmed</h3>{keptAll(it, 'it', 'From IT')}{d.review?.answers?.business && <><h3 style={{ margin: '8px 0 0' }}>What the business owner confirmed</h3>{keptAll(biz, 'business', 'From the business owner')}</>}
        <h3 style={{ margin: '8px 0 0' }}>What depends on it</h3>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{d.controls.map(c => <li key={c.id}><Link href={`/app/${orgId}/control/${c.id}`}>{c.ref}</Link> {c.name}{c.key ? ' (key)' : ''}</li>)}
          {d.reports.map(r => <li key={r.id}><Link href={`/app/${orgId}${recordPath('reports', r.id)}`}>{r.ref}</Link> {r.name}{r.key_report ? ' (key report)' : ''}</li>)}</ul></div>
      <div className="card stack">
        <h2 style={{ margin: 0, fontSize: 18 }}>In scope for IT general controls?</h2>
        <p className="small muted" style={{ margin: 0 }}>Perfirma suggests: {sug.why} You decide.</p>
        <div className="oc-opts" role="group" aria-label="Scope">
          {[true, false].map(v => <button key={String(v)} type="button" className={'oc-opt' + (choice === v ? ' on' : '')} onClick={() => setScope(v)}><span className="oc-ol"><span className="oc-oll">{v ? 'In scope' : 'Out of scope'}{scope === null && sug.in_scope === v && <span className="oc-tag guess">Perfirma’s suggestion</span>}</span>
            <span className="oc-os">{v ? 'Access, change and operations controls are tested for it' : 'Say why: auditors will ask'}</span></span></button>)}</div>
        {!choice && <label className="field">Why it is out of scope<textarea id="scope-why" rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="For example, every figure it produces is checked against a second system" /></label>}
        {err && <div className="notice bad small">{err}</div>}
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted">{ck.length ? `${ck.length} item${ck.length === 1 ? '' : 's'} above stay on the record for follow-up.` : ''}</span>
          <button type="button" className="btn primary" disabled={busy || !d.can.scope || (!choice && !reason.trim())} onClick={() => send({ part: 'scope', in_scope: choice, reason: choice ? null : reason.trim() }, 'scope')}>{busy ? 'Validating…' : 'Confirm the scope and validate'}</button></div>
      </div>
    </section>
  }

  const doneMsg = (title: string, text: string) => <section className="card stack" style={{ alignItems: 'flex-start' }}><h2 style={{ margin: 0 }}>{title}</h2><p style={{ margin: 0 }}>{text}</p>
    <span className="row" style={{ gap: 8 }}><Link className="btn" href={`/app/${orgId}/tasks`}>Back to my tasks</Link><Link className="btn" href={`/app/${orgId}${recordPath('systems', s.id)}`}>Open the record</Link></span></section>
  let done: React.ReactNode = undefined
  if (sent?.part === 'allocate') done = doneMsg('Allocated', `${d.names.it} has a task to confirm ${s.name}${d.review?.due_by ? ` by ${new Date(d.review.due_by + 'T00:00:00').toLocaleDateString('en-GB')}` : ''}. ${d.names.business ? `${d.names.business} follows.` : ''}`)
  if (sent?.part === 'it') done = doneMsg('Sent', `${s.ref} is confirmed by IT.${sent.second ? ' The second system has its own record, with you as IT owner, to confirm next.' : ''} ${d.names.business ? `${d.names.business} confirms how finance relies on it next.` : 'Compliance confirms the scope next.'}`)
  if (sent?.part === 'business') done = doneMsg('Sent', d.review?.business_disputed_at ? 'Compliance has been told it isn’t yours, and will name someone else.' : `Thank you. Compliance confirms the scope of ${s.name} next.`)
  if (sent?.part === 'scope') done = doneMsg(`${s.name} is validated`, `${d.review?.in_scope ? 'It is in scope for IT general controls.' : 'It is out of scope, with your reason recorded.'} Its reports and interfaces can now be signed off.`)
  if (!sent && part === 'validated') done = doneMsg(`${s.name} is validated`, `${d.review?.in_scope ? 'In scope' : 'Out of scope'} for IT general controls. A change to the record sends it back for review.`)
  if (!sent && part === 'waiting') done = doneMsg('Waiting on the control owners', 'This system appears once a control owner confirms that a control relies on it.')
  if (!sent && !done && !mayAnswer) done = doneMsg(`With ${part === 'scope' ? 'compliance' : who ?? 'someone else'}`, `This part is for ${part === 'scope' || part === 'allocate' ? 'compliance' : who}. You’ll see it here once it is done.`)

  return <Guided storeKey={`perfirma:system-confirm:${systemId}:${part}`} eyebrow={`IT system · ${s.ref}${part === 'scope' ? ' · compliance confirms the scope' : ''}`} title={s.name}
    back={<Link href={`/app/${orgId}${recordPath('systems', s.id)}`}>← The record</Link>} stages={stages}
    parts={part === 'allocate' || part === 'it' || part === 'business' ? [PARTS[PART_INDEX[part]]] : ['Compliance confirms the scope']}
    qs={qs} intro={intro} custom={custom} know={know} summary={summary}
    card={(q) => q.id === 'split' ? <span className="small">Named by control owners: <b>{s.name}</b>. {d.controls.map(c => c.ref).join(', ')} rely on it.</span> : null}
    review={(a, goTo) => part === 'scope' ? scopeReview() : reviewFor(a, goTo)} done={done} />
}
