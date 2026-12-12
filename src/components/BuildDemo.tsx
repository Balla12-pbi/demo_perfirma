'use client'
// The assistant, shown building a control's workflow and then its flowchart: one question at a time on
// the left, what it writes on the right. The answers are scripted, so nothing is saved and no model is
// asked. Then the same thing on a control of their own.
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { DEMO_FLOW, DEMO_WORKFLOW, EX, EX_STEPS, type DemoTurn } from '@/lib/domain/example'

type Kind = 'workflow' | 'flowchart'
const SCRIPT: Record<Kind, DemoTurn[]> = { workflow: DEMO_WORKFLOW, flowchart: DEMO_FLOW }

export function BuildDemo ({ orgId, controls, line = '1st line' }: { orgId: string, line?: string, controls: { id: string, ref: string, name: string, started: boolean }[] }) {
  const [kind, setKind] = useState<Kind>('workflow'); const [n, setN] = useState(0); const [play, setPlay] = useState(false); const [note, setNote] = useState(false); const [ctl, setCtl] = useState('')
  const script = SCRIPT[kind]; const done = n >= script.length; const log = useRef<HTMLDivElement>(null)
  const reset = (k: Kind) => { setKind(k); setN(0); setPlay(false); setNote(false) }
  useEffect(() => { if (!play || done) { if (done) setPlay(false); return } const t = setTimeout(() => { setNote(false); setN(x => x + 1) }, 2200); return () => clearTimeout(t) }, [play, n, done])
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [n, kind, note])
  const answer = (i: number) => { if (i === script[n].pick) { setNote(false); setN(n + 1) } else setNote(true) }
  const added = new Set(script.slice(0, n).flatMap(t => t.adds))
  return <>
    <header className="fl-head"><div><span className="fl-eyebrow">{line} · control documentation</span><h1>Build with the assistant</h1>
      <p>It asks, you tap an answer, and it writes the workflow or draws the flowchart as you go. Try it on this example, then on your own control.</p></div></header>
    <div className="bd-bar"><div className="ci-views" role="group" aria-label="What to build">{([['workflow', 'A control workflow'], ['flowchart', 'A flowchart']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => reset(k)}>{l}</button>)}</div>
      <span className="small muted">Example: {EX.ref}, {EX.name}. Nothing is saved.</span>
      <span className="row" style={{ gap: 8, marginLeft: 'auto' }}>{!done && <button type="button" className="btn sm" onClick={() => { setNote(false); setPlay(!play) }}>{play ? 'Pause' : 'Play it for me'}</button>}{n > 0 && <button type="button" className="btn sm" onClick={() => reset(kind)}>Start again</button>}</span></div>
    <div className="bd">
      <section className="bd-chat" aria-label="The conversation"><header><span className="gq-av bot sm" aria-hidden="true">✦</span><b>Assistant</b><small>Question {Math.min(n + 1, script.length)} of {script.length}</small></header>
        <div className="bd-log" ref={log} aria-live="polite">
          {script.slice(0, n + 1).map((t, i) => <div key={kind + i}>
            <div className="bd-bot"><span>{t.ask}{t.hint && <em>{t.hint}</em>}</span></div>
            {i < n ? <div className="bd-me"><span>{t.options[t.pick]}</span></div>
              : <div className="bd-opts">{t.options.map((o, j) => <button key={o} type="button" onClick={() => answer(j)}>{o}</button>)}</div>}</div>)}
          {note && !done && <p className="small muted bd-note">On your own control, that changes the next question. This example follows “{script[n].options[script[n].pick]}”.</p>}
          {done && <div className="bd-bot"><span>{kind === 'workflow' ? 'Sent to Tom. Once approved, anyone covering for you can follow it. Next, I can draw its flowchart.' : 'Sent to both teams. When each has signed its lane, the flowchart is approved.'}</span></div>}
          {done && kind === 'workflow' && <div className="bd-opts"><button type="button" onClick={() => reset('flowchart')}>Draw the flowchart</button></div>}
        </div></section>
      <section className="bd-out" aria-label="What it has made so far"><header><b>{kind === 'workflow' ? 'The workflow' : 'The flowchart'}</b><span className={'su-tag ' + (added.has('sent') ? 'done' : 'next')}>{added.has('sent') ? (kind === 'workflow' ? 'Sent for review' : 'Out for sign-off') : 'Draft'}</span></header>
        {kind === 'workflow' ? <WorkflowDraft added={added} /> : <FlowDraft added={added} />}</section>
    </div>
    <section className="fl-change"><div><b>Now try it on your own control</b><span>{controls.length ? 'It starts from your RCM and any documents you have, so most answers are already filled in. The flowchart is drawn from the finished workflow.' : 'When you own, prepare or review a control, you can start here.'}</span></div>
      {controls.length > 0 && <div className="fl-changepick"><select value={ctl} onChange={e => setCtl(e.target.value)} aria-label="Which control"><option value="">Which control?</option>{controls.map(c => <option key={c.id} value={c.id}>{c.ref} · {c.name}{c.started ? ' (started)' : ''}</option>)}</select>
        {ctl ? <Link className="fl-btn" href={`/app/${orgId}/workflow/${ctl}/guided`}>Start</Link> : <button type="button" className="fl-btn" disabled>Start</button>}</div>}</section>
  </>
}

