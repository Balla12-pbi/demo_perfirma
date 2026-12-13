// Build your own dashboard: each centre offers a catalogue of figures, and a chat assistant turns what
// the person types ("overdue controls by team as a bar chart") into widgets on their own dashboard.
// The assistant reads the words against the catalogue; it does not use AI, so it only ever shows
// figures the centre really has. Pure, so it can be tested without a page.

export type DashCentre = 'governance' | 'documentation' | 'execution' | 'analytics'
export type Shape = 'number' | 'breakdown' | 'list'
export type View = 'tile' | 'bars' | 'table'
export type Metric = { id: string, centre: DashCentre, title: string, about: string, shape: Shape, words: string[] }
export type FactRow = { label: string, n?: number, sub?: string, href?: string }
export type Fact = { value?: string, sub?: string, href?: string, rows?: FactRow[] }
export type Widget = { id: string, metric: string, view: View }

export const CENTRE_LABEL: Record<DashCentre, string> = { governance: 'Governance Centre', documentation: 'Documentation Centre', execution: 'the Control Execution Centre', analytics: 'Analytics & Strategy' }
/** The centre's name inside a sentence: “the Governance Centre”, “the Control Execution Centre”. */
export const CENTRE_IN: Record<DashCentre, string> = { governance: 'the Governance Centre', documentation: 'the Documentation Centre', execution: 'the Control Execution Centre', analytics: 'Analytics & Strategy' }

