'use client'
// Set-up's assistant: it takes what is wrong in the files one thing at a time, offers the ways to put it
// right, and makes the change there and then. Not AI: each answer is an option, or the value typed.
import { useEffect, useRef, useState } from 'react'
import { answer, type Action, type Issue } from '@/lib/domain/setupCheck'

type Said = { ask: string, where: string, said: string }
export function SetupAssistant ({ issues, onAct, onUndo, onClose }: { issues: Issue[], onAct: (a: Action, id: string) => void, onUndo?: () => void, onClose: () => void }) {
  const [log, setLog] = useState<Said[]>([]); const [text, setText] = useState(''); const [miss, setMiss] = useState('')
  const now: Issue | undefined = issues[0]; const list = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight }, [log.length, now?.id, miss])
  const root = useRef<HTMLElement>(null); useEffect(() => { root.current?.scrollIntoView({ block: 'nearest' }) }, [])
  const take = (a: Action, said: string) => { if (!now) return; setLog(l => [...l, { ask: now.ask, where: now.where, said }]); setText(''); setMiss(''); onAct(a, now.id) }
  const send = (e: React.FormEvent) => { e.preventDefault(); if (!now || !text.trim()) return; const r = answer(text, now); if (r) take(r.action, r.said)
    else setMiss(now.input?.list ? `I can’t find “${text.trim()}”. Pick one from the list as you type, or say “later”.` : 'I didn’t catch that. Pick one of the answers below.') }
  const back = () => { onUndo?.(); setLog(l => l.slice(0, -1)); setMiss('') }
  return (
    <section ref={root} className="card oc-chat sw-chat" aria-label="Set-up assistant">
      <div className="oc-chathead"><div><b>Fix it with the assistant</b><div className="small muted">{issues.length ? `${issues.length} left. Your own files stay as they are; the change is made in what Perfirma loads.` : 'All done.'}</div></div>
        <span className="row">{onUndo && log.length > 0 && <button type="button" className="oc-lnk" onClick={back}>Undo last answer</button>}<button type="button" className="oc-lnk" onClick={onClose}>Close</button></span></div>
      <div className="oc-log" ref={list} aria-live="polite">
        {log.map((x, i) => <div key={i} className="stack"><div className="oc-bot"><span className="oc-av" aria-hidden="true">P</span><div className="oc-bubble">{x.ask}</div></div><div className="oc-me"><div className="oc-mine">{x.said}</div></div></div>)}
        <div className="oc-bot oc-in" key={now?.id ?? 'done'}><span className="oc-av" aria-hidden="true">P</span><div className="oc-bubble cur">
          {now ? <><span className="small muted">{now.where}</span><span className="oc-ask">{now.ask}</span>{miss && <span className="small" style={{ color: 'var(--warn)' }}>{miss}</span>}</> : <span className="oc-ask">That’s everything{log.length ? ': thank you' : ''}. You can load your files now.</span>}</div></div>
      </div>
      {now && <div className="oc-input stack">
        {now.options.length > 0 && <div className="oc-opts">{now.options.map(o => <button key={o.label} type="button" className="oc-opt sm" onClick={() => take(o.action, o.label)}><span className="oc-ol"><span className="oc-oll">{o.label}</span>{o.sub && <span className="oc-os">{o.sub}</span>}</span></button>)}</div>}
        {now.input && <form className="db-ask" onSubmit={send}><input value={text} onChange={e => { setText(e.target.value); setMiss('') }} placeholder={now.input.placeholder} aria-label={now.input.placeholder} list={now.input.list ? 'sw-list' : undefined} /><button className="btn primary" disabled={!text.trim()}>Send</button>
          {now.input.list && <datalist id="sw-list">{[...new Set(now.input.list)].slice(0, 500).map(x => <option key={x} value={x} />)}</datalist>}</form>}
      </div>}
    </section>
  )
}
