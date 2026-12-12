// Perfirma, a clickable demo: the completed AR-REC-01 example pages, with made-up data, no login and no database.
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Mark } from '@/components/Mark'
import { ExampleLinks } from '@/components/ExampleLinks'
import { ControlOverview } from '@/components/ControlOverview'
import { FlowchartView } from '@/components/FlowchartView'
import { ExampleWorkflow } from '@/components/ExampleWorkflow'
import { SystemLandscape } from '@/components/SystemLandscape'
import { SystemRecord } from '@/components/SystemRecord'
import { KeyRecord } from '@/components/KeyRecord'
import { ExecutionView } from '@/components/ExecutionView'
import { ExampleRun } from '@/components/ExampleRun'
import { EX_RECORD, EX_RUNS, EX_FLOW, EX_FLOW_CTX, EX_LANES, EX_TALK } from '@/lib/domain/exampleFlow'
import { EX_ERP, EX_ERP_RECORD, EX_INTERFACES, EX_SYSTEMS } from '@/lib/domain/exampleSystem'
import { layout } from '@/lib/domain/systemRecord'
import { EX_AI_RECORD } from '@/lib/domain/exampleAi'
import { EX_EXEC, EX_EXEC_STEPPED, EX_EXEC_TODAY } from '@/lib/domain/exampleExecution'
import { PAGES, type Page } from './routes'
import { FIRST_LINE, SECOND_LINE, type Design } from './designs'

const O = 'demo'
const read = (): Page => { const h = location.hash.slice(1); return (PAGES.some(p => p.hash === h) ? h : 'start') as Page }

function Start () {
  return <div className="stack">
    <div className="top"><div><h1>Perfirma, a clickable demo</h1>
      <p className="lead">One control, AR-REC-01 (receivables reconciled to the general ledger), followed through everything Perfirma keeps about it: its record, where it sits in the process, how to perform it, the system and AI it relies on, and each period it was done and signed off.</p></div></div>
    <div className="notice small">Everything here is an example, with made-up people, companies and figures. Nothing is saved: buttons that would change a real record do nothing in the demo.</div>
    <ExampleLinks orgId={O} here={'none' as any} />
    <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}><a className="btn" href="#first-line">1st line designs →</a><a className="btn" href="#second-line">2nd line designs →</a></div>
  </div>
}

function Designs ({ line, list }: { line: string, list: Design[] }) {
  return <div className="stack">
    <div className="top"><div><h1>{line} designs</h1>
      <p className="lead">{line === '1st line' ? 'The screens for the people who own and perform controls.' : 'The screens for the second line: the team that oversees the controls programme.'} Each one opens as its own page.</p></div></div>
    <div className="notice small">These designs open at their claude.ai links, for people they are shared with.</div>
    <div className="demo-designs">{list.map(d => <a key={d.url} className="demo-design" href={d.url} target="_blank" rel="noopener noreferrer"><b>{d.title}</b><small>{d.what}</small><span>Open the design ↗</span></a>)}</div>
  </div>
}

function View ({ page }: { page: Page }) {
  switch (page) {
    case 'control': return <div className="stack"><ExampleLinks orgId={O} here="control" /><ControlOverview orgId={O} d={EX_RECORD} example />
      <section className="co-card"><h3>The last six months</h3><ul className="cx-runs">{EX_RUNS.map(([m, r]) => <li key={m} className={r === 'On time' ? '' : 'late'}><i aria-hidden="true">✓</i><b>{m}</b><small>{r}</small></li>)}</ul></section></div>
    case 'flowchart': return <FlowchartView orgId={O} id="example" canEdit={false} demo={{ chart: EX_FLOW, ctx: EX_FLOW_CTX, lanes: EX_LANES, signer: { gl: 'Sam Ortiz', ar: 'Alex Patel', fc: 'Tom Hale' }, talk: EX_TALK } as any} />
    case 'workflow': return <ExampleWorkflow orgId={O} />
    case 'landscape': return <div className="stack"><div className="top"><div><h1>System landscape, a completed example</h1>
      <p className="lead">How data moves between the systems, left to right: sources, the ERP, then the tools and reporting that take from it. Open the ERP to see its record.</p></div></div>
      <ExampleLinks orgId={O} here="system" /><SystemLandscape orgId={O} map={layout(EX_SYSTEMS, EX_INTERFACES)} open={{ [EX_ERP]: '#erp' }} /></div>
    case 'erp': return <div className="stack"><ExampleLinks orgId={O} here="system" /><SystemRecord orgId={O} d={EX_ERP_RECORD} backHref="#landscape" backLabel="System landscape" example /></div>
    case 'ai': return <div className="stack"><ExampleLinks orgId={O} here="ai" /><KeyRecord orgId={O} type="ai-uses" d={EX_AI_RECORD} backHref="#start" backLabel="Start" example /></div>
    case 'periods': return <div className="stack"><ExecutionView orgId={O} example={{ data: EX_EXEC, today: EX_EXEC_TODAY, stepped: EX_EXEC_STEPPED } as any} /></div>
    case 'run': return <div className="fl"><ExampleRun orgId={O} /></div>
    case 'first-line': return <Designs line="1st line" list={FIRST_LINE} />
    case 'second-line': return <Designs line="2nd line" list={SECOND_LINE} />
    default: return <Start />
  }
}

function App () {
  const [page, setPage] = useState<Page>(read)
  const [miss, setMiss] = useState(false)
  useEffect(() => {
    const on = () => { setPage(read()); scrollTo(0, 0) }
    const m = () => { setMiss(true); setTimeout(() => setMiss(false), 2600) }
    addEventListener('hashchange', on); addEventListener('demo-miss', m)
    return () => { removeEventListener('hashchange', on); removeEventListener('demo-miss', m) }
  }, [])
  return <div className="shell">
    <aside className="side" aria-label="Demo pages">
      <a className="brand" href="#start"><Mark /> perfirma</a>
      <div className="small muted" style={{ padding: '0 10px 6px' }}>Demo · made-up data</div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{PAGES.filter(p => !p.hash.endsWith('line')).map(p => <a key={p.hash} href={'#' + p.hash} aria-current={p.hash === page ? 'page' : undefined} className={p.hash === page ? 'on' : ''}>{p.title}</a>)}</nav>
      <div className="small muted" style={{ padding: '14px 10px 4px' }}>Designs</div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{PAGES.filter(p => p.hash.endsWith('line')).map(p => <a key={p.hash} href={'#' + p.hash} aria-current={p.hash === page ? 'page' : undefined} className={p.hash === page ? 'on' : ''}>{p.title}</a>)}</nav>
    </aside>
    <main className="main"><View key={page} page={page} /></main>
    {miss && <div role="status" className="demo-toast">That page isn’t part of the demo.</div>}
  </div>
}

// Anything that would reach the server answers as a demo instead.
const real = window.fetch.bind(window)
window.fetch = (async (u: any, o?: any) => typeof u === 'string' && u.startsWith('/api/') ? new Response(JSON.stringify({ error: 'Nothing is saved in the demo.' }), { status: 403, headers: { 'content-type': 'application/json' } }) : real(u, o)) as any
createRoot(document.getElementById('root')!).render(<App />)
