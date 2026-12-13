// The demo's stand-in for the database: the example company (fixture/org.json, built from samples/example) held in
// memory, behind a client that answers the same calls as Supabase's. The platform's own pages and loaders run on it
// unchanged. Nothing leaves the browser, and a reload starts again from the example.
import org from '../fixture/org.json'
import { here } from '../routes'
import { EX_RUNS } from '../exampleRuns'
const arNov = EX_RUNS.find(r => r.id === 'ex-AR-REC-01-2026-11')
import { EX_STEPS } from '@/lib/domain/example'

const o: any = org
/** A record's id from its reference (AR-REC-01, SYS-ERP, E112), as the fixture made it. */
export const uid = (ref: string): string => o.uid[ref] ?? ref
export const ORG_ID = '6f1c2a3b-0d4e-4f5a-8b6c-7d8e9f0a1b2c'
const at = (d: string) => d + 'T09:00:00Z'
/** An id for the demo's own made-up rows (questions, messages, log entries), in the database's UUID form. */
const fid = (kind: number, n: number) => `00000000-0000-4000-8${kind}00-${String(n).padStart(12, '0')}`

// Each control's periods, June to December, as the example confirms them (exampleRuns), under the fixture's control ids.
const runId = (ref: string, period: string) => { const h = (uid(ref).replace(/-/g, '') + period.replace('-', '')).slice(-12); return uid(ref).slice(0, 24) + h }
const runs = EX_RUNS.map((r: any) => ({ ...r, id: runId(r.control_id.replace(/^ex-/, ''), r.period), control_id: uid(r.control_id.replace(/^ex-/, '')),
  prepared_by: null, reviewed_by: null, created_at: at(r.period + '-01') }))

const people: any[] = o.people.map((p: any) => ({ ...p, manager_employee_id: p.manager_id }))
// Everyone in the directory can sign in; their user id is their person id. You are Lee Carter, the SOX lead.
const users = people.map(p => ({ user_id: p.id, email: p.email, full_name: p.full_name }))
const who = (first: string) => users.find(u => u.full_name.startsWith(first + ' '))!.user_id
export const ME = { id: who('Lee'), email: 'lee.carter@retail.example' }
/** Who is signed in: Lee, or the person picked under "See it as" (in the 1st line, Alex Patel to begin with), so the
 * pages show what they see and let you act as them: confirm a period, sign a lane, answer a question. */
const signedIn = () => { const u = here.as ? users.find(x => x.full_name === here.as) : null; return u ? { id: u.user_id, email: u.email } : ME }
const role = (e: string) => e.startsWith('lee.') ? 'admin' : e.startsWith('maya.') || e.startsWith('tom.') ? 'second_line' : 'preparer'

const threads = [
  { id: fid(1, 1), ref: 'Q-0007', topic: 'report', subject: 'Which report do I use for the IE10 balance?', kind: 'question', status: 'closed', urgent: false, control_id: uid('AR-REC-01'), created_by: who('Alex'), created_at: at('2026-10-02'), closed_at: at('2026-10-03'), outcome: 'Answered: RPT-014, run for company code IE10.' },
  { id: fid(1, 2), ref: 'C-0012', subject: 'The aged debtors report moved to a new menu', kind: 'change', status: 'closed', urgent: false, control_id: uid('AR-REC-01'), created_by: who('Alex'), created_at: at('2026-09-28'), closed_at: at('2026-09-29'), outcome: 'Workflow step 1 updated.' },
  { id: fid(1, 3), ref: 'Q-0011', topic: 'threshold', subject: 'Can a sample below 50,000 be picked by the system?', kind: 'question', status: 'open', urgent: false, control_id: uid('GL-JE-05'), created_by: who('Sam'), created_at: at('2026-12-03'), closed_at: null },
  { id: fid(1, 4), ref: 'Q-0012', topic: 'ai', subject: 'Does the cash matching agent need a reviewer each week?', kind: 'question', status: 'open', urgent: true, control_id: uid('AR-CASH-08'), created_by: who('Nina'), created_at: at('2026-12-08'), closed_at: null },
  { id: fid(1, 6), ref: 'A-0003', topic: 'change_control', subject: 'Advice: can the depreciation run replace the manual recalculation?', kind: 'consultation', status: 'closed', urgent: false, control_id: uid('FA-DEP-04'), created_by: who('Priya'), created_at: at('2026-11-18'), closed_at: at('2026-11-27'), outcome: 'Yes, if the reviewer checks the run log and a sample of assets each month; the workflow and RCM were updated.' },
  { id: fid(1, 5), ref: 'A-0004', topic: 'threshold', subject: 'Advice: threshold for the intercompany differences', kind: 'consultation', status: 'open', urgent: false, control_id: uid('IC-REC-10'), created_by: who('Jordan'), created_at: at('2026-11-20'), closed_at: null }
]
const messages = ['2026-07-03', '2026-08-04', '2026-09-02', '2026-09-29', '2026-10-06', '2026-11-04', '2026-11-25', '2026-12-02']
  .map((d, i) => ({ id: fid(2, i), subject: ['Period open: June', 'Period open: July', 'Period open: August', 'New SOP for reconciliations', 'Period open: October', 'Period open: November', 'Year-end timetable', 'Period open: December'][i], created_at: at(d), created_by: ME.id }))
