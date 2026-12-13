// The platform's own pages, run in the browser as they are: each is the server page from src/app, called with its
// params and awaited here, reading the example company through the demo's stand-in database (backend/db.ts).
import { cloneElement, isValidElement, useEffect, useState, type ReactNode } from 'react'
import { DemoNotFound, DemoRedirect } from './shims/navigation'
import { routeFor } from './routes'
import { ORG_ID } from './backend/db'
import GovDashboard from '@/app/app/[orgId]/governance/dashboard/page'
import DocDashboard from '@/app/app/[orgId]/documentation/dashboard/page'
import Due from '@/app/app/[orgId]/due/page'
import Monitoring from '@/app/app/[orgId]/monitoring/page'
import MasterData from '@/app/app/[orgId]/master_data/page'
import Access from '@/app/app/[orgId]/access/page'
import Communication from '@/app/app/[orgId]/communication/page'
import Consultation from '@/app/app/[orgId]/consultation/page'
import GuideHome from '@/app/app/[orgId]/guide/page'
import GuideManage from '@/app/app/[orgId]/guide/manage/page'
import GuideBasics from '@/app/app/[orgId]/guide/basics/page'
import GuideAsk from '@/app/app/[orgId]/guide/ask/page'
import GuideConsult from '@/app/app/[orgId]/guide/consult/page'
import GuideConsultations from '@/app/app/[orgId]/guide/consultations/page'
import GuideTraining from '@/app/app/[orgId]/guide/training/page'
import GuideItem from '@/app/app/[orgId]/guide/[kind]/[id]/page'
import Logs from '@/app/app/[orgId]/logs/page'
import Centre from '@/app/app/[orgId]/[centre]/page'
import AnalyticsHome from '@/app/app/[orgId]/analytics/page'
import AnDashboard from '@/app/app/[orgId]/analytics/dashboard/page'
import AnIntegrity from '@/app/app/[orgId]/analytics/integrity/page'
import AnEfficiency from '@/app/app/[orgId]/analytics/efficiency/page'
import AnRisk from '@/app/app/[orgId]/analytics/risk/page'
import AnScenario from '@/app/app/[orgId]/analytics/scenario/page'
import AnPerformance from '@/app/app/[orgId]/analytics/performance/page'
import DataPage from '@/app/app/[orgId]/data/page'
import Dependencies from '@/app/app/[orgId]/it-dependencies/page'
import DependencyType from '@/app/app/[orgId]/it-dependencies/[type]/page'
import MyTasks from '@/app/app/[orgId]/my/tasks/page'
import Tasks from '@/app/app/[orgId]/tasks/page'
import Setup from '@/app/app/[orgId]/setup/page'
import ExecDashboard from '@/app/app/[orgId]/execution/dashboard/page'
// The first line's own pages, and the records they open.
import MyControls from '@/app/app/[orgId]/my/controls/page'
import MyFlowcharts from '@/app/app/[orgId]/my/flowcharts/page'
import MyAssistant from '@/app/app/[orgId]/my/assistant/page'
import MyExecution from '@/app/app/[orgId]/my/execution/page'
import MyIt from '@/app/app/[orgId]/my/it/page'
import MyItTab from '@/app/app/[orgId]/my/it/[tab]/page'
import ControlsHome from '@/app/app/[orgId]/controls/page'
import ControlsInventory from '@/app/app/[orgId]/controls/inventory/page'
import ControlPage from '@/app/app/[orgId]/control/[controlId]/page'
import ConfirmControl from '@/app/app/[orgId]/control/[controlId]/confirm/page'
import WorkflowPage from '@/app/app/[orgId]/workflow/[controlId]/page'
import ChartPage from '@/app/app/[orgId]/chart/[id]/page'
import SystemPage from '@/app/app/[orgId]/it-systems/[id]/page'
import AiUsePage from '@/app/app/[orgId]/ai-in-controls/[id]/page'
import HomePage from '@/app/app/[orgId]/page'
import RunPage from '@/app/app/[orgId]/controls/runs/[runId]/page'
import DependencyPage from '@/app/app/[orgId]/it-dependencies/[type]/[id]/page'

