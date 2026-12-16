// Flowcharts: a graph of steps in swimlanes, one lane per team. Each team
// signs off its lane; the systems, reports, interfaces, AI and service
// organisations the flowchart names fill their inventories as drafts.
import { z } from 'zod'
import type { FlowGraph, FlowNode } from './types'

const id = z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9_-]+$/, 'Ids use letters, digits, - and _')
export const GraphSchema = z.object({
  lanes: z.array(z.object({ id, team: z.string().trim().min(1).max(100), h: z.number().min(40).max(2000).optional(), ly: z.number().min(0).max(6000).optional() })).max(20),
  nodes: z.array(z.object({
    id, label: z.string().trim().min(1).max(200), lane: id.optional(),
    kind: z.enum(['start', 'step', 'decision', 'control', 'risk', 'assessment', 'system', 'report', 'interface', 'ai', 'vendor', 'end']).optional(),
    ref: z.string().trim().max(60).optional(),
    who: z.string().trim().max(100).optional(), who_full: z.string().trim().max(100).optional(), when: z.string().trim().max(100).optional(), lines: z.array(z.string().trim().max(60)).max(3).optional(),
    note: z.string().trim().max(300).optional(), system: z.string().trim().max(100).optional(), at: z.tuple([z.number(), z.number()]).optional()
  })).max(300),
  edges: z.array(z.object({ from: id, to: id, label: z.string().trim().max(60).optional(), path: z.string().max(400).regex(/^[MLHVZ0-9 .-]+$/).optional(), at: z.tuple([z.number(), z.number()]).optional() })).max(600),
  size: z.tuple([z.number().min(100).max(6000), z.number().min(100).max(4000)]).optional()
}).superRefine((g, ctx) => {
  const lanes = new Set(g.lanes.map(l => l.id)); const nodes = new Set(g.nodes.map(n => n.id))
  if (lanes.size !== g.lanes.length) ctx.addIssue({ code: 'custom', message: 'Two lanes share an id.' })
  if (nodes.size !== g.nodes.length) ctx.addIssue({ code: 'custom', message: 'Two steps share an id.' })
  g.nodes.forEach(n => { if (n.lane && !lanes.has(n.lane)) ctx.addIssue({ code: 'custom', message: `Step ${n.id} is in lane ${n.lane}, which does not exist.` }) })
  g.edges.forEach(e => { if (!nodes.has(e.from) || !nodes.has(e.to)) ctx.addIssue({ code: 'custom', message: `An arrow joins ${e.from} to ${e.to}, and one of them does not exist.` }) })
})

/** The worked example: three sub-processes, performed by three teams, each signing its part. */
export function exampleGraph (): FlowGraph {
  return {
    lanes: [{ id: 'sales', team: 'Sales operations' }, { id: 'credit', team: 'Credit control' }, { id: 'finance', team: 'Finance' }],
    nodes: [
      { id: 'n1', lane: 'sales', kind: 'start', label: 'Customer order received' },
      { id: 'n2', lane: 'sales', kind: 'step', label: 'Enter the order in the ERP' },
      { id: 'n3', lane: 'sales', kind: 'system', label: 'SAP S/4HANA', ref: 'SYS-ERP' },
      { id: 'n4', lane: 'credit', kind: 'decision', label: 'Within the credit limit?' },
      { id: 'n5', lane: 'credit', kind: 'control', label: 'Credit limit review', ref: 'OTC-02' },
      { id: 'n11', lane: 'credit', kind: 'risk', label: 'Sales to customers who cannot pay', ref: 'R-OTC-02' },
      { id: 'n6', lane: 'credit', kind: 'report', label: 'Customer credit exposure report', ref: 'REP-CREDIT' },
      { id: 'n7', lane: 'finance', kind: 'step', label: 'Invoice raised and revenue recorded' },
      { id: 'n8', lane: 'finance', kind: 'control', label: 'Revenue cut-off review', ref: 'OTC-01' },
      { id: 'n9', lane: 'finance', kind: 'interface', label: 'ERP to bank receipts file', ref: 'INT-BANK' },
      { id: 'n10', lane: 'finance', kind: 'end', label: 'Cash received and matched' }
    ],
    edges: [{ from: 'n1', to: 'n2' }, { from: 'n5', to: 'n11', label: 'Addresses' }, { from: 'n2', to: 'n3' }, { from: 'n3', to: 'n4' }, { from: 'n4', to: 'n5', label: 'No' }, { from: 'n5', to: 'n4', label: 'Approved' },
      { from: 'n4', to: 'n6', label: 'Yes' }, { from: 'n6', to: 'n7' }, { from: 'n7', to: 'n8' }, { from: 'n8', to: 'n9' }, { from: 'n9', to: 'n10' }]
  }
}