const m = (centre: DashCentre, id: string, title: string, shape: Shape, about: string, words: string) => ({ id, centre, title, shape, about, words: words.split(' ') })
export const METRICS: Metric[] = [
  m('documentation', 'doc.controls', 'Controls', 'number', 'How many live controls there are, and how many are key.', 'controls control count total number key how many'),
  m('documentation', 'doc.by_process', 'Controls by process', 'breakdown', 'Live controls in each process.', 'controls process processes by per'),
  m('documentation', 'doc.by_team', 'Controls by team', 'breakdown', 'Live controls by the team of their owner.', 'controls team teams by per owner department'),
  m('documentation', 'doc.by_nature', 'Manual and automated controls', 'breakdown', 'Live controls by nature: manual, IT-dependent manual, automated.', 'manual automated nature controls type itdm'),
  m('documentation', 'doc.confirmed', 'Controls confirmed by owner', 'number', 'The share of live controls their owner has confirmed.', 'confirmed confirmation owner owners confirm'),
  m('documentation', 'doc.no_owner', 'Controls with no owner', 'list', 'Live controls nobody owns yet.', 'no owner without unowned missing owner controls'),
  m('documentation', 'doc.workflows', 'Control workflows by status', 'breakdown', 'Approved, in review, draft, or none yet.', 'workflow workflows status approved review draft'),
  m('documentation', 'doc.flowcharts', 'Flowcharts by status', 'breakdown', 'Flowcharts approved, in review or draft.', 'flowchart flowcharts status approved draft'),
  m('documentation', 'doc.systems', 'IT systems', 'number', 'IT systems recorded, and how many are in ITGC scope.', 'it systems system itgc scope applications'),
  m('documentation', 'doc.systems_by_category', 'IT systems by category', 'breakdown', 'IT systems by their category.', 'it systems system category categories type'),
  m('documentation', 'doc.dependencies', 'IT dependencies by kind', 'breakdown', 'Reports, automated controls, BOTs and interfaces.', 'dependencies dependency reports ipe bots bot automated interfaces kind'),
  m('documentation', 'doc.key_reports', 'Key reports by status', 'breakdown', 'Key reports (IPE) approved, in review or draft.', 'key reports report ipe status'),
  m('documentation', 'doc.ai', 'AI uses', 'number', 'AI agents and AI-assisted steps used in a control.', 'ai agents agent artificial intelligence uses'),
  m('documentation', 'doc.service_orgs', 'Service organisations', 'number', 'Service organisations, and their CUECs.', 'service organisations organisation orgs soc cuecs cuec vendors third'),

  m('execution', 'exe.overdue', 'Overdue', 'number', 'Runs past their due date and not yet confirmed.', 'overdue late past missed behind'),
  m('execution', 'exe.due_soon', 'Due in the next 14 days', 'number', 'Runs falling due in the next two weeks.', 'due soon upcoming next coming deadlines week weeks'),
  m('execution', 'exe.in_review', 'Waiting for a reviewer', 'number', 'Runs confirmed by the preparer, waiting for the reviewer.', 'review reviewer waiting prepared sign off'),
  m('execution', 'exe.on_time', 'On time this year', 'number', 'The share of this year’s runs confirmed by their due date.', 'on time rate percentage timely punctual'),
  m('execution', 'exe.overdue_by_team', 'Overdue by team', 'breakdown', 'Overdue runs, by the owner’s team.', 'overdue team teams by per late'),
  m('execution', 'exe.late_by_team', 'Late this year by team', 'breakdown', 'Runs confirmed after their due date this year, by team.', 'late team teams by per this year'),
  m('execution', 'exe.by_month', 'Runs due each month', 'breakdown', 'How many runs fell due each month this year.', 'month months monthly trend year runs'),
  m('execution', 'exe.overdue_list', 'Overdue controls', 'list', 'Each overdue run, oldest first, with its owner.', 'overdue list which controls show each'),
  m('execution', 'exe.due_soon_list', 'Controls due soon', 'list', 'Each run due in the next 14 days.', 'due soon list which controls upcoming next'),

  m('governance', 'gov.exceptions', 'Integrity exceptions', 'number', 'Exceptions from the data integrity checks, and how many are blocking.', 'exceptions exception integrity blocking checks issues'),
  m('governance', 'gov.exceptions_by_category', 'Exceptions by category', 'breakdown', 'Integrity exceptions by what they concern.', 'exceptions category categories integrity by'),
  m('governance', 'gov.open_questions', 'Open questions from the 1st line', 'number', 'Questions and consultations still open.', 'questions open consultation consultations first line asked'),
  m('governance', 'gov.questions_by_kind', 'Open questions by kind', 'breakdown', 'Open threads by kind.', 'questions kind kinds consultation open by'),
  m('governance', 'gov.users_by_role', 'Users by role', 'breakdown', 'Who can sign in, by role.', 'users user role roles access members people'),
  m('governance', 'gov.readiness', 'Documentation readiness', 'number', 'How far the documentation has got, across controls, workflows, systems and flowcharts.', 'readiness ready progress complete documentation'),
  m('governance', 'gov.master_gaps', 'Master data gaps', 'breakdown', 'People with no team or email, and controls with no owner.', 'master data gaps missing team email owner directory'),
  m('governance', 'gov.disputed', 'Ownership disputed', 'list', 'Controls whose named owner says they are not theirs.', 'disputed dispute ownership reassign'),

  m('analytics', 'an.exceptions', 'Integrity exceptions', 'number', 'Exceptions from the data integrity checks, and how many are blocking.', 'exceptions exception integrity blocking checks'),
  m('analytics', 'an.exceptions_by_category', 'Exceptions by category', 'breakdown', 'Integrity exceptions by what they concern.', 'exceptions category categories integrity by'),
  m('analytics', 'an.on_time', 'On time this year', 'number', 'The share of this year’s runs confirmed by their due date.', 'on time rate performance timely'),
  m('analytics', 'an.late_by_team', 'Late this year by team', 'breakdown', 'Runs confirmed after their due date this year, by team.', 'late team teams by performance'),
  m('analytics', 'an.by_frequency', 'Controls by frequency', 'breakdown', 'Live controls by how often they run.', 'frequency frequencies daily weekly monthly quarterly annual often'),
  m('analytics', 'an.key', 'Key and non-key controls', 'breakdown', 'Live controls that are key, and those that are not.', 'key non-key nonkey controls'),
  m('analytics', 'an.by_nature', 'Manual and automated controls', 'breakdown', 'Live controls by nature, to see where automation could help.', 'manual automated automation nature'),
  m('analytics', 'an.by_process', 'Controls by process', 'breakdown', 'Live controls in each process.', 'controls process processes by')
]

