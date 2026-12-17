// Perfirma, a clickable demo: the completed AR-REC-01 example pages, with made-up data, no login and no database.
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { Mark } from '@/components/Mark'
import { ControlOverview } from '@/components/ControlOverview'
import { FlowchartView } from '@/components/FlowchartView'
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
import { PAGES, here, routeFor, type Page, type View } from './routes'
import { Nav } from '@/components/Nav'
import { Home } from './Home'
import { Welcome } from './Welcome'
import { DocumentationHome } from './Documentation'
import { RiskAssessmentInventory } from './RiskAssessments'
import { DocTasks } from './DocTasks'
import { GovernanceHome } from './Governance'
import { ExecutionHome } from './Execution'
import { ExecutionCentre, ExecutionDash } from './ExecutionCentre'
import { AnalyticsCentre } from './AnalyticsCentre'
import { FlowchartInventory, FlowchartGuide, FlowchartBuilder } from './Flowcharts'
import { FIRST_LINE, SECOND_LINE, type Design } from './designs'
import { RealPage } from './real'
import { mountReport } from './reportRecord'
import REPORT_TEMPLATE from './reportRecord.html'
// A report in the Report (IPE) inventory opens the key report record design, filled with that report (reportRecord).
const REPORT = /^\/it-dependencies\/reports\/[0-9a-f-]{36}$/
import { apiFetch } from './backend/api'
import { uid } from './backend/db'
// The example flowchart's report and AI are the demo's own RPT-014 and AI-003, so their pop-ups open those records.
const withIds = (m: Record<string, any>) => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, { ...r, id: uid(r.ref) }]))
const FLOW_CTX = { ...EX_FLOW_CTX, reports: withIds(EX_FLOW_CTX.reports), ai: withIds(EX_FLOW_CTX.ai) }

const O = 'demo'
/** An app path typed or linked as #/due opens the page the demo draws for it, as the menu's links do. */
const settle = () => { const h = location.hash; if (!h.startsWith('#/')) return; const r = routeFor('/app/demo' + decodeURIComponent(h.slice(1))); if (r && !r.hash.startsWith('/')) history.replaceState(null, '', '#' + r.hash) }
settle()
const read = (): Page => { const h = location.hash.slice(1); return (PAGES.some(p => p.hash === h) ? h : 'start') as Page }
/** An app path in the hash (#/monitoring) runs the platform's own page. */
const readPath = () => location.hash.startsWith('#/') ? decodeURIComponent(location.hash.slice(1)) : null

function Start () {
  return <Home />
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
    case 'control': return <div className="stack"><ControlOverview orgId={O} d={EX_RECORD} example />
      <section className="co-card"><h3>The last six months</h3><ul className="cx-runs">{EX_RUNS.map(([m, r]) => <li key={m} className={r === 'On time' ? '' : 'late'}><i aria-hidden="true">✓</i><b>{m}</b><small>{r}</small></li>)}</ul></section></div>
    case 'flowchart': return <FlowchartView orgId={O} id="example" canEdit={false} demo={{ chart: EX_FLOW, ctx: FLOW_CTX, lanes: EX_LANES, signer: { gl: 'Sam Ortiz', ar: 'Alex Patel', fc: 'Tom Hale' }, talk: EX_TALK } as any} />
    case 'workflow': return <iframe className="demo-frame" src="workflow.html" title="Control workflow: AR-REC-01" />
    case 'landscape': return <div className="stack"><div className="top"><div><h1>System landscape, a completed example</h1>
      <p className="lead">How data moves between the systems, left to right: sources, the ERP, then the tools and reporting that take from it. Open the ERP to see its record.</p></div></div>
      <SystemLandscape orgId={O} map={layout(EX_SYSTEMS, EX_INTERFACES)} open={{ [EX_ERP]: '#erp' }} /></div>
    case 'erp': return <div className="stack"><SystemRecord orgId={O} d={EX_ERP_RECORD} backHref="#landscape" backLabel="System landscape" example /></div>
    case 'ai': return <div className="stack"><KeyRecord orgId={O} type="ai-uses" d={EX_AI_RECORD} backHref="#start" backLabel="Start" example /></div>
    case 'periods': return <div className="stack"><ExecutionView orgId={O} example={{ data: EX_EXEC, today: EX_EXEC_TODAY, stepped: EX_EXEC_STEPPED } as any} /></div>
    case 'run': return <div className="fl"><ExampleRun orgId={O} /></div>
    case 'flowcharts': return <FlowchartInventory />
    case 'flowchart-guide': return <FlowchartGuide />
    case 'flowchart-builder': return <FlowchartBuilder />
    case 'documentation': return <DocumentationHome />
    case 'risk-assessments': return <RiskAssessmentInventory />
    case 'doc-tasks': return <DocTasks />
    case 'governance': return <GovernanceHome />
    case 'analytics': return <AnalyticsCentre />
    case 'execution': return <ExecutionCentre />
    case 'exec-dashboard': return <ExecutionDash />
    case 'confirm': return <ExecutionHome />
    case 'first-line': return <Designs line="1st line" list={FIRST_LINE} />
    case 'second-line': return <Designs line="2nd line" list={SECOND_LINE} />
    default: return <Start />
  }
}

