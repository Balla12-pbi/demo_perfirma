'use client'
// The flowchart creation guide: nine steps in four phases, one shown at a time, with who does it,
// what happens, what comes out and where in Perfirma it happens.
import Link from 'next/link'
import { useState } from 'react'
import { GUIDE, PHASES } from '@/lib/domain/flowGuide'

export function FlowGuide ({ orgId }: { orgId: string }) {
  const [at, setAt] = useState(0); const s = GUIDE[at]
  return <div className="fg">
    <div className="small"><Link href={`/app/${orgId}/flowcharts`}>← Flowchart inventory</Link></div>
    <div><div className="fi-eye"><Link href={`/app/${orgId}/documentation`}>Documentation Centre</Link> · Flowcharts</div><h1>How a flowchart is made</h1>
      <p className="lead">Nine steps from the sources to an approved flowchart. Choose a step to see who does it and what comes out.</p></div>
    <ol className="fg-rail" aria-label="Phases">{PHASES.map(p => { const steps = GUIDE.filter(x => x.phase === p)
      return <li key={p} className={s.phase === p ? 'on' : steps[steps.length - 1].n < s.n ? 'past' : ''}><span>{p}</span>
        <div>{steps.map(x => <button key={x.n} type="button" aria-current={x.n === s.n ? 'step' : undefined} className={x.n === s.n ? 'on' : ''} onClick={() => setAt(x.n - 1)} title={x.title}>{x.n}</button>)}</div></li> })}</ol>
    <div className="fg-grid">
      <ol className="fg-list">{GUIDE.map(x => <li key={x.n}><button type="button" className={x.n === s.n ? 'on' : ''} onClick={() => setAt(x.n - 1)}><b>{x.n}</b><span>{x.title}<small>{x.phase}</small></span></button></li>)}</ol>
      <section className="card fg-card" aria-live="polite">
        <div className="fg-top"><span className="fg-n">{s.n}</span><div><span className="fr-eye">{s.phase}</span><h2>{s.title}</h2></div></div>
        <div className="fg-who"><span>Who</span>{s.who}</div>
        <h3>What happens</h3><ul>{s.what.map(w => <li key={w}>{w}</li>)}</ul>
        <div className="fg-out"><span>Output</span>{s.output}</div>
        {s.where && <Link className="btn sm" href={`/app/${orgId}${s.where.path}`}>Go to {s.where.label} →</Link>}
        <div className="fg-nav"><button type="button" className="btn sm" disabled={at === 0} onClick={() => setAt(at - 1)}>← Previous</button><span className="small muted">Step {s.n} of {GUIDE.length}</span>
          <button type="button" className="btn sm primary" disabled={at === GUIDE.length - 1} onClick={() => setAt(at + 1)}>Next →</button></div>
      </section>
    </div>
  </div>
}
