'use client'
// A centre's own dashboard, built by chatting: the person asks for a figure and the assistant adds it,
// shows it another way, moves it or takes it off. The dashboard is kept for this person in this browser.
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CENTRE_IN, CENTRE_LABEL, EXAMPLES, VIEW_LABEL, interpret, metric, metricsFor, viewsOf, type DashCentre, type Fact, type View, type Widget } from '@/lib/domain/dashBuilder'

type Msg = { who: 'me' | 'bot', text: string }

export function DashBuilder ({ orgId, centre, facts }: { orgId: string, centre: DashCentre, facts: Record<string, Fact> }) {
  const key = `perfirma.dash.${orgId}.${centre}`
  const [ws, setWs] = useState<Widget[]>([]); const [ready, setReady] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ who: 'bot', text: `Tell me what you would like on your ${CENTRE_LABEL[centre]} dashboard, in your own words. For example: “${EXAMPLES[centre][0]}”.` }])
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); if (Array.isArray(v)) setWs(v.filter((w: Widget) => metric(w.metric)?.centre === centre)) } catch { /* start empty */ } setReady(true) }, [key, centre])
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify(ws)) } catch { /* not kept */ } }, [ws, ready, key])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [msgs])

  const say = (t: string) => { const q = t.trim(); if (!q) return
    const r = interpret(q, centre, ws); setWs(r.widgets); setMsgs(m => [...m, { who: 'me', text: q }, { who: 'bot', text: r.reply }]); setText('') }
  const send = (e: FormEvent) => { e.preventDefault(); say(text) }
  const setView = (id: string, view: View) => setWs(xs => xs.map(w => w.id === id ? { ...w, view } : w))
  const shift = (i: number, d: -1 | 1) => setWs(xs => { const ys = [...xs]; const j = i + d; if (j < 0 || j >= ys.length) return xs; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys })
  const drop = (id: string) => setWs(xs => xs.filter(w => w.id !== id))

  return <div className="db">
    <section className="db-board" aria-label="Your dashboard">
      {!ws.length ? <div className="card db-empty"><b>Your dashboard is empty.</b>
        <p className="small muted">Ask the assistant for the figures you want, or start from a suggested set and change it.</p>
        <button type="button" className="btn primary" onClick={() => say('Suggest a dashboard')}>Suggest a dashboard</button></div>
        : <div className="db-grid">{ws.map((w, i) => { const x = metric(w.metric)!; const f = facts[w.metric]
          return <article key={w.id} className={'card db-w ' + w.view}>
            <header className="db-wh"><h3 title={x.about}>{x.title}</h3>
              <span className="db-tools">
                {viewsOf(x.shape).length > 1 && <select aria-label={`Show ${x.title} as`} value={w.view} onChange={e => setView(w.id, e.target.value as View)}>{viewsOf(x.shape).map(v => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}</select>}
                <button type="button" aria-label={`Move ${x.title} up`} disabled={!i} onClick={() => shift(i, -1)}>↑</button>
                <button type="button" aria-label={`Move ${x.title} down`} disabled={i === ws.length - 1} onClick={() => shift(i, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${x.title}`} onClick={() => drop(w.id)}>×</button></span></header>
            <Body f={f} view={w.view} />
          </article> })}</div>}
    </section>

    <aside className="db-chat" aria-label="Dashboard assistant">
      <div className="db-chead"><b>Dashboard assistant</b><span className="small muted">Picks only from the figures of {CENTRE_IN[centre]}</span></div>
      <div className="db-msgs" aria-live="polite">{msgs.map((m, i) => <div key={i} className={'db-m ' + m.who}>{m.text}</div>)}<div ref={end} /></div>
      <div className="db-chips">{[...EXAMPLES[centre], 'Suggest a dashboard', 'Help'].map(e => <button type="button" key={e} onClick={() => say(e)}>{e}</button>)}</div>
      <form className="db-ask" onSubmit={send}><label className="sr-only" htmlFor="db-q">Ask the assistant</label>
        <input id="db-q" value={text} onChange={e => setText(e.target.value)} placeholder="e.g. show it as a table, remove…, move … to the top" autoComplete="off" />
        <button type="submit" className="btn primary" disabled={!text.trim()}>Send</button></form>
      <details className="db-all"><summary>Everything I can show ({metricsFor(centre).length})</summary>
        <ul>{metricsFor(centre).map(x => <li key={x.id}><button type="button" onClick={() => say(x.title)} disabled={ws.some(w => w.metric === x.id)}><b>{x.title}</b><span>{x.about}</span></button></li>)}</ul></details>
    </aside>
  </div>
}

function Body ({ f, view }: { f?: Fact, view: View }) {
  if (!f) return <p className="small muted">Not available right now.</p>
  if (view === 'tile') return <div className="db-tile"><span className="stat-value">{f.value ?? '–'}</span>{f.sub && <span className="small muted">{f.sub}</span>}{f.href && <Link className="small" href={f.href}>Open →</Link>}</div>
  const rows = f.rows ?? []
  if (!rows.length) return <p className="small muted">Nothing to show.</p>
  if (view === 'bars') { const top = Math.max(1, ...rows.map(r => r.n ?? 0))
    return <ul className="db-bars">{rows.slice(0, 12).map(r => <li key={r.label}><span className="db-bl">{r.label}</span><span className="db-bt"><i style={{ width: `${(r.n ?? 0) / top * 100}%` }} /></span><span className="db-bn">{r.n ?? 0}</span></li>)}
      {rows.length > 12 && <li className="small muted">and {rows.length - 12} more</li>}</ul> }
  const nums = rows.some(r => r.n !== undefined)
  return <div className="db-tbl"><table><tbody>{rows.slice(0, 25).map(r => <tr key={r.label}>
    <td>{r.href ? <Link href={r.href}>{r.label}</Link> : r.label}{r.sub && <span className="small muted db-sub">{r.sub}</span>}</td>{nums && <td className="num">{r.n ?? ''}</td>}</tr>)}</tbody></table>
    {rows.length > 25 && <p className="small muted">and {rows.length - 25} more</p>}</div>
}