// A few entries of the audit log, as the database's triggers write them: who, which record, and what it was before and after.
const ref = (r: string) => o.controls.find((c: any) => c.control_ref === r) ?? o.systems.find((c: any) => c.ref === r) ?? o.reports.find((c: any) => c.ref === r) ?? o.flowcharts.find((c: any) => c.ref === r)
const audit = ([
  [arNov.reviewed_at.slice(0, 16), 'Tom', 'control_runs', runId('AR-REC-01', '2026-11'), 'UPDATE', { status: 'prepared' }, { status: 'reviewed', period: '2026-11' }],
  [arNov.prepared_at.slice(0, 16), 'Alex', 'control_runs', runId('AR-REC-01', '2026-11'), 'UPDATE', { status: 'open' }, { status: 'prepared', period: '2026-11' }],
  ['2026-12-03T10:12', 'Lee', 'it_systems', uid('SYS-ERP'), 'UPDATE', { ...ref('SYS-ERP'), status: 'in_review' }, ref('SYS-ERP')],
  ['2026-11-28T09:30', 'Beyonce', 'rcm_controls', uid('AR-REC-01'), 'UPDATE', { ...ref('AR-REC-01'), confirmed_at: null }, ref('AR-REC-01')],
  ['2026-11-20T14:02', 'Dana', 'reports', uid('RPT-014'), 'UPDATE', { ...ref('RPT-014'), ca_procedure: null }, ref('RPT-014')],
  ['2026-11-06T11:05', 'Tom', 'control_runs', runId('AR-REC-01', '2026-10'), 'UPDATE', { status: 'prepared' }, { status: 'reviewed', period: '2026-10' }],
  ['2026-10-14T15:20', 'Lee', 'flowcharts', uid('FC-019'), 'INSERT', null, ref('FC-019')],
  ['2026-09-29T09:12', 'Lee', 'control_workflows', uid('WF-AR-REC-01'), 'UPDATE', { version: 1 }, { version: 2 }]
] as [string, string, string, string, string, any, any][]).map(([t, u, table, rec, action, before, after], i, all) =>
  ({ id: all.length - i, at: t + ':00Z', actor_id: who(u), table_name: table, record_id: rec, action, before, after, org_id: ORG_ID }))