const TABLE: Partial<Record<NonNullable<FlowNode['kind']>, string>> = { system: 'it_systems', report: 'reports', interface: 'interfaces', ai: 'ai_uses', vendor: 'service_orgs' }
const PREFIX: Record<string, string> = { it_systems: 'SYS', reports: 'REP', interfaces: 'INT', ai_uses: 'AI', service_orgs: 'VEN' }
const slug = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'ITEM'

/** What a flowchart would add to the inventories: records it names that are not there yet, matched by ref, else by name. */
export function populatePlan (g: FlowGraph, existing: Record<string, { ref: string, name: string }[]>) {
  const add: { table: string, ref: string, name: string, node: string }[] = []
  const seen = new Set<string>()
  for (const n of g.nodes) {
    const table = n.kind && TABLE[n.kind]; if (!table) continue
    const ref = n.ref?.trim() || `${PREFIX[table]}-${slug(n.label)}`
    const have = existing[table] ?? []
    const k = table + '|' + ref.toLowerCase()
    if (seen.has(k) || have.some(x => x.ref.toLowerCase() === ref.toLowerCase() || x.name.toLowerCase() === n.label.toLowerCase())) continue
    seen.add(k); add.push({ table, ref, name: n.label, node: n.id })
  }
  const controls = [...new Set(g.nodes.filter(n => n.kind === 'control' && n.ref).map(n => n.ref!.trim()))]
  return { add, controls }
}

// What a step relies on or answers, drawn as an icon on the step rather than a step of its own.
export const ATTACHED_KINDS = ['control', 'risk', 'assessment', 'system', 'report', 'interface', 'ai', 'vendor'] as const
export const isAttached = (n: Pick<FlowNode, 'kind'>) => (ATTACHED_KINDS as readonly string[]).includes(n.kind ?? '')

/**
 * The process as people read it: only the steps (and starts, decisions and ends), with each
 * control, risk, system, report, interface, AI use and service organisation on the step it
 * belongs to: the nearest step before it, following the arrows back (after it, if none).
 * Arrows that ran through those are joined up step to step; one that comes back to the same step is dropped.
 */
export function collapse (g: FlowGraph): { graph: FlowGraph, on: Map<string, FlowNode[]>, host: Map<string, string> } {
  const byId = new Map(g.nodes.map(n => [n.id, n]))
  const isStep = (id: string) => { const n = byId.get(id); return !!n && !isAttached(n) }
  const find = (start: string, dir: 'back' | 'fwd'): string | null => {
    const seen = new Set([start]); let front = [start]
    while (front.length) {
      const next: string[] = []
      for (const at of front) for (const e of g.edges) {
        const [a, b] = dir === 'back' ? [e.to, e.from] : [e.from, e.to]
        if (a !== at || seen.has(b)) continue
        if (isStep(b)) return b
        seen.add(b); next.push(b)
      }
      front = next
    }
    return null
  }
  const host = new Map<string, string>(); const on = new Map<string, FlowNode[]>()
  for (const n of g.nodes) if (isAttached(n)) {
    const h = find(n.id, 'back') ?? find(n.id, 'fwd'); if (!h) continue
    host.set(n.id, h); on.set(h, [...(on.get(h) ?? []), n])
  }
  // Each arrow out of a step, followed through what is attached, to the steps it reaches.
  const edges: FlowGraph['edges'] = []; const key = new Set<string>()
  for (const e of g.edges) {
    if (!isStep(e.from)) continue
    const reach: { to: string, label?: string, path?: string, at?: [number, number] }[] = []
    if (isStep(e.to)) reach.push({ to: e.to, label: e.label, path: e.path, at: e.at })
    else {
      const seen = new Set([e.to]); let front = [e.to]
      while (front.length) {
        const next: string[] = []
        for (const at of front) for (const f of g.edges) if (f.from === at && !seen.has(f.to)) {
          seen.add(f.to); if (isStep(f.to)) reach.push({ to: f.to, label: e.label || f.label }); else next.push(f.to)
        }
        front = next
      }
    }
    for (const r of reach) {
      if (r.to === e.from || key.has(e.from + '>' + r.to)) continue
      key.add(e.from + '>' + r.to); edges.push({ from: e.from, to: r.to, ...(r.label ? { label: r.label } : {}), ...(r.path ? { path: r.path, at: r.at } : {}) })
    }
  }
  return { graph: { lanes: g.lanes, nodes: g.nodes.filter(n => !isAttached(n) || !host.has(n.id)), edges }, on, host }
}

