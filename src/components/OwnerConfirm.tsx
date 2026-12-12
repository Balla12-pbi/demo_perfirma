'use client'
// The control owner confirms their control as a short conversation: one question at a
// time, most of them pre-filled from the RCM, then everything on one page to check
// before they confirm. Answers are kept on this device until they confirm.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { api } from '@/lib/ui/api'
import {
  acceptedGuesses, answerFor, blockers, checks, isVisible, matrixChanges, nextOf, optionsOf, progress, questions, review, setAnswer, toPayload,
  SRC_LABEL, STEPS, UNSURE, type Answers, type ConfirmData, type Item, type Pick, type Q, type Row
} from '@/lib/domain/ownerConfirm'

const PILL: Record<Row['kind'], string> = { confirmed: 'Confirmed', changed: 'Changed', added: 'Added by you', rcm: 'From the RCM', blank: 'Left blank', todo: 'Not yet' }
const SHOWN = 8
const storeKey = (id: string) => `perfirma:owner-confirm:${id}`
const read = (id: string): Answers | null => { try { const v = localStorage.getItem(storeKey(id)); return v ? JSON.parse(v) : null } catch { return null } }
const write = (id: string, a: Answers | null) => { try { if (a) localStorage.setItem(storeKey(id), JSON.stringify(a)); else localStorage.removeItem(storeKey(id)) } catch { /* private window */ } }
const Tick = ({ size = 14 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
const Mark = () => <span className="oc-av" aria-hidden="true">P</span>

export function OwnerConfirm ({ orgId, controlId }: { orgId: string, controlId: string }) {
  const url = `/api/orgs/${orgId}/controls/${controlId}`
  const [raw, setRaw] = useState<any>(null); const [err, setErr] = useState('')
  const [a, setA] = useState<Answers>({}); const [restored, setRestored] = useState(false)
  const [mode, setMode] = useState<'chat' | 'review' | 'done' | 'handover' | 'handed'>('chat')
  const [editing, setEditing] = useState<string | null>(null); const [back, setBack] = useState(false)
  const [multi, setMulti] = useState<string[] | null>(null); const [draft, setDraft] = useState<string | null>(null)
  const [pick, setPick] = useState<Pick | null>(null); const [fresh, setFresh] = useState(''); const [search, setSearch] = useState('')
  const [agree, setAgree] = useState(false); const [busy, setBusy] = useState(false); const [saveErr, setSaveErr] = useState(''); const [askPass, setAskPass] = useState(false)
  const [noted, setNoted] = useState(false)
  const chat = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    api(url).then(x => {
      setRaw(x)
      const kept = read(controlId); if (kept && Object.keys(kept).length) { setA(kept); setRestored(true) }
    }).catch(e => setErr(e.message))
  }, [url, controlId])

  const d: ConfirmData | null = useMemo(() => raw && ({ control: raw.control, process: raw.process, scope: raw.scope, dependencies: raw.dependencies, inventories: raw.inventories,
    directory: raw.directory, lists: { teams: raw.lists?.teams ?? [], regulations: raw.lists?.regulations ?? [], linked_regulations: raw.lists?.linked_regulations ?? [] },
    preparers: raw.preparers ?? [], reviewers: raw.reviewers ?? [], me: raw.me ?? null }), [raw])
  const qs = useMemo(() => d ? questions(d) : [], [d])
  const flow = nextOf(qs, a)
  // A question being changed comes first; otherwise the next open one.
  const curId = mode === 'chat' ? editing ?? (flow.mode === 'chat' ? flow.cur : null) : null
  const cur = qs.find(q => q.id === curId) ?? null

  // Move on once everything is answered.
  useEffect(() => { if (mode === 'chat' && !editing && flow.mode !== 'chat' && d) setMode(flow.mode === 'handover' ? 'handover' : 'review') }, [mode, editing, flow.mode, d])
  useEffect(() => { if (d && mode !== 'done' && mode !== 'handed') write(controlId, a) }, [a, d, controlId, mode])
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight }) }, [a, curId, mode])
  useEffect(() => { setMulti(null); setDraft(null); setPick(null); setFresh(''); setSearch('') }, [curId])

  const answer = useCallback((q: Q, v: any, extra: Partial<{ skipped: boolean }> = {}) => {
    setA(prev => setAnswer(qs, prev, q.id, { ...answerFor(q, prev, v), ...extra }))
    setEditing(null)
    if (back) { setBack(false); setMode('review') }
  }, [qs, back])
  const goTo = (id: string, fromReview = false) => { setEditing(id); setBack(fromReview); setMode('chat') }

  // Keys 1–9 pick an option.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!cur || cur.type !== 'single' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      const n = Number(e.key); if (!n) return
      const o = visibleOpts(cur)[n - 1]; if (o && !cur.blocked?.(a, o.v)) { e.preventDefault(); answer(cur, o.v) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  })

  if (err) return <div className="notice bad">{err}</div>
  if (!d || !raw) return <p className="muted">Loading the control…</p>
  const c = d.control
  const items = d.inventories
  if (!raw.can_edit) return <div className="stack">
    <div className="small"><Link href={`/app/${orgId}/control/${controlId}`}>← The control</Link></div>
    <div className="notice">Only {c.owner ?? 'the control owner'}, or compliance on their behalf, can confirm {c.control_ref}.</div></div>

  function visibleOpts (q: Q) {
    const all = optionsOf(q, a)
    if (all.length <= SHOWN + 2) return all
    const s = search.trim().toLowerCase()
    const tail = all.filter(o => o.v.startsWith('__'))
    const body = all.filter(o => !o.v.startsWith('__'))
    const chosen = a[q.id]?.v ?? q.prefill
    const hits = s ? body.filter(o => o.l.toLowerCase().includes(s) || (o.sub ?? '').toLowerCase().includes(s)) : [...body.filter(o => o.v === chosen), ...body.filter(o => o.v !== chosen)]
    return [...hits.slice(0, SHOWN), ...tail]
  }

  const prog = progress(qs, a)
  const pct = mode === 'chat' ? Math.round(prog.answered / Math.max(prog.total, 1) * 100) : 100
  const onBehalf = !d.me || d.me.id !== c.owner_person_id
  const wfApproved = raw.workflow?.status === 'approved'
  const confirmed = mode === 'done' || (!!c.confirmed_at && mode !== 'handed')
  const firstName = (d.me?.name ?? '').split(' ')[0]

  // The conversation so far: each answered question, by step.
  const transcript: ReactElement[] = []
  let lastStep = -1
  for (const q of qs) {
    if (!isVisible(q, a, qs)) continue
    const isCur = cur && q.id === cur.id
    if (!a[q.id] && !isCur) continue
    if (a[q.id]?.auto && !isCur) continue
    if (q.step !== lastStep) { transcript.push(<div key={'s' + q.step} className="oc-div"><span>Step {q.step + 1} · {STEPS[q.step]}</span></div>); lastStep = q.step }
    if (isCur) break
    transcript.push(<div key={q.id + 'q'} className="oc-bot"><Mark /><div className="oc-bubble">{q.ask}</div></div>)
    transcript.push(<div key={q.id + 'a'} className="oc-me"><div className="oc-mine">{a[q.id].l}</div>
      {mode === 'chat' && <button type="button" className="oc-lnk" onClick={() => goTo(q.id)} aria-label={`Change your answer to: ${q.ask}`}>Change</button>}</div>)
  }

  const r = review(d, qs, a, items)
  const changes = matrixChanges(d, a)
  const looks = checks(d, a)
  const stops = blockers(d, a)
  const guesses = acceptedGuesses(qs, a)
  const changed = changes.filter(x => x.from !== 'Blank in the RCM'); const filled = changes.filter(x => x.from === 'Blank in the RCM')
  const list = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`

  async function confirm () {
    setBusy(true); setSaveErr('')
    try {
      const res = await api(url, { method: 'PATCH', json: toPayload(d!, qs, a) })
      setNoted(!!res.noted); write(controlId, null); setMode('done')
    } catch (e: any) { setSaveErr(e.message) } finally { setBusy(false) }
  }
  async function handOver () {
    setBusy(true); setSaveErr('')
    const who = a.ownWho?.v === UNSURE ? 'They are not sure who should own it.' : `They suggest ${a.ownWho?.l}.`
    const reason = `${d!.me?.name ?? 'The named owner'} ${a.own?.v === 'doer' ? 'does this control but does not own it' : 'says this is not their control'}. ${who}`
    try { await api(url, { method: 'POST', json: { reason } }); write(controlId, null); setMode('handed') } catch (e: any) { setSaveErr(e.message) } finally { setBusy(false) }
  }
  const startOver = () => { setA({}); setRestored(false); setEditing(null); setBack(false); setAgree(false); setMode('chat'); write(controlId, null) }

  const stepRail = <nav aria-label="Steps" className="card oc-rail">
    <div className="oc-prog"><div className="row" style={{ justifyContent: 'space-between' }}><b>Your progress</b>
      <span className="small muted">{mode === 'handover' || mode === 'handed' ? 'Passed on' : mode === 'done' ? 'Complete' : mode === 'review' ? 'Ready to confirm' : `${prog.answered} of ${prog.total} answered`}</span></div>
      <div className="oc-bar"><span style={{ width: pct + '%' }} /></div></div>
    <ol>{[...prog.steps, { name: STEPS[5], total: 1, left: mode === 'done' ? 0 : 1 }].map((s, i) => {
      const done = i === 5 ? mode === 'done' : s.total > 0 && s.left === 0
      const now = i === 5 ? mode === 'review' : !!cur && cur.step === i
      const off = (mode === 'handover' || mode === 'handed') && i > 0
      const status = off ? 'Not needed' : i === 5 ? (done ? 'Confirmed' : now ? 'Check and confirm' : 'See it all before you confirm')
        : done ? (now ? 'Changing an answer' : 'Done') : !s.total ? 'Nothing to ask' : now ? (s.left === 1 ? '1 question left' : `${s.left} questions left`) : (s.total === 1 ? '1 question' : `${s.total} questions`)
      return <li key={s.name} className={now ? 'now' : ''}><span className={'oc-dot' + (done ? ' done' : now ? ' now' : '')}>{done ? <Tick size={12} /> : i + 1}</span>
        <span className="oc-st"><b>{s.name}</b><span>{status}</span></span></li>
    })}</ol>
  </nav>

  const summary = <aside className="card oc-sum" aria-label="What we'll save">
    <div><b>Your control, filling in as you go</b><div className="small muted">Select a line you’ve answered to change it.</div></div>
    {[...r.fromRcm.filter(s => s.title !== 'Scope'), ...r.byYou].map(s => <div key={s.title} className="oc-sumsec">
      <span className="oc-eyebrow">{s.title}</span>
      {s.rows.filter(x => !(x.kind === 'rcm' && !x.q && ['Control objective', 'Risk', 'Control ID'].includes(x.label))).map(x => {
        const inner = <><span className="oc-sl"><span>{x.label}</span><b className={x.kind === 'todo' ? 'muted' : ''}>{x.label === 'How to do the control' && x.kind !== 'todo' && x.kind !== 'blank' ? `Written · ${x.value.split('\n').filter(Boolean).length} lines` : x.value}</b></span><span className={'oc-pill ' + x.kind}>{PILL[x.kind]}</span></>
        return x.q && a[x.q] ? <button key={x.label} type="button" className="oc-srow" onClick={() => goTo(x.q!)} aria-label={`Change ${x.label}`}>{inner}</button> : <div key={x.label} className="oc-srow">{inner}</div>
      })}
    </div>)}
  </aside>

  const tag = (q: Q) => q.src ? <span className={'oc-tag ' + q.src}>{SRC_LABEL[q.src]}</span> : null

  // The answer area for the current question.
  let inputArea: ReactElement | null = null
  if (cur && cur.type === 'single') {
    const all = optionsOf(cur, a); const opts = visibleOpts(cur); const chosen = a[cur.id]?.v
    inputArea = <div className="stack" style={{ gap: 10 }}>
      {all.length > SHOWN + 2 && <input className="oc-search" placeholder="Search by name" aria-label="Search the list" value={search} onChange={e => setSearch(e.target.value)} />}
      <div role="group" aria-label="Answer options" className="oc-opts">{opts.map((o, i) => {
        const on = chosen !== undefined ? chosen === o.v : cur.prefill === o.v
        const why = cur.blocked?.(a, o.v)
        return <button key={o.v} type="button" className={'oc-opt' + (on ? ' on' : '')} disabled={!!why} title={why ?? undefined} onClick={() => answer(cur, o.v)}>
          {i < 9 && <kbd aria-hidden="true">{i + 1}</kbd>}
          <span className="oc-ol"><span className="oc-oll">{o.l}{on && (chosen !== undefined ? <span className="oc-tag mine">Your answer</span> : tag(cur))}</span>{(why || o.sub) && <span className="oc-os">{why ?? o.sub}</span>}</span>
        </button>
      })}</div>
      {all.length > SHOWN + 2 && !search && <span className="small muted">Showing {SHOWN} of {all.filter(o => !o.v.startsWith('__')).length}. Search to find someone else.</span>}
    </div>
  } else if (cur && cur.type === 'multi') {
    const sel = multi ?? (a[cur.id]?.v as string[] | undefined) ?? (cur.prefill as string[] | undefined) ?? []
    const ex = cur.exclusive ?? []
    inputArea = <div className="stack" style={{ gap: 10 }}>
      <div role="group" aria-label="Pick all that apply" className="oc-opts">{optionsOf(cur, a).map(o => {
        const on = sel.includes(o.v)
        return <button key={o.v} type="button" aria-pressed={on} className={'oc-opt' + (on ? ' on' : '')} onClick={() => setMulti(ex.includes(o.v) ? (on ? [] : [o.v]) : on ? sel.filter(x => x !== o.v) : [...sel.filter(x => !ex.includes(x)), o.v])}>
          <span className={'oc-box' + (on ? ' on' : '')}>{on && <Tick size={11} />}</span>
          <span className="oc-ol"><span className="oc-oll">{o.l}</span>{o.sub && <span className="oc-os">{o.sub}</span>}</span></button>
      })}</div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>{multi === null && cur.src && !a[cur.id] && tag(cur)}</span>
        <button type="button" className="btn primary" disabled={!sel.length} onClick={() => answer(cur, sel)}>{sel.length ? `Done · ${sel.length} picked` : 'Pick at least one'}</button></div>
    </div>
  } else if (cur && cur.type === 'pick') {
    const list = items[cur.kind!] ?? []
    const sel: Pick = pick ?? (a[cur.id]?.v as Pick | undefined) ?? (cur.prefill as Pick | undefined) ?? { ids: [], fresh: [] }
    const s = search.trim().toLowerCase()
    const left = list.filter(x => !sel.ids.includes(x.id) && (!s || `${x.ref} ${x.name}`.toLowerCase().includes(s))).slice(0, SHOWN)
    const name = (x: Item) => x.name && x.name !== x.ref ? `${x.name}` : x.ref
    const addFresh = () => { const v = fresh.trim(); if (!v) return; const hit = list.find(x => x.name.toLowerCase() === v.toLowerCase() || x.ref.toLowerCase() === v.toLowerCase())
      setPick(hit ? { ...sel, ids: [...new Set([...sel.ids, hit.id])] } : { ...sel, fresh: [...new Set([...sel.fresh, v])] }); setFresh('') }
    const count = sel.ids.length + sel.fresh.length
    inputArea = <div className="stack" style={{ gap: 10 }}>
      <div className="oc-chips">{sel.ids.map(id => { const x = list.find(y => y.id === id); return <span key={id} className="oc-chip">{x ? name(x) : 'From the inventory'}<button type="button" aria-label={`Remove ${x ? name(x) : ''}`} onClick={() => setPick({ ...sel, ids: sel.ids.filter(y => y !== id) })}>×</button></span> })}
        {sel.fresh.map(f => <span key={f} className="oc-chip new">{f} <small>new</small><button type="button" aria-label={`Remove ${f}`} onClick={() => setPick({ ...sel, fresh: sel.fresh.filter(y => y !== f) })}>×</button></span>)}
        {!count && <span className="small muted">None picked yet.</span>}
        {pick === null && count > 0 && !a[cur.id] && tag(cur)}</div>
      {list.length > 0 && <>
        {list.length > SHOWN && <input className="oc-search" placeholder="Search the inventory" aria-label="Search the inventory" value={search} onChange={e => setSearch(e.target.value)} />}
        <div className="oc-opts">{left.map(x => <button key={x.id} type="button" className="oc-opt sm" onClick={() => setPick({ ...sel, ids: [...sel.ids, x.id] })}>
          <span className="oc-ol"><span className="oc-oll">+ {name(x)}</span>{x.ref !== x.name && <span className="oc-os">{x.ref}</span>}</span></button>)}</div></>}
      <div className="row" style={{ gap: 8 }}>
        <input className="oc-search" style={{ flex: 1, minWidth: 180 }} placeholder={`Not listed? ${cur.placeholder ?? 'Type its name'}`} aria-label="Add one that is not listed" value={fresh} onChange={e => setFresh(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addFresh() } }} />
        <button type="button" className="btn" disabled={!fresh.trim()} onClick={addFresh}>Add</button></div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">New ones go to the inventory as drafts, for the 2nd line to complete.</span>
        <span className="row" style={{ gap: 8 }}>
          {cur.optional && <button type="button" className="btn" onClick={() => answer(cur, { ids: [], fresh: [] }, { skipped: true })}>Skip for now</button>}
          <button type="button" className="btn primary" onClick={() => answer(cur, sel)}>{count ? `Done · ${count}` : 'None of these'}</button></span></div>
    </div>
  } else if (cur && cur.type === 'text') {
    const existing = a[cur.id]; const text = draft ?? (existing && !existing.skipped ? existing.v : cur.prefill ?? '')
    inputArea = <div className="stack" style={{ gap: 10 }}>
      <label className="field">Your answer
        <textarea id={`oc-${cur.id}`} rows={cur.long ? 6 : 2} value={text} placeholder={cur.placeholder} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !cur.long && !e.shiftKey && text.trim()) { e.preventDefault(); answer(cur, text.trim()) } }} /></label>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="row" style={{ gap: 8 }}>
          {cur.draft && <button type="button" className="btn oc-draft" onClick={() => setDraft(cur.draft!)}>Start from Perfirma’s draft</button>}
          {cur.optional && <button type="button" className="btn" onClick={() => answer(cur, '', { skipped: true })}>Skip for now</button>}</span>
        <button type="button" className="btn primary" disabled={!text.trim()} onClick={() => answer(cur, text.trim())}>Send</button></div>
    </div>
  }

  return (
    <div className="stack oc">
      <div className="small"><Link href={`/app/${orgId}/control/${controlId}`}>← The control</Link></div>
      <header className="card oc-head">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div className="stack" style={{ gap: 4 }}>
            <span className="oc-eyebrow">{c.key_control ? 'Key control' : 'Control'} · {c.control_ref}{d.process ? ` · ${d.process}` : ''}</span>
            <h1 style={{ margin: 0 }}>{c.name}</h1></div>
          {mode !== 'done' && mode !== 'handed' && Object.keys(a).length > 0 && <button type="button" className="btn" onClick={startOver}>Start again</button>}
        </div>
        <ol className="oc-stages">
          <li className="done"><span className="oc-dot done"><Tick size={14} /></span><span className="oc-st"><b>Drafted</b><span>From the RCM import</span></span></li>
          <li className={confirmed ? 'done' : 'now'}><span className={'oc-dot ' + (confirmed ? 'done' : 'now warn')}>{confirmed ? <Tick size={14} /> : 2}</span>
            <span className="oc-st"><b>Confirmed by owner</b><span>{mode === 'done' ? `Confirmed by ${d.me?.name ?? 'you'} · just now` : mode === 'handed' ? 'Sent back to the 2nd line' : c.confirmed_at ? `Last confirmed ${new Date(c.confirmed_at).toLocaleDateString('en-GB')}` : `Waiting for ${c.owner ?? 'the owner'}`}</span></span></li>
          <li className={wfApproved ? 'done' : ''}><span className={'oc-dot' + (wfApproved ? ' done' : '')}>{wfApproved ? <Tick size={14} /> : 3}</span>
            <span className="oc-st"><b>Workflow approved by 2nd line</b><span>{wfApproved ? 'Approved' : 'After the owner'}</span></span></li>
        </ol>
      </header>

      <div className="oc-grid">
        <div className="oc-left">{stepRail}
          <div className="card oc-know"><b>Good to know</b>
            <span>Your answers are kept on this device as you go, so you can stop and come back.</span>
            <span>Anything you change from the matrix goes to the 2nd line, who update the GRC.</span>
            {onBehalf && <span className="oc-behalf">You’re confirming on behalf of {c.owner ?? 'the owner'}.</span>}</div>
        </div>

        <main className="oc-main">
          {(mode === 'chat' || mode === 'handover' || mode === 'handed') && <section className="card oc-chat" aria-label="Confirmation">
            <div className="oc-chathead"><div className="row" style={{ gap: 10 }}><Mark /><span className="stack" style={{ gap: 0 }}><b>Perfirma</b>
              <span className="small muted">{mode !== 'chat' ? 'Passed on to the 2nd line' : cur ? `Step ${cur.step + 1} of 6 · ${STEPS[cur.step]}` : `Confirming ${c.control_ref}`}</span></span></div>
              {mode === 'chat' && flow.mode === 'review' && <button type="button" className="btn sm" onClick={() => { setEditing(null); setBack(false); setMode('review') }}>Back to review</button>}</div>

            <div ref={chat} className="oc-log" aria-live="polite">
              <div className="oc-bot"><Mark /><div className="oc-bubble">{firstName ? `Hi ${firstName}. ` : ''}{onBehalf ? `You’re confirming ${c.control_ref} for ${c.owner ?? 'its owner'}. ` : 'The risk and control matrix names you as the owner of the control below, so we need you to confirm a few things before the 2nd line signs off its workflow. '}</div></div>
              <div className="oc-bot"><Mark /><div className="oc-bubble">It takes about five minutes. Perfirma has filled in what it could, so many answers are one tap, and you’ll see everything together at the end.</div></div>
              <div className="oc-card">
                <div className="row" style={{ gap: 8 }}>{c.key_control && <span className="oc-key">KEY</span>}<span className="oc-eyebrow">{[c.control_ref, d.process, c.frequency?.replace(/_/g, ' ')].filter(Boolean).join(' · ')}</span></div>
                <b>{c.name}</b>{c.description && <p>{c.description}</p>}
                <span className="small muted">{[c.risk_description && `Protects against: ${c.risk_description}`, d.scope.entities.length && `Covers ${d.scope.entities.length} ${d.scope.entities.length === 1 ? 'entity' : 'entities'}`].filter(Boolean).join(' · ')}</span>
              </div>
              {restored && mode === 'chat' && <div className="oc-bot"><Mark /><div className="oc-bubble">Welcome back. Your earlier answers are kept. <button type="button" className="oc-lnk" onClick={startOver}>Start again instead</button></div></div>}
              {transcript}
              {cur && <div className="oc-bot oc-in"><Mark /><div className="oc-bubble cur">
                <b className="oc-ask">{cur.ask}</b>
                {cur.sub && <span className="muted">{cur.sub}</span>}
                {cur.prefillText && !a[cur.id] && cur.src && <span className="oc-pre">{tag(cur)}<span>{cur.prefillText}</span></span>}
                {cur.why && <span className="oc-why"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>Why we ask: {cur.why}</span>}
              </div></div>}
              {(mode === 'handover' || mode === 'handed') && <div className="oc-bot oc-in"><Mark /><div className="oc-bubble stack" style={{ gap: 10 }}>
                {mode === 'handover' ? <><b>Thanks, that’s all we need from you.</b>
                  <span>{a.ownWho?.v === UNSURE ? 'I’ll ask the 2nd line to find the right owner.' : `I’ll ask the 2nd line to reassign it to ${a.ownWho?.l}.`} You won’t get any more reminders about {c.control_ref}.</span>
                  {saveErr && <div className="notice bad small">{saveErr}</div>}
                  <span className="row" style={{ gap: 8 }}><button type="button" className="btn primary" disabled={busy} onClick={handOver}>{busy ? 'Sending…' : 'Send to the 2nd line'}</button>
                    <button type="button" className="oc-lnk" onClick={() => { const x = { ...a }; delete x.own; delete x.ownWho; setA(x); setMode('chat') }}>Undo, it is my control after all</button></span></>
                  : <><b>Sent.</b><span>The 2nd line has been asked to reassign {c.control_ref}. You’ll see their answer under “What has been sent to the second line” on your home page.</span>
                    <span><Link className="btn" href={`/app/${orgId}`}>Back to my controls</Link></span></>}
              </div></div>}
            </div>
            {cur && <div className="oc-input">{inputArea}</div>}
          </section>}

          {mode === 'review' && <section className="stack" aria-label="Review">
            <div className="card stack">
              <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}><Mark />
                <div className="stack" style={{ gap: 6 }}><h2 style={{ margin: 0 }}>That’s everything. Here’s the full picture.</h2>
                  <p className="muted" style={{ margin: 0 }}>Check it over and change anything that isn’t right. Once you confirm, it goes to the 2nd line to approve the workflow.</p></div></div>
              <div className="oc-chips oc-indent">
                <span className="oc-pill big confirmed">{r.count.confirmed} confirmed from the RCM</span><span className="oc-pill big changed">{r.count.changed} changed</span>
                <span className="oc-pill big added">{r.count.added} added by you</span>{r.count.blank > 0 && <span className="oc-pill big blank">{r.count.blank} left blank</span>}</div>
              {(changed.length > 0 || filled.length > 0) && <div className="oc-note oc-indent">{changed.length > 0 && <>You changed {list(changed.map(x => x.label))} from what the matrix says. </>}{filled.length > 0 && <>You filled in {list(filled.map(x => x.label))}, which the matrix left blank. </>}The 2nd line will see this and update the GRC; there’s nothing else for you to do.</div>}
              {guesses.length > 0 && <div className="small muted oc-indent">You kept Perfirma’s guesses for {list(guesses)}. The 2nd line sees which answers were our guesses.</div>}
            </div>

            {looks.length > 0 && <div className="card stack oc-looks"><div><b>Worth a second look</b><div className="small muted">Some answers don’t sit well together. Change one, or keep it as it is: the 2nd line sees these notes either way.</div></div>
              <div className="oc-lookgrid">{looks.map(x => <div key={x.title} className="oc-look"><b>{x.title}</b><span>{x.text}</span><button type="button" className="oc-lnk" onClick={() => goTo(x.q, true)}>Look again</button></div>)}</div></div>}

            <div className="oc-cols">{[{ title: 'From the risk and control matrix', sub: 'Lines you didn’t answer change in the GRC. Lines you changed are flagged to the 2nd line.', sections: r.fromRcm },
              { title: 'Completed by you', sub: 'Usually not in the matrix: who does it, how, with which systems, and where the evidence goes.', sections: r.byYou }].map(col =>
              <div key={col.title} className="stack" style={{ gap: 12 }}>
                <div className="stack" style={{ gap: 2 }}><span className="oc-eyebrow dark">{col.title}</span><span className="small muted">{col.sub}</span></div>
                {col.sections.map(s => <div key={s.title} className="card oc-sec"><span className="oc-eyebrow brand">{s.title}</span>
                  {s.rows.map(x => <div key={x.label} className="oc-row">
                    <div className="oc-rv"><span className="small muted">{x.label}</span>
                      {x.before && <span className="oc-diff"><s>{x.before}</s> →</span>}
                      <span className={x.kind === 'todo' ? 'muted oc-val' : 'oc-val'}>{x.value}</span></div>
                    <div className="oc-ra"><span className={'oc-pill ' + x.kind}>{PILL[x.kind]}</span>{x.q && <button type="button" className="oc-lnk" onClick={() => goTo(x.q!, true)} aria-label={`Change ${x.label}`}>Change</button>}</div>
                  </div>)}</div>)}
              </div>)}</div>

            <div className="card oc-confirm">
              {stops.length > 0 && <div className="notice bad small stack" style={{ gap: 4 }}>{stops.map(x => <span key={x.text}>{x.text} <button type="button" className="oc-lnk" onClick={() => goTo(x.q, true)}>Go to the question</button></span>)}</div>}
              {saveErr && <div className="notice bad small">{saveErr}</div>}
              <div className="row" style={{ justifyContent: 'space-between', gap: 16 }}>
                <label className="oc-agree"><input id="oc-agree" type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
                  <span>{onBehalf ? `I am confirming for ${c.owner ?? 'the owner'}, and the information above is right to the best of my knowledge.` : 'I own this control, and the information above is right to the best of my knowledge.'}</span></label>
                <div className="row" style={{ gap: 8 }}>
                  {!onBehalf && (askPass
                    ? <span className="row small" style={{ gap: 8 }}>Pass it on? Your answers are kept.<button type="button" className="btn sm" onClick={() => { setAskPass(false); goTo('own', false) }}>Yes, pass it on</button><button type="button" className="btn sm" onClick={() => setAskPass(false)}>No</button></span>
                    : <button type="button" className="btn" onClick={() => setAskPass(true)}>This isn’t my control</button>)}
                  <button type="button" className="btn primary" disabled={!agree || busy || stops.length > 0} onClick={confirm}>{busy ? 'Confirming…' : 'Confirm as owner'}</button></div>
              </div>
              <span className="small muted">Perfirma suggested some of these answers. Only your confirmation counts; Perfirma never confirms anything itself.</span>
            </div>
          </section>}

          {mode === 'done' && <section className="card oc-done oc-in" aria-label="Confirmed">
            <span className="oc-big"><Tick size={30} /></span>
            <h2 style={{ margin: 0 }}>You’ve confirmed {c.control_ref}</h2>
            <p className="muted">{firstName ? `Thanks, ${firstName}. ` : ''}The 2nd line will now approve the workflow. We’ll only come back to you if something needs a second look.{noted ? ' Your changes and notes went to them as a message.' : ''}</p>
            <div className="oc-chips" style={{ justifyContent: 'center' }}><span className="oc-pill big confirmed">{r.count.confirmed} confirmed from the RCM</span><span className="oc-pill big changed">{r.count.changed} changed</span><span className="oc-pill big added">{r.count.added} added by you</span></div>
            <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
              <Link className="btn primary" href={`/app/${orgId}`}>Back to my controls</Link>
              <Link className="btn" href={`/app/${orgId}/workflow/${controlId}`}>How to do it</Link>
              <Link className="btn" href={`/app/${orgId}/control/${controlId}`}>See what I confirmed</Link></div>
          </section>}
        </main>

        {(mode === 'chat') && <div className="oc-right">{summary}</div>}
      </div>
    </div>
  )
}