/** The set a dashboard starts from when the person asks for a suggestion. */
export const SUGGESTED: Record<DashCentre, string[]> = {
  documentation: ['doc.controls', 'doc.confirmed', 'doc.workflows', 'doc.by_process'],
  execution: ['exe.overdue', 'exe.due_soon', 'exe.on_time', 'exe.overdue_by_team'],
  governance: ['gov.exceptions', 'gov.open_questions', 'gov.readiness', 'gov.exceptions_by_category'],
  analytics: ['an.exceptions', 'an.on_time', 'an.late_by_team', 'an.by_nature']
}
/** Example requests shown under the chat, for each centre. */
export const EXAMPLES: Record<DashCentre, string[]> = {
  documentation: ['Controls by process as a bar chart', 'Controls with no owner', 'IT systems by category as a table'],
  execution: ['Overdue by team', 'Which controls are overdue?', 'On time this year'],
  governance: ['Integrity exceptions', 'Users by role', 'Master data gaps'],
  analytics: ['Late this year by team', 'Controls by frequency as a table', 'Manual and automated controls']
}

export const metricsFor = (c: DashCentre) => METRICS.filter(x => x.centre === c)
export const metric = (id: string) => METRICS.find(x => x.id === id)
/** The views a shape can be shown as: a number is a tile, a breakdown bars or a table, a list a table. */
export const viewsOf = (s: Shape): View[] => s === 'number' ? ['tile'] : s === 'breakdown' ? ['bars', 'table'] : ['table']
export const VIEW_LABEL: Record<View, string> = { tile: 'Number', bars: 'Bar chart', table: 'Table' }

const STOP = new Set('a an and the of to in on for me my show give add put please can you i want would like see as with by is are what which how many much do does it that this all'.split(' '))
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9%\s-]/g, ' ')
const tokens = (s: string) => norm(s).split(/\s+/).filter(Boolean)
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '')

/** How well a request matches a metric: the request's words found in the metric's words or title. */
export function score (text: string, x: Metric): number {
  const want = tokens(text).filter(w => !STOP.has(w)).map(stem)
  const have = new Set([...x.words, ...tokens(x.title)].map(stem))
  let s = 0; for (const w of want) if (have.has(w)) s += w.length > 3 ? 2 : 1
  // A request that names a title of two words or more exactly wins.
  if (tokens(x.title).length > 1 && norm(text).includes(norm(x.title))) s += 6
  // "list" or "which" points to a list; "by" to a breakdown.
  if (/\b(which|list|each)\b/.test(norm(text)) && x.shape === 'list') s += 2
  if (/\bby\b/.test(norm(text)) && x.shape === 'breakdown') s += 1
  return s
}
export function best (text: string, among: Metric[]): Metric | null {
  let top: Metric | null = null, ts = 0
  for (const x of among) { const s = score(text, x); if (s > ts) { top = x; ts = s } }
  return ts >= 2 ? top : null
}
const viewAsked = (text: string): View | null => {
  const t = norm(text)
  if (/\b(bar|bars|chart|graph)\b/.test(t)) return 'bars'
  if (/\b(table|list|rows)\b/.test(t)) return 'table'
  if (/\b(tile|number|figure|kpi|count|total)\b/.test(t)) return 'tile'
  return null
}
const fit = (x: Metric, v: View | null): View => { const ok = viewsOf(x.shape); return v && ok.includes(v) ? v : ok[0] }
let seq = 0
const wid = (metricId: string) => `${metricId}-${Date.now().toString(36)}${(seq++).toString(36)}`