const CENTRES = ['master_data', 'scope_risk', 'flowcharts', 'rcm', 'control_workflows', 'it_landscape', 'service_orgs', 'input_data', 'ai_controls', 'governance', 'settings']
export const T: Record<string, any[]> = {
  organisations: [{ id: ORG_ID, name: o.name, sod_mode: 'warn', fiscal_year_end_month: 12, created_at: at('2026-01-05') }],
  memberships: users.map(u => ({ org_id: ORG_ID, user_id: u.user_id, role: role(u.email), created_at: at('2026-01-05') })),
  profiles: users, invitations: [], org_centres: CENTRES.map(c => ({ org_id: ORG_ID, centre: c, enabled: true })),
  entities: o.entities, fslis: o.fslis, accounts: o.accounts, processes: o.processes, fsli_process: o.fsliProcess, people,
  rcm_controls: o.controls, control_scope: o.controlScope, control_dependencies: o.dependencies,
  scope_cells: o.scope.map((s: any) => ({ ...s, fiscal_year: 2026 })), scope_accounts: [], scope_years: [{ fiscal_year: 2026, status: 'approved' }],
  risk_assessments: o.riskAssessments, flowcharts: o.flowcharts, flowchart_controls: o.flowchartControls, flowchart_signoffs: [], flowchart_owners: [],
  // AR-REC-01's workflow is the example's own six steps, each with who does it and how long it takes.
  control_workflows: o.workflows.map((w: any) => ({ ...w, version: 2, content: { steps: EX_STEPS.map(s => ({ title: s.title, role: s.role, minutes: s.minutes, system: s.system })) } })), it_systems: o.systems, reports: o.reports, interfaces: o.interfaces, service_orgs: o.serviceOrgs, cuecs: o.cuecs,
  ai_uses: o.aiUses, input_datasets: [], filed_fslis: o.filedFslis, control_people: o.controlPeople, automated_controls: o.automatedControls, bots: [],
  control_runs: runs, threads, thread_posts: [], messages, message_reads: [], audit_log: audit, regulations: [], control_regulations: [],
  taxonomy_terms: [], guide_topics: [], integrity_exceptions: [], imports: [], evidence: [], run_evidence: [], control_documents: [], it_reviews: [],
  year_archives: [], org_integrations: [], operator_views: [], dashboards: [], saved_dashboards: []
}
for (const t of Object.values(T)) for (const r of t) if (r && typeof r === 'object' && !('org_id' in r)) r.org_id = ORG_ID

/** What a write in the demo does: it is kept until the page reloads, and the person is told it isn't saved. */
const noteWrite = () => dispatchEvent(new CustomEvent('demo-miss', { detail: 'Done for this visit only: the demo has no database, so nothing is saved.' }))