type Page = (p: { params: Promise<any>, searchParams: Promise<any> }) => Promise<ReactNode> | ReactNode
const PAGES: [RegExp, Page, (m: RegExpMatchArray) => Record<string, string>, Record<string, string>?][] = [
  [/^$/, HomePage as Page, () => ({})],
  [/^\/due$/, Due as Page, () => ({})],
  [/^\/controls$/, ControlsHome as Page, () => ({})], [/^\/controls\/inventory$/, ControlsInventory as Page, () => ({})],
  [/^\/governance\/dashboard$/, GovDashboard as Page, () => ({})], [/^\/documentation\/dashboard$/, DocDashboard as Page, () => ({})], [/^\/monitoring$/, Monitoring as Page, () => ({})],
  [/^\/master_data$/, MasterData as Page, () => ({})], [/^\/access$/, Access as Page, () => ({})], [/^\/communication$/, Communication as Page, () => ({})],
  [/^\/consultation$/, Consultation as Page, () => ({})], [/^\/guide$/, GuideHome as Page, () => ({})], [/^\/guide\/manage$/, GuideManage as Page, () => ({})],
  [/^\/guide\/basics$/, GuideBasics as Page, () => ({})], [/^\/guide\/ask$/, GuideAsk as Page, () => ({})], [/^\/guide\/consult$/, GuideConsult as Page, () => ({})],
  [/^\/guide\/consultations$/, GuideConsultations as Page, () => ({})], [/^\/guide\/training$/, GuideTraining as Page, () => ({})],
  [/^\/guide\/([^/]+)\/([^/]+)$/, GuideItem as Page, m => ({ kind: m[1], id: m[2] })],
  [/^\/logs$/, Logs as Page, () => ({})], [/^\/settings$/, Centre as Page, () => ({ centre: 'settings' })],
  [/^\/analytics$/, AnalyticsHome as Page, () => ({})], [/^\/analytics\/dashboard$/, AnDashboard as Page, () => ({})], [/^\/analytics\/integrity$/, AnIntegrity as Page, () => ({})],
  [/^\/analytics\/efficiency$/, AnEfficiency as Page, () => ({})], [/^\/analytics\/risk$/, AnRisk as Page, () => ({})], [/^\/analytics\/scenario$/, AnScenario as Page, () => ({})],
  [/^\/analytics\/performance$/, AnPerformance as Page, () => ({})], [/^\/data$/, DataPage as Page, () => ({})],
  [/^\/it-dependencies$/, Dependencies as Page, () => ({})], [/^\/it-dependencies\/([a-z-]+)$/, DependencyType as Page, m => ({ type: m[1] })],
  [/^\/my\/tasks$/, MyTasks as Page, () => ({})], [/^\/tasks$/, Tasks as Page, () => ({})], [/^\/setup$/, Setup as Page, () => ({})],
  [/^\/execution\/dashboard\/mine$/, ExecDashboard as Page, () => ({}), { mine: '1' }],
  [/^\/my\/controls$/, MyControls as Page, () => ({})], [/^\/my\/flowcharts$/, MyFlowcharts as Page, () => ({})], [/^\/my\/assistant$/, MyAssistant as Page, () => ({})],
  [/^\/my\/execution$/, MyExecution as Page, () => ({})], [/^\/my\/it$/, MyIt as Page, () => ({})], [/^\/my\/it\/([a-z-]+)$/, MyItTab as Page, m => ({ tab: m[1] })],
  [/^\/control\/([0-9a-f-]{36})$/, ControlPage as Page, m => ({ controlId: m[1] })], [/^\/control\/([0-9a-f-]{36})\/confirm$/, ConfirmControl as Page, m => ({ controlId: m[1] })],
  [/^\/workflow\/([0-9a-f-]{36})$/, WorkflowPage as Page, m => ({ controlId: m[1] })], [/^\/chart\/([0-9a-f-]{36})$/, ChartPage as Page, m => ({ id: m[1] })],
  [/^\/it-systems\/([0-9a-f-]{36})$/, SystemPage as Page, m => ({ id: m[1] })], [/^\/ai-in-controls\/([0-9a-f-]{36})$/, AiUsePage as Page, m => ({ id: m[1] })],
  [/^\/it-dependencies\/([a-z-]+)\/([0-9a-f-]{36})$/, DependencyPage as Page, m => ({ type: m[1], id: m[2] })],
  [/^\/controls\/runs\/([0-9a-f-]{36})$/, RunPage as Page, m => ({ runId: m[1] })]
]

/** What the server does before the page reaches the browser: every async component in the tree is awaited and
 * replaced by what it returns, so React in the browser only meets ordinary components. */
async function resolve (n: any): Promise<any> {
  if (Array.isArray(n)) return Promise.all(n.map(resolve))
  if (!isValidElement(n)) return n
  const el: any = n
  if (typeof el.type === 'function' && el.type.constructor?.name === 'AsyncFunction') return resolve(await el.type(el.props))
  const props: any = {}; let changed = false
  for (const [k, v] of Object.entries(el.props ?? {})) {
    if (k === 'children' || isValidElement(v) || (Array.isArray(v) && v.some(isValidElement))) { const x = await resolve(v); if (x !== v) { props[k] = x; changed = true } }
  }
  return changed ? cloneElement(el, props) : el
}

/** One of the platform's pages, at an app path such as /monitoring?tab=people. */
export function RealPage ({ path }: { path: string }) {
  const [out, setOut] = useState<ReactNode>(<p className="muted">Loading…</p>)
  const [n, setN] = useState(0)
  useEffect(() => { const r = () => setN(x => x + 1); addEventListener('demo-refresh', r); return () => removeEventListener('demo-refresh', r) }, [])
  useEffect(() => {
    let live = true
    const [p, q] = path.split('?')
    const hit = PAGES.map(([re, page, args, extra]) => { const m = p.match(re); return m ? { page, params: { orgId: ORG_ID, ...args(m) }, extra } : null }).find(Boolean)
    if (!hit) { setOut(<div className="notice">That page isn’t part of the demo.</div>); return }
    const searchParams = { ...Object.fromEntries(new URLSearchParams(q ?? '')), ...hit.extra }
    Promise.resolve().then(() => hit.page({ params: Promise.resolve(hit.params), searchParams: Promise.resolve(searchParams) }))
      .then(resolve).then(x => { if (live) setOut(x) })
      .catch(e => {
        if (!live) return
        if (e instanceof DemoRedirect) { const r = routeFor(e.to); if (r) { location.replace('#' + r.hash); return } setOut(<div className="notice">That page isn’t part of the demo.</div>); return }
        if (e instanceof DemoNotFound) { setOut(<div className="notice">That page isn’t part of the demo.</div>); return }
        console.error(e); setOut(<div className="notice bad">This page could not be shown in the demo: {String(e?.message ?? e)}</div>)
      })
    return () => { live = false }
  }, [path, n])
  return <>{out}</>
}
