'use client'
// GuideMate: a control operator asks whether they can use a report or an AI tool
// in a SOX control. Answers come only from the company's inventory, never from a
// model: in the inventory and validated, it links to what the operator needs to
// know; not there, it lets them ask the second line to add it.
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '@/lib/ui/api'
import { answerQuestion, type Answer, type Source } from '@/lib/domain/guideAnswer'
import { blur } from './ExampleRun'
import { asksReportDocs, EX_REPORT, REPORT_Q, reportGuide, type ReportGuide } from '@/lib/domain/example'

export type Known = { id: string, ref: string, name: string, kind: 'report' | 'ai', status: string, tested: boolean, key: boolean, where: string | null, used: number }
type Area = 'any' | 'report' | 'ai'
type Msg = { from: 'me', text: string } | { from: 'bot', text: string, hits?: Known[], ask?: string, ans?: Answer, doc?: ReportGuide, example?: boolean, which?: Known[] }
const STOP = new Set('a an and are be can could for from i in is it me my of on or our report reports the this to use using we what which with ai tool agent model use? can i'.split(' '))
const AREA: Record<Area, { name: string, hello: string, try: string[], placeholder: string }> = {
  any: { name: 'Ask a question', hello: 'Ask anything about SOX, your controls or what to keep as evidence. I answer from approved guidance only: the basics, your control workflows and the company’s policies, and I say where each answer comes from.',
    try: [REPORT_Q, 'What does good evidence look like?', 'What is a material weakness?', 'What happens if I find an exception?'], placeholder: 'Ask a question about SOX or your controls' },
  report: { name: 'Reports', hello: 'Name the report you want to use, or its ID, and I’ll check it in the report inventory.', try: ['Can I use the GL account balance report?', 'Aged debtors report', 'Is RPT-0142 a key report?'], placeholder: 'Which report do you want to use?' },
  ai: { name: 'AI', hello: 'Name the AI tool, agent or model you want to use, and I’ll check it in the AI inventory.', try: ['Can I use the cash matching agent?', 'Copilot for reconciliations', 'Is there an approved AI for invoice matching?'], placeholder: 'Which AI tool do you want to use?' }
}

function answer (q: string, pool: Known[], area: Area): Msg {
  const all = q.toLowerCase().split(/[^a-z0-9-]+/).filter(w => w.length > 1)
  const words = all.filter(w => !STOP.has(w))
  const ws = words.length ? words : all
  const scored = pool.map(k => { const hay = `${k.ref} ${k.name} ${k.where ?? ''}`.toLowerCase(); const n = ws.filter(w => hay.includes(w)).length; return { k, n, exact: hay.includes(q.toLowerCase().trim()) } })
    .filter(x => x.n > 0).sort((a, b) => Number(b.exact) - Number(a.exact) || b.n - a.n)
  const best = scored.length ? scored[0].n : 0
  const hits = scored.filter(x => x.exact || x.n === best && best >= Math.min(2, ws.length)).slice(0, 4).map(x => x.k)
  const thing = area === 'report' ? 'report' : 'AI tool'
  if (!hits.length) return { from: 'bot', text: `I can’t find that ${thing} in the inventory, so it hasn’t been checked for use in a SOX control. Don’t rely on it yet: ask the second line to look at it and, if it is fine, add it to the library.`, ask: q }
  if (hits.length > 1) return { from: 'bot', text: `I found ${hits.length} that could be it. Open the one you mean to see whether you can rely on it, and what to keep as evidence.`, hits }
  const k = hits[0]
  if (k.status === 'approved') return { from: 'bot', text: area === 'report'
    ? (k.tested ? `Yes. ${k.name} is in the inventory and validated, and IT tests how it is built. You only check that you ran it correctly.` : `Yes, with a check each time. ${k.name} is validated, but IT does not test how it is built, so you also check it is complete and accurate when you use it.`)
    : `Yes, with your review. ${k.name} is in the AI inventory and validated. Its suggestions are a starting point: you decide, and you keep a record of what you checked.`, hits }
  return { from: 'bot', text: `${k.name} is in the inventory but not validated yet. Don’t rely on it in a SOX control until the second line has signed it off. You can ask them about it.`, hits, ask: k.name }
}