type Filter = (r: any) => boolean
class Query {
  private filters: Filter[] = []; private sorts: [string, boolean][] = []; private lim = Infinity; private from = 0
  private one: 'single' | 'maybe' | null = null; private head = false; private count = false; private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  private payload: any = null; private selected = false
  constructor (private table: string) { if (!T[table]) T[table] = [] }
  select (_cols?: string, opts?: { count?: string, head?: boolean }) { this.selected = true; if (opts?.count) this.count = true; if (opts?.head) this.head = true; return this }
  private f (fn: Filter) { this.filters.push(fn); return this }
  eq (k: string, v: any) { return this.f(r => !(k in r) || r[k] === v || String(r[k]) === String(v)) }
  neq (k: string, v: any) { return this.f(r => r[k] !== v) }
  in (k: string, vs: any[]) { return this.f(r => vs.includes(r[k])) }
  is (k: string, v: any) { return this.f(r => (r[k] ?? null) === v) }
  not (k: string, op: string, v: any) { return this.f(r => op === 'is' ? (r[k] ?? null) !== v : op === 'in' ? !String(v).replace(/[()]/g, '').split(',').includes(String(r[k])) : r[k] !== v) }
  gt (k: string, v: any) { return this.f(r => r[k] > v) } gte (k: string, v: any) { return this.f(r => r[k] >= v) }
  lt (k: string, v: any) { return this.f(r => r[k] < v) } lte (k: string, v: any) { return this.f(r => r[k] <= v) }
  like (k: string, v: string) { return this.ilike(k, v) }
  ilike (k: string, v: string) { const re = new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i'); return this.f(r => re.test(String(r[k] ?? ''))) }
  or (_s: string) { return this }
  match (m: Record<string, any>) { Object.entries(m).forEach(([k, v]) => this.eq(k, v)); return this }
  filter (k: string, op: string, v: any) { return op === 'eq' ? this.eq(k, v) : op === 'in' ? this.not(k, 'notin', v) : this }
  contains () { return this }
  order (k: string, o?: { ascending?: boolean }) { this.sorts.push([k, o?.ascending !== false]); return this }
  limit (n: number) { this.lim = n; return this }
  range (a: number, b: number) { this.from = a; this.lim = b - a + 1; return this }
  single () { this.one = 'single'; return this }
  maybeSingle () { this.one = 'maybe'; return this }
  returns () { return this } abortSignal () { return this } throwOnError () { return this }
  insert (v: any) { this.op = 'insert'; this.payload = v; return this }
  upsert (v: any) { this.op = 'upsert'; this.payload = v; return this }
  update (v: any) { this.op = 'update'; this.payload = v; return this }
  delete () { this.op = 'delete'; return this }
  private run () {
    const rows = T[this.table]
    if (this.op === 'insert' || this.op === 'upsert') {
      const xs = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((x: any) => ({ id: 'new-' + Math.random().toString(36).slice(2, 8), org_id: ORG_ID, created_at: new Date().toISOString(), ...x }))
      rows.push(...xs); noteWrite(); return this.shape(xs)
    }
    const hit = rows.filter(r => this.filters.every(f => f(r)))
    if (this.op === 'update') { hit.forEach(r => Object.assign(r, this.payload)); noteWrite(); return this.shape(hit) }
    if (this.op === 'delete') { T[this.table] = rows.filter(r => !hit.includes(r)); noteWrite(); return this.shape(hit) }
    const sorted = [...hit]
    for (const [k, asc] of [...this.sorts].reverse()) sorted.sort((a, b) => (a[k] ?? '') < (b[k] ?? '') ? (asc ? -1 : 1) : (a[k] ?? '') > (b[k] ?? '') ? (asc ? 1 : -1) : 0)
    const page = sorted.slice(this.from, this.from + this.lim)
    if (this.head) return { data: null, error: null, count: hit.length }
    return { ...this.shape(page), count: this.count ? hit.length : null }
  }
  private shape (xs: any[]) {
    const copy = xs.map(x => ({ ...x }))
    if (!this.one) return { data: (this.op === 'select' || this.selected) ? copy : null, error: null }
    if (this.one === 'single' && copy.length !== 1) return { data: null, error: { message: 'No such record.', code: 'PGRST116' } }
    return { data: copy[0] ?? null, error: null }
  }
  then (ok: (v: any) => any, bad?: (e: any) => any) { try { return Promise.resolve(this.run()).then(ok, bad) } catch (e) { return Promise.reject(e).then(ok, bad) } }
}

// The database functions the pages call to prepare and review a period, as the migrations define them (0012, 0023):
// a preparer or reviewer named on the control, or compliance. The rest answer nothing.
const fail = (message: string) => ({ data: null, error: { message, code: 'P0001' } })
const steward = () => ['admin', 'second_line'].includes(T.memberships.find(m => m.user_id === signedIn().id)?.role)
const named = (control: string, role: string) => T.control_people.some(p => p.control_id === control && p.role === role && p.person_id === signedIn().id)
const mayPrepare = (control: string) => { const c = T.rcm_controls.find(x => x.id === control); if (!c) return false
  const preparers = T.control_people.filter(p => p.control_id === control && p.role === 'preparer' && p.person_id)
  return steward() || c.owner_person_id === signedIn().id || named(control, 'preparer') || (!c.owner_person_id && !preparers.length) }
const mayReview = (control: string) => steward() || named(control, 'reviewer')
async function rpc (fn: string, a: any) {
  const now = new Date().toISOString(), uid = signedIn().id
  const run = a.p_run ? T.control_runs.find(r => r.id === a.p_run) : null
  if (fn === 'may_prepare') return { data: mayPrepare(a.p_control), error: null }
  if (fn === 'may_review') return { data: mayReview(a.p_control), error: null }
  if (fn === 'save_run_details' || fn === 'save_review_checklist') {
    if (!run) return fail('No such run.')
    if (fn === 'save_review_checklist') { run.review_checklist = a.p_items; return { data: null, error: null } }
    if (!mayPrepare(run.control_id)) return fail('Only the preparer, or compliance, can work on this run.')
    if (run.status !== 'open') return fail('This run has been signed. Send it back to change it.')
    const url = (a.p_evidence_url ?? '').trim(); if (url && !/^https?:\/\//i.test(url)) return fail('The link to the evidence starts with https://.')
    Object.assign(run, { checklist: a.p_checklist ?? [], preparer_note: (a.p_note ?? '').trim() || null, evidence_url: url || null, no_change: a.p_no_change, took: a.p_took, took_minutes: a.p_took_minutes, task_times: a.p_task_times ?? [] })
    return { data: null, error: null }
  }
  if (fn === 'sign_run') {
    if (!run) return fail('No such run.')
    const note = (a.p_note ?? '').trim()
    if (a.p_action === 'prepare') {
      if (!mayPrepare(run.control_id)) return fail('Only the preparer, or compliance, can sign this run.')
      if (run.status !== 'open') return fail('This run is already signed.')
      if (!run.evidence_url && !note && !(run.preparer_note ?? '').trim()) return fail('Add the link to the evidence, or a note saying why there is none this period.')
      Object.assign(run, { status: 'prepared', prepared_by: uid, prepared_at: now, preparer_note: note || run.preparer_note, review_note: null })
    } else if (a.p_action === 'review' || a.p_action === 'send_back') {
      if (!mayReview(run.control_id)) return fail('Only a named reviewer, or compliance, can review this run.')
      if (run.status !== 'prepared') return fail('The preparer signs first.')
      if (a.p_action === 'send_back') { if (!note) return fail('Say why it is being sent back.'); Object.assign(run, { status: 'open', prepared_by: null, prepared_at: null, review_note: note }) }
      else if (run.prepared_by === uid) return fail('You prepared this, so somebody else must review it.')
      else Object.assign(run, { status: 'reviewed', reviewed_by: uid, reviewed_at: now, review_note: note || null, sod_waived: false })
    } else return fail('Unknown action.')
    noteWrite(); return { data: null, error: null }
  }
  if (fn === 'confirm_control' || fn === 'dispute_control_owner') {
    const c = T.rcm_controls.find(x => x.id === a.p_control); if (!c) return fail('No such record.')
    if (c.owner_person_id && c.owner_person_id !== uid && !steward()) return fail('Only the control owner, or compliance on their behalf, can do this.')
    if (fn === 'dispute_control_owner') Object.assign(c, { ownership_disputed_at: now, confirmed_at: null, confirmed_by: null })
    else Object.assign(c, { ...(a.p_values ?? {}), ownership_disputed_at: null, confirmed_at: now, confirmed_by: uid })
    noteWrite(); return { data: null, error: null }
  }
  if (fn === 'open_thread' || fn === 'open_consultation') {
    const id = crypto.randomUUID(), ref = 'MSG-' + String(T.threads.length + 1).padStart(4, '0')
    T.threads.push({ id, org_id: ORG_ID, ref, kind: fn === 'open_consultation' ? 'consultation' : 'question', about_kind: a.p_about_kind ?? a.p_kind, topic: a.p_topic ?? null, about_id: a.p_about ?? null, control_id: a.p_kind === 'control' ? a.p_about : null,
      subject: a.p_subject, asked_person_id: a.p_asked ?? null, status: 'open', urgent: !!a.p_urgent, created_by: uid, created_at: now, closed_at: null })
    T.thread_posts.push({ id: crypto.randomUUID(), org_id: ORG_ID, thread_id: id, body: a.p_body ?? '', author_id: uid, created_at: now })
    noteWrite(); return { data: id, error: null }
  }
  return { data: null, error: null }
}

export const client = {
  from: (t: string) => new Query(t),
  rpc: async (fn: string, args?: any) => rpc(fn, args ?? {}),
  auth: { getUser: async () => ({ data: { user: signedIn() }, error: null }), getSession: async () => ({ data: { session: null }, error: null }), signOut: async () => ({ error: null }) },
  storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: { message: 'No files in the demo.' } }), upload: async () => ({ data: null, error: { message: 'No files in the demo.' } }), remove: async () => ({ data: null, error: null }) }) }
}
export async function createClient () { return client as any }
export const supabaseEnv = () => ({ url: 'demo', key: 'demo' })