// A flowchart as it is edited: lanes, and steps in order, each with where it goes next and what sits on it.
export type EditStep = { id: string, label: string, kind: NonNullable<FlowNode['kind']>, lane: string, next: { to: string, label: string }[], on: { id: string, kind: typeof ATTACHED_KINDS[number], ref: string, label: string }[] }
export type EditModel = { lanes: { id: string, team: string }[], steps: EditStep[] }

/** The editable form of a stored flowchart, read as it is drawn: step by step. */
export function toModel (g: FlowGraph): EditModel {
  const { graph, on } = collapse(g)
  const lanes = g.lanes.length ? g.lanes.map(l => ({ ...l })) : [{ id: 'lane1', team: 'Process' }]
  return {
    lanes,
    steps: graph.nodes.map(n => ({
      id: n.id, label: n.label, kind: n.kind ?? 'step', lane: n.lane ?? lanes[0].id,
      next: graph.edges.filter(e => e.from === n.id).map(e => ({ to: e.to, label: e.label ?? '' })),
      on: (on.get(n.id) ?? []).map(a => ({ id: a.id, kind: a.kind as EditStep['on'][number]['kind'], ref: a.ref ?? '', label: a.label }))
    }))
  }
}

/** The stored flowchart from the edited form: each step's arrows to the next, and an arrow from a step to what sits on it. */
export function fromModel (m: EditModel): FlowGraph {
  const ids = new Set(m.steps.map(s => s.id))
  const nodes: FlowNode[] = []; const edges: FlowGraph['edges'] = []
  for (const s of m.steps) {
    nodes.push({ id: s.id, label: s.label.trim(), lane: s.lane, kind: s.kind })
    for (const a of s.on) {
      nodes.push({ id: a.id, label: a.label.trim() || a.ref.trim(), lane: s.lane, kind: a.kind, ...(a.ref.trim() ? { ref: a.ref.trim() } : {}) })
      edges.push({ from: s.id, to: a.id })
    }
  }
  for (const s of m.steps) for (const n of s.next) if (ids.has(n.to) && n.to !== s.id) edges.push({ from: s.id, to: n.to, ...(n.label.trim() ? { label: n.label.trim() } : {}) })
  return { lanes: m.lanes.map(l => ({ id: l.id, team: l.team.trim() })), nodes, edges }
}

/** An id for a new step, lane or item that no other uses. */
export function newId (prefix: string, taken: Iterable<string>) {
  const used = new Set(taken); let i = 1
  while (used.has(`${prefix}${i}`)) i++
  return `${prefix}${i}`
}

/**
 * Where each step sits: its lane's row, and a column within the lane. Each team's steps read
 * left to right from the start of its lane, in the order the process reaches them: when the
 * process passes to another team, that team's next step takes the next free place in its own
 * lane, so no lane is pushed right by the steps of the teams before it.
 */
export function layout (g: FlowGraph) {
  const lanes = g.lanes.length ? g.lanes : [{ id: '_', team: 'Process' }]
  const row = (n: FlowNode) => Math.max(0, lanes.findIndex(l => l.id === (n.lane ?? '_')))
  const idx = new Map(g.nodes.map((n, i) => [n.id, i]))
  // The order the process reaches the steps: arrows that loop back to an earlier step are left out.
  const fwd = g.edges.filter(e => idx.has(e.from) && idx.has(e.to) && idx.get(e.to)! > idx.get(e.from)!)
  const need = new Map(g.nodes.map(n => [n.id, 0])); fwd.forEach(e => need.set(e.to, need.get(e.to)! + 1))
  const ready = g.nodes.filter(n => !need.get(n.id)).map(n => n.id); const order: string[] = []
  while (ready.length) {
    ready.sort((x, y) => idx.get(x)! - idx.get(y)!); const at = ready.shift()!; order.push(at)
    for (const e of fwd) if (e.from === at) { need.set(e.to, need.get(e.to)! - 1); if (!need.get(e.to)) ready.push(e.to) }
  }
  const byId = new Map(g.nodes.map(n => [n.id, n]))
  const next = new Map<number, number>(); const col = new Map<string, number>()
  for (const id of order) { const r = row(byId.get(id)!); const c = next.get(r) ?? 0; col.set(id, c); next.set(r, c + 1) }
  return { lanes, cols: Math.max(1, ...[...col.values()].map(c => c + 1)), at: (n: FlowNode) => ({ col: col.get(n.id) ?? 0, row: row(n) }) }
}