function WorkflowDraft ({ added }: { added: Set<string> }) {
  const steps = EX_STEPS.filter((_, i) => added.has('s' + (i + 1)))
  return <div className="bd-wf">
    <div className={'bd-part' + (added.has('why') ? ' on' : '')}><small>Why it exists</small>{added.has('why') ? <p>Each month, make sure what customers owe agrees to the general ledger, and that every difference is explained and put right.</p> : <p className="muted">Your first answer goes here.</p>}</div>
    <div className={'bd-part' + (steps.length ? ' on' : '')}><small>The steps</small>{steps.length ? <ol>{EX_STEPS.map((s, i) => added.has('s' + (i + 1)) && <li key={s.title} value={i + 1}><b>{s.title}</b><span>{s.role === 'reviewer' ? `Reviewer, ${EX.reviewer}` : 'Preparer'} · {s.minutes} min · {s.system}</span></li>)}</ol> : <p className="muted">Each step appears as you answer.</p>}</div>
    <div className={'bd-part' + (added.has('s2') ? ' on' : '')}><small>Evidence to keep</small>{added.has('s2') ? <ul>{EX_STEPS.filter((_, i) => added.has('s' + (i + 1))).map(s => <li key={s.file}>{s.file}</li>)}</ul> : <p className="muted">Filled in from the steps.</p>}</div>
  </div>
}

// The flowchart, drawn as the answers come in. Two lanes; the marks show what each step uses.
function FlowDraft ({ added }: { added: Set<string> }) {
  const on = (k: string) => added.has(k); const marks = on('icons')
  const Box = ({ x, y, t, k, m = [] }: { x: number, y: number, t: [string, string?], k: string, m?: [string, string][] }) => !on(k) ? null : <g className="fd-in"><rect x={x} y={y} width="120" height="54" rx="9" className="fd-box" /><text x={x + 60} y={y + (t[1] ? 23 : 31)}>{t[0]}</text>{t[1] && <text x={x + 60} y={y + 39}>{t[1]}</text>}
    {marks && m.map(([c, l], i) => <g key={l}><rect x={x + i * 64} y={y + 60} width="60" height="17" rx="8.5" className={'fd-m ' + c} /><text className="fd-mt" x={x + 30 + i * 64} y={y + 72}>{l}</text></g>)}</g>
  const A = ({ d, k }: { d: string, k: string }) => on(k) ? <path className="fd-a" d={d} markerEnd="url(#fd-h)" /> : null
  return <div className="bd-fl"><svg viewBox="0 0 690 370" role="img" aria-label="The flowchart of AR-REC-01: accounts receivable extracts and compares the balances, investigates if they differ by more than 1,000, and financial control reviews and approves">
    <defs><marker id="fd-h" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" className="fd-hd" /></marker></defs>
    {on('lanes') ? <g className="fd-in"><rect x="1" y="1" width="688" height="236" rx="12" className="fd-lane" /><rect x="1" y="245" width="688" height="122" rx="12" className="fd-lane b" /><text className="fd-ln" x="16" y="24">Accounts receivable{on('sent') ? ' · waiting to sign' : ''}</text><text className="fd-ln" x="16" y="267">Financial control{on('sent') ? ' · waiting to sign' : ''}</text></g> : <text className="fd-empty" x="345" y="180">The flowchart appears here as you answer.</text>}
    {on('start') && <g className="fd-in"><rect x="16" y="69" width="88" height="40" rx="20" className="fd-end" /><text x="60" y="86">Ledgers</text><text x="60" y="101">closed</text></g>}
    <A d="M104 89H134" k="n1" /><Box x={138} y={62} t={['Extract both', 'balances']} k="n1" m={[['r', EX.reportRef], ['s', 'ERP']]} />
    <A d="M258 89H296" k="n2" /><Box x={300} y={62} t={['Compare the', 'balances']} k="n2" m={[['c', EX.ref], ['k', 'Key control']]} />
    <A d="M420 89H462" k="d" />{on('d') && <g className="fd-in"><path d="M526 44L588 89L526 134L464 89z" className="fd-d" /><text x="526" y="86">Within</text><text x="526" y="101">1,000?</text></g>}
    {on('n3') && <><path className="fd-a" d="M526 134V176H462" markerEnd="url(#fd-h)" /><text className="fd-yn" x="540" y="160">No</text></>}<Box x={340} y={150} t={['Find the cause', 'and correct it']} k="n3" />{on('n3') && <path className="fd-a dash" d="M340 190H318V116" markerEnd="url(#fd-h)" />}
    {on('n4') && <><path className="fd-a" d="M588 89H636V268" markerEnd="url(#fd-h)" /><text className="fd-yn" x="606" y="80">Yes</text></>}<Box x={556} y={272} t={['Review and', 'approve']} k="n4" m={[['s', 'Rec tool']]} />
    <A d="M556 299H518" k="end" />{on('end') && <g className="fd-in"><rect x="424" y="279" width="90" height="40" rx="20" className="fd-end" /><text x="469" y="303">Complete</text></g>}
  </svg>{marks && <ul className="fd-key"><li className="c">Control</li><li className="k">Key control</li><li className="r">Report</li><li className="s">System</li></ul>}</div>
}