// Everyone in the example company you can sign in as. The 2nd line (the controls team) opens in the 2nd line view,
// everyone else in the 1st line; Lee Carter, the SOX lead, is "Myself".
const PEOPLE: { id: string, name: string, team: string, line: View }[] = [
  { id: 'mr', name: 'Maya Reed', team: 'Financial control', line: 'second' }, { id: 'th', name: 'Tom Hale', team: 'Financial control', line: 'second' },
  { id: 'bz', name: 'Beyonce Zed', team: 'Financial control', line: 'first' },
  { id: 'ap', name: 'Alex Patel', team: 'Accounts receivable', line: 'first' }, { id: 'nk', name: 'Nina Kaur', team: 'Accounts receivable', line: 'first' },
  { id: 'so', name: 'Sam Ortiz', team: 'General ledger', line: 'first' }, { id: 'ps', name: 'Priya Shah', team: 'Revenue and fixed assets', line: 'first' },
  { id: 'jl', name: 'Jordan Lee', team: 'Group reporting', line: 'first' }, { id: 'db', name: 'Dana Brooks', team: 'IT, finance systems', line: 'first' }]
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem('pf-demo-' + k); localStorage.setItem('pf-demo-' + k, v) } catch {} return null }

/** The key report record for one report, drawn by reportRecord.js. */
function ReportRecord ({ id }: { id: string }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { if (el.current) mountReport(el.current, REPORT_TEMPLATE, id, (to: string) => { location.hash = to }) }, [id])
  return <div className="rr" ref={el} />
}

function App () {
  const [page, setPage] = useState<Page>(read)
  const [path, setPath] = useState<string | null>(readPath)
  const [view, setView] = useState<View>(() => store('view') === 'first' ? 'first' : 'second')
  const [as, setAs] = useState<string>(() => store('as') ?? '')
  const [miss, setMiss] = useState('')
  // Entering at Home, the welcome plays first (untangle the threads, Welcome.tsx); a link straight to a page skips it.
  const [welcome, setWelcome] = useState(() => !location.hash || location.hash === '#start')
  here.view = view; here.page = page; here.path = path ? path.split('?')[0] : null
  here.as = PEOPLE.find(p => p.id === as)?.name ?? null
  useEffect(() => {
    const on = () => { settle(); setPage(read()); setPath(readPath()); scrollTo(0, 0) }
    const m = (e: any) => { setMiss(e.detail ?? 'That page isn’t part of the demo.'); setTimeout(() => setMiss(''), 2600) }
    addEventListener('hashchange', on); addEventListener('demo-miss', m)
    return () => { removeEventListener('hashchange', on); removeEventListener('demo-miss', m) }
  }, [])
  const home = () => { if (location.hash === '#start') setPage('start'); else location.hash = 'start' }
  // The 1st line opens as Beyonce Zed, who owns AR-REC-01 and reviews her team's controls; "See it as" picks anyone else, or yourself.
  const pickView = (v: View) => { setView(v); store('view', v); const cur = PEOPLE.find(x => x.id === as), to = cur && cur.line !== v && v === 'second' ? '' : as || (v === 'first' ? 'bz' : ''); setAs(to); store('as', to); home() }
  const pickAs = (id: string) => { setAs(id); store('as', id); const line: View = PEOPLE.find(x => x.id === id)?.line ?? 'second'; setView(line); store('view', line); home() }
  return <div className="shell">
    <aside className="side" aria-label="Navigation">
      <a className="brand" href="#start"><Mark /> perfirma</a>
      <div className="small muted" style={{ padding: '0 10px 6px' }}>Demo · admin</div>
      <label className="viewswitch"><span>View</span>
        <select value={view} onChange={e => pickView(e.target.value as View)} aria-label="Which view">
          <option value="second">2nd line · Compliance</option><option value="first">1st line · Control owner</option></select></label>
      <label className="viewswitch"><span>See it as</span>
        <select value={as} onChange={e => pickAs(e.target.value)} aria-label="See the app as someone else">
          <option value="">Myself · Lee Carter, SOX lead</option>
          {([['second', '2nd line'], ['first', '1st line']] as const).map(([k, g]) => <optgroup key={k} label={g}>{PEOPLE.filter(p => p.line === k).map(p => <option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}</optgroup>)}
        </select></label>
      <Nav key={view + page + path} orgId={O} addOns={[]} showTasks view={view} oversight />
      <div style={{ marginTop: 'auto', padding: '8px 10px' }}><button type="button" className="btn sm" onClick={() => dispatchEvent(new CustomEvent('demo-miss', { detail: 'There’s nothing to sign out of in the demo.' }))}>Sign out</button></div>
    </aside>
    <main className="main">
      {welcome ? null : path && REPORT.test(path) ? <ReportRecord key={path} id={path.split('/').pop()!} />
        : path ? <RealPage key={path + view + as} path={path} />
        // The 1st line's home is the control owner's workspace design, as it is.
        : view === 'first' && page === 'start' ? <iframe key={as} name={'as:' + as} className="demo-frame" src="ownerHome.html#dashboard" title="Control owner workspace" /> : <View key={page} page={page} />}
    </main>
    {miss && <div role="status" className="demo-toast">{miss}</div>}
    {welcome && <Welcome onDone={() => setWelcome(false)} />}
  </div>
}

// Calls to the platform's API run its own route handlers in the browser, on the stand-in database.
const real = window.fetch.bind(window)
window.fetch = ((u: any, o?: any) => typeof u === 'string' && u.startsWith('/api/') ? apiFetch(u, o) : real(u, o)) as any
createRoot(document.getElementById('root')!).render(<App />)