/** Where a control sits in a flowchart: the step it is on, its team, and the steps just before and after. Null when the flowchart does not show it. */
export function placeInFlow (g: FlowGraph, ref: string): { at: string, team: string, before: string[], after: string[] } | null {
  const r = ref.trim().toLowerCase(); if (!r) return null
  const node = g.nodes.find(n => n.kind === 'control' && (n.ref ?? '').trim().toLowerCase() === r); if (!node) return null
  const { graph, host } = collapse(g)
  const at = host.get(node.id) ?? node.id; const byId = new Map(graph.nodes.map(n => [n.id, n]))
  const named = (ids: string[]) => ids.map(id => byId.get(id)).filter(n => n && n.kind !== 'start' && n.kind !== 'end').map(n => n!.label)
  const step = byId.get(at) ?? node
  return { at: step.label, team: g.lanes.find(l => l.id === step.lane)?.team ?? '',
    before: named(graph.edges.filter(e => e.to === at).map(e => e.from)), after: named(graph.edges.filter(e => e.from === at).map(e => e.to)) }
}

/** A new, empty flowchart: one team's lane with a start and an end, to build on in the editor. */
export function blankGraph (team: string): FlowGraph {
  return { lanes: [{ id: 'lane-1', team: team.trim() || 'Team' }], nodes: [{ id: 'start', label: 'Start', lane: 'lane-1', kind: 'start' }, { id: 'end', label: 'End', lane: 'lane-1', kind: 'end' }], edges: [{ from: 'start', to: 'end' }] }
}

/** A flowchart drafted from a control's workflow: the preparer's and the reviewer's steps in their own lanes, in order. */
export function graphFromSteps (control: { ref: string, name: string }, steps: { title: string, role: 'preparer' | 'reviewer' }[], teams: { preparer: string, reviewer: string }): FlowGraph {
  const lanes = [{ id: 'preparer', team: teams.preparer.trim() || 'Preparer' }, ...(steps.some(s => s.role === 'reviewer') ? [{ id: 'reviewer', team: teams.reviewer.trim() || 'Reviewer' }] : [])]
  const nodes: FlowNode[] = [{ id: 'start', label: 'Start', lane: 'preparer', kind: 'start' }]
  steps.forEach((s, i) => nodes.push({ id: `s${i + 1}`, label: s.title.slice(0, 200), lane: s.role === 'reviewer' && lanes.length > 1 ? 'reviewer' : 'preparer', kind: s.role === 'reviewer' ? 'control' : 'step', ...(s.role === 'reviewer' ? { ref: control.ref } : {}) }))
  nodes.push({ id: 'end', label: 'End', lane: lanes.at(-1)!.id, kind: 'end' })
  const edges = nodes.slice(1).map((n, i) => ({ from: nodes[i].id, to: n.id }))
  return { lanes, nodes, edges }
}

/**
 * The flowchart as one or more teams see it: only the steps in their lanes, with what sits
 * on those steps. Where the process passes through other teams between two of their steps,
 * one arrow joins them, marked "via", so the order still reads.
 */
export function filterByLanes (g: FlowGraph, laneIds: Set<string>): FlowGraph & { edges: { from: string, to: string, label?: string, via?: boolean }[] } {
  const { host } = collapse(g)
  const byId = new Map(g.nodes.map(n => [n.id, n]))
  const laneOf = (id: string) => byId.get(host.get(id) ?? id)?.lane ?? byId.get(id)?.lane
  const keep = new Set(g.nodes.filter(n => laneIds.has(laneOf(n.id) ?? '')).map(n => n.id))
  const out = new Map<string, string[]>(); g.edges.forEach(e => out.set(e.from, [...(out.get(e.from) ?? []), e.to]))
  const edges: { from: string, to: string, label?: string, via?: boolean }[] = g.edges.filter(e => keep.has(e.from) && keep.has(e.to))
  const have = new Set(edges.map(e => e.from + '>' + e.to))
  // From each kept node, through the steps of other teams, to the next kept ones.
  for (const from of keep) {
    const seen = new Set<string>(); const todo = (out.get(from) ?? []).filter(t => !keep.has(t))
    while (todo.length) {
      const at = todo.pop()!; if (seen.has(at)) continue; seen.add(at)
      for (const t of out.get(at) ?? []) {
        if (keep.has(t)) { if (t !== from && !have.has(from + '>' + t)) { have.add(from + '>' + t); edges.push({ from, to: t, label: 'via other teams', via: true }) } }
        else todo.push(t)
      }
    }
  }
  return { lanes: g.lanes.filter(l => laneIds.has(l.id)), nodes: g.nodes.filter(n => keep.has(n.id)), edges }
}