export type Turn = { widgets: Widget[], reply: string }
/** What the assistant does with one message: the dashboard after it, and what it says. */
export function interpret (text: string, centre: DashCentre, current: Widget[]): Turn {
  const t = norm(text).trim(); const all = metricsFor(centre)
  const list = (xs: Metric[]) => xs.map(x => x.title).join(', ')
  if (!t) return { widgets: current, reply: 'Tell me what you would like to see.' }
  if (/\b(help|what can you|what do you|options|available)\b/.test(t))
    return { widgets: current, reply: `I can add any of these: ${list(all)}. Say, for example, “${EXAMPLES[centre][0]}”. You can also ask me to remove one, show it as a table or a bar chart, move it up, or start again.` }
  if (/\b(clear|reset|start again|start over|remove all|remove everything|empty)\b/.test(t)) return { widgets: [], reply: 'Done: your dashboard is empty. Ask for a figure, or say “suggest a dashboard”.' }
  if (/\b(suggest|suggested|recommend|recommended|default|standard|starter)\b/.test(t)) {
    const add = SUGGESTED[centre].filter(id => !current.some(w => w.metric === id)).map(id => metric(id)!)
    return { widgets: [...current, ...add.map(x => ({ id: wid(x.id), metric: x.id, view: fit(x, null) }))],
      reply: add.length ? `I added a suggested set: ${list(add)}. Ask me to change or remove any of them.` : 'The suggested figures are already on your dashboard.' }
  }
  const onBoard = current.map(w => metric(w.metric)).filter((x): x is Metric => !!x)
  if (/\b(remove|delete|drop|hide|take off|get rid)\b/.test(t)) {
    const x = best(t, onBoard)
    return x ? { widgets: current.filter(w => w.metric !== x.id), reply: `Removed “${x.title}”.` }
      : { widgets: current, reply: onBoard.length ? `Which one? Your dashboard shows: ${list(onBoard)}.` : 'Your dashboard is empty, so there is nothing to remove.' }
  }
  const move = t.match(/\b(move|put)\b.*\b(up|down|top|first|bottom|last)\b/)
  if (move) {
    const x = best(t, onBoard); if (!x) return { widgets: current, reply: 'Which one should I move?' }
    const i = current.findIndex(w => w.metric === x.id); const ws = [...current]; const [w] = ws.splice(i, 1)
    const to = /top|first/.test(move[2]) ? 0 : /bottom|last/.test(move[2]) ? ws.length : move[2] === 'up' ? Math.max(0, i - 1) : Math.min(ws.length, i + 1)
    ws.splice(to, 0, w); return { widgets: ws, reply: `Moved “${x.title}” ${/top|first/.test(move[2]) ? 'to the top' : /bottom|last/.test(move[2]) ? 'to the end' : move[2]}.` }
  }
  // Show one already on the dashboard another way: "make the overdue one a table".
  const v = viewAsked(t)
  if (v && /\b(make|change|switch|turn|instead)\b/.test(t)) {
    const x = best(t, onBoard)
    if (x) {
      if (!viewsOf(x.shape).includes(v)) return { widgets: current, reply: `“${x.title}” can only be shown as ${viewsOf(x.shape).map(y => VIEW_LABEL[y].toLowerCase()).join(' or ')}.` }
      return { widgets: current.map(w => w.metric === x.id ? { ...w, view: v } : w), reply: `“${x.title}” is now a ${VIEW_LABEL[v].toLowerCase()}.` }
    }
  }
  // Add: one or more figures, split on "and" or commas.
  const parts = t.split(/,|;|\band\b|\bplus\b|\balso\b/).map(s => s.trim()).filter(Boolean)
  const added: Metric[] = []; const already: Metric[] = []; let ws = [...current]
  for (const p of parts.length ? parts : [t]) {
    const x = best(p, all) ?? (parts.length > 1 ? null : best(t, all)); if (!x || added.includes(x)) continue
    if (ws.some(w => w.metric === x.id)) { already.push(x); continue }
    ws = [...ws, { id: wid(x.id), metric: x.id, view: fit(x, viewAsked(p) ?? v) }]; added.push(x)
  }
  if (added.length) return { widgets: ws, reply: `Added ${added.map(x => `“${x.title}”`).join(' and ')}${already.length ? `; ${list(already)} ${already.length === 1 ? 'was' : 'were'} already there` : ''}.` }
  if (already.length) return { widgets: current, reply: `${list(already)} ${already.length === 1 ? 'is' : 'are'} already on your dashboard.` }
  const near = [...all].sort((a, b) => score(t, b) - score(t, a)).slice(0, 3)
  return { widgets: current, reply: `I could not find that among the figures of ${CENTRE_IN[centre]}. Did you mean ${near.map(x => `“${x.title}”`).join(', ')}? Say “help” to see everything I can show.` }
}
