'use client'
// A guided conversation on the platform's pattern: progress on the left, one question at a
// time in the middle (pre-filled, saying where the answer came from), the record filling in
// on the right, then a review the flow provides. Answers are kept on this device until sent.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { labelFor, nextOpen, setAns, STATUS_LABEL, statusOf, visibleQs, type GAnswers, type GQ } from '@/lib/domain/guided'

export type Stage = { title: string, sub: string, state: 'done' | 'now' | '' }
export type SummaryRow = { label: string, value: string, q?: string, tag?: { label: string, tone: string } }
const Tick = ({ size = 14 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
export const Mark = ({ t = 'P' }: { t?: string }) => <span className="oc-av" aria-hidden="true">{t}</span>
const read = (k: string): GAnswers | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null } catch { return null } }
const write = (k: string, a: GAnswers | null) => { try { if (a) localStorage.setItem(k, JSON.stringify(a)); else localStorage.removeItem(k) } catch { /* private window */ } }

export function Guided ({ storeKey, eyebrow, title, back, stages, parts, qs, intro, card, custom, know, summary, review, done, initial, onAnswers }: {
  storeKey: string, eyebrow: string, title: string, back?: ReactNode, stages: Stage[], parts: string[], qs: GQ[],
  intro: ReactNode, card?: (q: GQ, a: GAnswers) => ReactNode,
  custom?: (q: GQ, a: GAnswers, answer: (v: unknown) => void) => ReactNode,
  know: ReactNode, summary: (a: GAnswers) => { title: string, rows: SummaryRow[] }[],
  review: (a: GAnswers, goTo: (id: string) => void, restart: () => void) => ReactNode,
  done?: ReactNode, initial?: GAnswers, onAnswers?: (a: GAnswers) => void
}) {
  const [a, setA] = useState<GAnswers>(() => initial ?? {})
  const [editing, setEditing] = useState<string | null>(null)
  const [multi, setMulti] = useState<string[] | null>(null); const [draft, setDraft] = useState<string | null>(null)
  const [restored, setRestored] = useState(false)
  const log = useRef<HTMLDivElement | null>(null)

  useEffect(() => { const kept = read(storeKey); if (kept && Object.keys(kept).length) { setA(kept); setRestored(true) } }, [storeKey])
  useEffect(() => { if (!done) write(storeKey, a); onAnswers?.(a) }, [a, storeKey, done, onAnswers])
  useEffect(() => { if (done) write(storeKey, null) }, [done, storeKey])

  const open = nextOpen(qs, a)
  const curId = editing ?? open
  const cur = qs.find(q => q.id === curId) ?? null
  const mode = done ? 'done' : cur ? 'chat' : 'review'
  useEffect(() => { setMulti(null); setDraft(null) }, [curId])
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }) }, [a, curId])

  const answer = useCallback((q: GQ, v: unknown, skipped = false) => { setA(prev => setAns(qs, prev, q.id, { v, l: skipped ? 'Skipped' : labelFor(q, v), skipped })); setEditing(null) }, [qs])
  const goTo = (id: string) => setEditing(id)
  const restart = () => { setA({}); setEditing(null); setRestored(false); write(storeKey, null) }

  // Keys 1 to 9 pick an option.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!cur || cur.type !== 'single' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement; if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
      const o = (cur.options ?? [])[Number(e.key) - 1]; if (o && !o.disabled) { e.preventDefault(); answer(cur, o.v) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  })

  const vis = visibleQs(qs, a)
  const answered = vis.filter(q => a[q.id]).length
  const tag = (q: GQ) => q.src ? <span className={'oc-tag ' + q.src.tone}>{q.src.label}</span> : null

  // The conversation so far.
  const said: ReactNode[] = []
  let last = -1
  for (const q of vis) {
    const isCur = cur?.id === q.id
    if (!a[q.id] && !isCur) continue
    if (q.part !== last) { said.push(<div key={'p' + q.part} className="oc-div"><span>Part {q.part + 1} · {parts[q.part]}</span></div>); last = q.part }
    if (isCur) break
    said.push(<div key={q.id + 'q'} className="oc-bot"><Mark /><div className="oc-bubble">{q.ask}</div></div>)
    const c = card?.(q, a); if (c) said.push(<div key={q.id + 'c'} className="oc-card">{c}</div>)
    said.push(<div key={q.id + 'a'} className="oc-me"><div className="oc-mine">{a[q.id].l}</div>
      {mode === 'chat' && <button type="button" className="oc-lnk" onClick={() => goTo(q.id)} aria-label={`Change your answer to: ${q.ask}`}>Change</button>}</div>)
  }

  let input: ReactNode = null
  if (cur?.type === 'single') {
    const chosen = a[cur.id]?.v
    input = <div role="group" aria-label="Answer options" className="oc-opts">{(cur.options ?? []).map((o, i) => {
      const on = chosen !== undefined ? chosen === o.v : cur.prefill === o.v
      return <button key={o.v} type="button" className={'oc-opt' + (on ? ' on' : '')} disabled={!!o.disabled} title={o.disabled} onClick={() => answer(cur, o.v)}>
        {i < 9 && <kbd aria-hidden="true">{i + 1}</kbd>}
        <span className="oc-ol"><span className="oc-oll">{o.l}{on && (chosen !== undefined ? <span className="oc-tag mine">Your answer</span> : tag(cur))}</span>{(o.disabled || o.sub) && <span className="oc-os">{o.disabled ?? o.sub}</span>}</span></button>
    })}</div>
  } else if (cur?.type === 'multi') {
    const sel = multi ?? (a[cur.id]?.v as string[] | undefined) ?? (cur.prefill as string[] | undefined) ?? []
    input = <div className="stack" style={{ gap: 10 }}>
      <div role="group" aria-label="Pick all that apply" className="oc-opts">{(cur.options ?? []).map(o => {
        const on = sel.includes(o.v)
        return <button key={o.v} type="button" aria-pressed={on} className={'oc-opt' + (on ? ' on' : '')} onClick={() => setMulti(on ? sel.filter(x => x !== o.v) : [...sel, o.v])}>
          <span className={'oc-box' + (on ? ' on' : '')}>{on && <Tick size={11} />}</span>
          <span className="oc-ol"><span className="oc-oll">{o.l}</span>{o.sub && <span className="oc-os">{o.sub}</span>}</span></button>
      })}</div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>{multi === null && !a[cur.id] && sel.length > 0 && tag(cur)}</span>
        <span className="row" style={{ gap: 8 }}>{cur.optional && <button type="button" className="btn" onClick={() => answer(cur, [], true)}>None of these</button>}
          <button type="button" className="btn primary" disabled={!sel.length} onClick={() => answer(cur, sel)}>{sel.length ? `Done · ${sel.length} picked` : 'Pick at least one'}</button></span></div>
    </div>
  } else if (cur?.type === 'text') {
    const ex = a[cur.id]; const text = draft ?? (ex && !ex.skipped ? String(ex.v) : String(cur.prefill ?? ''))
    input = <div className="stack" style={{ gap: 10 }}>
      <label className="field">Your answer
        <textarea id={`g-${cur.id}`} rows={cur.long ? 6 : 2} value={text} placeholder={cur.placeholder} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !cur.long && !e.shiftKey && text.trim()) { e.preventDefault(); answer(cur, text.trim()) } }} /></label>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="row" style={{ gap: 8 }}>
          {cur.draft && <button type="button" className="btn oc-draft" onClick={() => setDraft(cur.draft!)}>Start from Perfirma’s draft</button>}
          {cur.optional && <button type="button" className="btn" onClick={() => answer(cur, '', true)}>Skip for now</button>}</span>
        <button type="button" className="btn primary" disabled={!text.trim()} onClick={() => answer(cur, text.trim())}>Send</button></div>
    </div>
  } else if (cur?.type === 'custom') input = custom?.(cur, a, v => answer(cur, v)) ?? null

  const rail = <nav aria-label="Progress" className="card oc-rail">
    <div className="oc-prog"><div className="row" style={{ justifyContent: 'space-between' }}><b>Your progress</b>
      <span className="small muted">{mode === 'done' ? 'Sent' : mode === 'review' ? 'Ready to check' : `${answered} of ${vis.length} answered`}</span></div>
      <div className="oc-bar"><span style={{ width: (mode === 'chat' ? Math.round(answered / Math.max(vis.length, 1) * 100) : 100) + '%' }} /></div></div>
    <ol>{[...parts, 'Check and send'].map((name, i) => {
      const inPart = vis.filter(q => q.part === i); const left = inPart.filter(q => !a[q.id]).length
      const isLast = i === parts.length
      const isDone = isLast ? mode === 'done' : inPart.length > 0 && left === 0
      const now = isLast ? mode === 'review' : cur?.part === i
      const st = isLast ? (mode === 'done' ? 'Sent' : now ? 'Check it reads right' : 'See it all before you send') : isDone ? (now ? 'Changing an answer' : 'Done') : !inPart.length ? 'Nothing to ask' : now ? `${left} left` : `${inPart.length} question${inPart.length === 1 ? '' : 's'}`
      return <li key={name} className={now ? 'now' : ''}><span className={'oc-dot' + (isDone ? ' done' : now ? ' now' : '')}>{isDone ? <Tick size={12} /> : i + 1}</span><span className="oc-st"><b>{name}</b><span>{st}</span></span></li>
    })}</ol>
  </nav>

  const side = <aside className="card oc-sum" aria-label="Filling in as you go">
    <div><b>Filling in as you go</b><div className="small muted">Select a line you’ve answered to change it.</div></div>
    {summary(a).map(s => <div key={s.title} className="oc-sumsec"><span className="oc-eyebrow">{s.title}</span>
      {s.rows.map(r => {
        const q = r.q ? qs.find(x => x.id === r.q) : undefined
        const st = q ? statusOf(q, a) : null
        const inner = <><span className="oc-sl"><span>{r.label}</span><b className={r.value ? '' : 'muted'}>{r.value || 'Not yet'}</b></span>
          {r.tag ? <span className={'oc-tag ' + r.tag.tone}>{r.tag.label}</span> : st ? <span className={'oc-pill ' + st}>{STATUS_LABEL[st]}</span> : null}</>
        return q && a[q.id] && mode !== 'done' ? <button key={r.label} type="button" className="oc-srow" onClick={() => goTo(q.id)} aria-label={`Change ${r.label}`}>{inner}</button> : <div key={r.label} className="oc-srow">{inner}</div>
      })}</div>)}
  </aside>

  return <div className="stack oc">
    {back && <div className="small">{back}</div>}
    <header className="card oc-head">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="stack" style={{ gap: 4 }}><span className="oc-eyebrow">{eyebrow}</span><h1 style={{ margin: 0 }}>{title}</h1></div>
        {mode !== 'done' && Object.keys(a).length > 0 && <button type="button" className="btn" onClick={restart}>Start again</button>}
      </div>
      <ol className="oc-stages">{stages.map((s, i) => <li key={s.title} className={s.state}>
        <span className={'oc-dot' + (s.state === 'done' ? ' done' : s.state === 'now' ? ' now warn' : '')}>{s.state === 'done' ? <Tick size={14} /> : i + 1}</span>
        <span className="oc-st"><b>{s.title}</b><span>{s.sub}</span></span></li>)}</ol>
    </header>
    <div className="oc-grid">
      <div className="oc-left">{rail}<div className="card oc-know">{know}</div></div>
      <main className="oc-main">
        {mode === 'chat' && <section className="card oc-chat" aria-label="Conversation">
          <div className="oc-chathead"><div className="row" style={{ gap: 10 }}><Mark /><span className="stack" style={{ gap: 0 }}><b>Perfirma</b>
            <span className="small muted">{cur ? `Part ${cur.part + 1} of ${parts.length} · ${parts[cur.part]}` : ''}</span></span></div>
            {!open && <button type="button" className="btn sm" onClick={() => setEditing(null)}>Back to the review</button>}</div>
          <div ref={log} className="oc-log" aria-live="polite">
            {intro}
            {restored && <div className="oc-bot"><Mark /><div className="oc-bubble">Welcome back. Your earlier answers are kept. <button type="button" className="oc-lnk" onClick={restart}>Start again instead</button></div></div>}
            {said}
            {cur && card?.(cur, a) && <div className="oc-card oc-in">{card(cur, a)}</div>}
            {cur && <div className="oc-bot oc-in"><Mark /><div className="oc-bubble cur">
              <b className="oc-ask">{cur.ask}</b>
              {cur.sub && <span className="muted">{cur.sub}</span>}
              {cur.src && !a[cur.id] && cur.keptLabel && <span className="oc-pre">{tag(cur)}<span>{cur.keptLabel}</span></span>}
              {cur.why && <span className="oc-why"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>Why we ask: {cur.why}</span>}
            </div></div>}
          </div>
          {cur && <div className="oc-input">{input}</div>}
        </section>}
        {mode === 'review' && review(a, goTo, restart)}
        {mode === 'done' && done}
      </main>
      {side}
    </div>
  </div>
}

// One person from the directory: the suggestion first, the rest by name.
export function PersonPick ({ people, suggested, value, exclude, onPick }: { people: { id: string, name: string, title?: string | null }[], suggested?: string, value?: string, exclude?: string, onPick: (id: string) => void }) {
  const [v, setV] = useState(value ?? suggested ?? '')
  const list = [...people].filter(p => p.id !== exclude).sort((a, b) => a.id === suggested ? -1 : b.id === suggested ? 1 : a.name.localeCompare(b.name))
  return <div className="row" style={{ gap: 8 }}>
    <select id="person-pick" aria-label="Person" value={v} onChange={e => setV(e.target.value)} style={{ flex: 1, minWidth: 220 }}>
      <option value="">Choose someone…</option>{list.map(p => <option key={p.id} value={p.id}>{p.name}{p.title ? ` · ${p.title}` : ''}{p.id === suggested ? ' (suggested)' : ''}</option>)}</select>
    <button type="button" className="btn primary" disabled={!v} onClick={() => onPick(v)}>That’s them</button></div>
}