const ICO: Record<string, string> = {
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>'
}
const Ic = ({ n, s = 16 }: { n: string, s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICO[n] }} />
type Recent = { q: string, at: string }
const when = (at: string) => { const d = new Date(at); const t = new Date(); const day = (x: Date) => x.toISOString().slice(0, 10)
  if (day(d) === day(t)) return 'Today'; const y = new Date(t.getTime() - 864e5); if (day(d) === day(y)) return 'Yesterday'; return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }

export function GuideMate ({ orgId, reports, ai, controls, canAsk, name, initials = '', sources = [], workflows = 0 }: { orgId: string, reports: Known[], ai: Known[], controls: { id: string, ref: string, name: string }[], canAsk: boolean, name: string | null, initials?: string, sources?: Source[], workflows?: number }) {
  const [area, setArea] = useState<Area>('any')
  const [msgs, setMsgs] = useState<Record<Area, Msg[]>>({ any: [], report: [], ai: [] })
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<Recent[]>([])
  const key = `perfirma:guide-recent:${orgId}`
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem(key) ?? '[]')) } catch { setRecent([]) } }, [key])
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs, area])
  const ask = (text: string, as: Area = area) => { const t = text.trim(); if (!t) return
    setMsgs(m => ({ ...m, [as]: [...m[as], { from: 'me', text: t }, as === 'any' ? asksReportDocs(t) ? documenting(t, reports) : guided(t, sources) : answer(t, as === 'report' ? reports : ai, as)] })); setQ('')
    // The questions asked, newest first, kept on this device so they can be asked again.
    setRecent(r => { const n = [{ q: t, at: new Date().toISOString() }, ...r.filter(x => x.q.toLowerCase() !== t.toLowerCase())].slice(0, 8); try { localStorage.setItem(key, JSON.stringify(n)) } catch {} return n }) }
  // A question carried over from the home page is asked on arrival.
  const asked = useRef(false)
  useEffect(() => { if (asked.current) return; const t = new URLSearchParams(window.location.search).get('q'); if (t) { asked.current = true; ask(t.slice(0, 300), 'any') } })
  const submit = (e: FormEvent) => { e.preventDefault(); ask(q) }
  const list = msgs[area]
  const basics = sources.filter(s => s.kind === 'basics').length
  return (
    <div className="gq">
      <aside className="gq-side">
        <button type="button" className="gq-new" onClick={() => { setMsgs(m => ({ ...m, [area]: [] })); setQ(''); document.getElementById('gm-q')?.focus() }}><Ic n="pen" />New question</button>
        <section className="gq-box"><h2>Recent</h2>
          {recent.length ? <ul className="gq-recent">{recent.map(r => <li key={r.q}><button type="button" onClick={() => { setArea('any'); ask(r.q, 'any') }}><span>{r.q}</span><small>{when(r.at)}</small></button></li>)}</ul>
            : <p className="small muted" style={{ margin: 0 }}>Your questions appear here, so you can ask them again.</p>}</section>
        <section className="gq-box"><h2>Answers draw on</h2>
          <ul className="gq-src">
            <li><Ic n="book" /><Link href={`/app/${orgId}/guide/basics`}>Basics guides</Link><small>{basics}</small></li>
            <li><Ic n="doc" /><span>Control narratives</span><small>{workflows}</small></li>
            <li><Ic n="db" /><button type="button" onClick={() => setArea('report')}>Report inventory</button><small>{reports.length}</small></li>
            <li><Ic n="spark" /><button type="button" onClick={() => setArea('ai')}>AI inventory</button><small>{ai.length}</small></li>
          </ul></section>
      </aside>
      <section className="gq-chat">
        <header className="gq-ch"><span className="gq-av bot"><Ic n="spark" s={20} /></span><div><b>Controls assistant</b><span>{area === 'any' ? 'Answers from approved guidance' : area === 'report' ? 'Checks a report in the inventory' : 'Checks an AI tool in the inventory'}</span></div>
          <div className="gq-mode" role="tablist" aria-label="What to ask about">{(['any', 'report', 'ai'] as Area[]).map(a => <button key={a} role="tab" aria-selected={area === a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{a === 'any' ? 'Question' : a === 'report' ? 'Report' : 'AI tool'}</button>)}</div></header>
        <div className="gq-msgs" aria-live="polite">
          <div className="gq-row bot"><span className="gq-av bot sm"><Ic n="spark" s={15} /></span><div className="gq-bub bot">{name && area === 'any' ? `Hi ${name}. ` : ''}{AREA[area].hello}
            {!list.length && <div className="gq-try">{AREA[area].try.map(t => <button key={t} type="button" onClick={() => ask(t)}>{t}</button>)}</div>}</div></div>
          {list.map((m, i) => m.from === 'me'
            ? <div key={i} className="gq-row me"><div className="gq-bub me">{m.text}</div><span className="gq-av me">{initials || 'Me'}</span></div>
            : <div key={i} className="gq-row bot"><span className="gq-av bot sm"><Ic n="spark" s={15} /></span><div className="gq-bub bot"><p>{m.text}</p>
              {m.doc && <ReportDocs g={m.doc} example={!!m.example} />}
              {m.which && m.which.length > 0 && <div className="gq-try"><span>Which report do you mean?</span>{m.which.map(k => <button key={k.id} type="button" onClick={() => ask(`What do I need to document if I use ${k.name} (${k.ref})?`, 'any')}>{k.name}</button>)}</div>}
              {m.ans && <Answered orgId={orgId} a={m.ans} onAsk={t => ask(t)} />}
              {m.hits && <div className="gm-hits">{m.hits.map(k => <Link key={k.id} className="gm-hit" href={`/app/${orgId}/guide/${k.kind}/${k.id}`}>
                <span className={'gm-dot ' + (k.status === 'approved' ? 'ok' : 'wait')} aria-hidden="true" />
                <span><b>{k.name}</b><small>{[k.ref, k.where, k.key && 'Key report', k.status === 'approved' ? 'Validated' : 'Not validated yet', k.used ? `used in ${k.used} control${k.used === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}</small></span>
                <span className="gm-open">What I need to know →</span></Link>)}</div>}
              {m.ask !== undefined && (canAsk ? <AskForm orgId={orgId} area={area} start={m.ask} controls={controls} /> : <p className="gm-note">Ask the second line about it.</p>)}
            </div></div>)}
          <div ref={end} />
        </div>
        <form className="gq-ask" onSubmit={submit}>
          <label htmlFor="gm-q" className="sr-only">{AREA[area].placeholder}</label>
          <input id="gm-q" value={q} onChange={e => setQ(e.target.value)} placeholder={AREA[area].placeholder} autoComplete="off" />
          <button type="submit" aria-label="Ask"><Ic n="send" s={18} /></button>
        </form>
      </section>
    </div>
  )
}

/** What to document when a control uses a report: for the one named, or shown on an example until they say which. */
function documenting (q: string, reports: Known[]): Msg {
  const named = reports.filter(r => q.toLowerCase().includes(r.ref.toLowerCase()) || q.toLowerCase().includes(r.name.toLowerCase()))
  if (named.length === 1) return { from: 'bot', text: `To use ${named[0].name} in a control, keep these five things each time:`, doc: reportGuide(named[0]), hits: named }
  return { from: 'bot', text: 'Keep five things each time, so a reviewer or an auditor could reach the same answer. Here they are on an example report:', doc: EX_REPORT, example: true, which: named.length ? named.slice(0, 6) : reports.slice(0, 6) }
}

function ReportDocs ({ g, example }: { g: ReportGuide, example: boolean }) {
  return <div className="gq-doc"><div className="gq-doch"><Ic n="doc" s={18} /><span><b>{g.report}</b>{g.facts && <small>{g.facts}</small>}</span>{example && <em>Example</em>}</div>
    <ol>{g.points.map(p => <li key={p.title}><b>{p.title}</b><span>{blur(p.text)}</span></li>)}</ol><p><Ic n="shield" s={16} />{g.close}</p></div>
}

/** A question answered from approved guidance: the words, where they come from. */
function guided (q: string, sources: Source[]): Msg {
  const a = answerQuestion(q, sources)
  const text = a.parts.length ? (a.why === 'decision' ? 'Here is what the guidance says. As this is a decision, check it with the second line before you act:' : 'Here is what the guidance says:')
    : 'I can’t find that in the guidance. Rather than guess, ask the controls team: they reply within 3 working days.'
  return { from: 'bot', text, ans: a }
}

function Answered ({ orgId, a, onAsk }: { orgId: string, a: Answer, onAsk: (q: string) => void }) {
  return <div className="gq-ans">
    {a.parts.length > 0 && <ul className="gq-points">{a.parts.map((p, i) => <li key={i}><Ic n="check" s={18} /><span>{p.text}</span></li>)}</ul>}
    {a.sources.length > 0 && <div className="gq-chips">{a.sources.map(s => <Link key={s.id} href={s.href}><Ic n={s.kind === 'basics' ? 'book' : 'doc'} s={15} />{s.kind === 'basics' ? s.title : s.label}</Link>)}</div>}
    {a.consult && <p className="gq-consult"><Ic n="alert" s={16} /><span>{a.why === 'decision' ? 'This is a decision for the controls team.' : 'Not covered by the guidance.'}</span> <Link href={`/app/${orgId}/guide/consult`}>Raise a consultation</Link></p>}
    {a.followUps.length > 0 && <div className="gq-try"><span>You could also ask</span>{a.followUps.map(f => <button key={f} type="button" onClick={() => onAsk(f)}>{f}</button>)}</div>}
  </div>
}

/** Ask the second line whether a report or AI tool can be used, or added to the library. It opens a conversation on the control. */
function AskForm ({ orgId, area, start, controls }: { orgId: string, area: Area, start: string, controls: { id: string, ref: string, name: string }[] }) {
  const thing = area === 'report' ? 'report' : 'AI tool'
  const [what, setWhat] = useState(start.replace(/^(can i use|is there|is)\s+/i, '').replace(/\?$/, ''))
  const [where, setWhere] = useState(''); const [ctl, setCtl] = useState(controls[0]?.id ?? ''); const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [ref, setRef] = useState('')
  if (!controls.length) return <p className="gm-note">To ask the second line, you need a control of your own to ask about. Ask them directly in the meantime.</p>
  if (ref) return <div className="gm-sent">Sent to the second line. They will reply on the control, and add the {thing} to the library if it can be used. Until then, don’t rely on it.</div>
  const send = async () => {
    setBusy(true); setErr('')
    try {
      const r = await api(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: 'control', about_id: ctl, subject: `Can I use ${area === 'report' ? 'a report' : 'an AI tool'}: ${what.trim()}`.slice(0, 200),
        body: [`${area === 'report' ? 'Report' : 'AI tool'}: ${what.trim()}`, where && `${area === 'report' ? 'System' : 'Provider or where it runs'}: ${where}`, why && `What I would use it for: ${why}`].filter(Boolean).join('\n') } })
      setRef(r.id)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="gm-form">
      <b>Ask the second line to check it</b>
      <div className="gm-grid">
        <label className="field">{area === 'report' ? 'The report' : 'The AI tool'}<input value={what} onChange={e => setWhat(e.target.value)} /></label>
        <label className="field">{area === 'report' ? 'Which system it comes from' : 'Provider, or where it runs'}<input value={where} onChange={e => setWhere(e.target.value)} placeholder={area === 'report' ? 'For example: ERP, Workday' : 'For example: Microsoft Copilot'} /></label>
        <label className="field">For which control<select value={ctl} onChange={e => setCtl(e.target.value)}>{controls.map(x => <option key={x.id} value={x.id}>{x.ref} · {x.name}</option>)}</select></label>
      </div>
      <label className="field">What you would use it for<textarea rows={2} value={why} onChange={e => setWhy(e.target.value)} placeholder={area === 'report' ? 'For example: to tie the bank balances to the ledger at month end.' : 'For example: to suggest matches between bank lines and the ledger.'} /></label>
      {err && <div className="notice bad">{err}</div>}
      <div><button type="button" className="btn primary" disabled={busy || !what.trim() || !ctl} onClick={send}>{busy ? 'Sending…' : 'Send to the second line'}</button></div>
    </div>
  )
}
