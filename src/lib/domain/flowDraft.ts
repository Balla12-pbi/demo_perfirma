// A flowchart drafted from a process narrative: what AI read (steps by team, decisions,
// and on each step the controls, risks, systems, reports and AI it involves) turned into
// Perfirma's flowchart: one lane per team, the steps joined by arrows, and each control,
// risk and IT record on the step it belongs to, matched to the company's records. Pure.
import { GraphSchema } from './flowchart'
import type { FlowGraph, FlowNode } from './types'

export type DraftStep = { key: string, kind: 'start' | 'step' | 'decision' | 'end', text: string, lane: string,
  controls: string[], risks: string[], systems: string[], reports: string[], ai: string[], interfaces?: string[], vendors?: string[] }
export type Draft = { title: string, lanes: string[], steps: DraftStep[], arrows: { from: string, to: string, label: string }[], unclear: string[] }
type Rec = { ref: string, name: string }
export type Known = { controls: (Rec & { risk_ref?: string | null, risk_description?: string | null })[], systems: Rec[], reports: Rec[], ai: Rec[], interfaces?: Rec[], vendors?: Rec[], teams?: string[] }

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s
/** The company's record an AI-read name or reference is, if any: by reference, then by name either way round. */
export function match (list: Rec[], said: string): Rec | null {
  const s = norm(said); if (!s) return null
  return list.find(r => norm(r.ref) === s) ?? list.find(r => norm(r.name) === s)
    ?? list.find(r => s.includes(norm(r.ref)) && norm(r.ref).length >= 4)
    ?? list.find(r => norm(r.name).length >= 4 && (s.includes(norm(r.name)) || norm(r.name).includes(s))) ?? null
}

/** The company's own name for a team the narrative names, from the Team field of its people, if one fits. */
export function companyTeam (teams: string[], said: string): string | null {
  const hit = match(teams.map(t => ({ ref: t, name: t })), said)
  if (hit) return hit.name
  // "Credit Control team", "the AR team": the words that matter, against each team's.
  const words = (x: string) => norm(x).replace(/(the|team|dept|department|function|group)/g, ' ').split(/[^a-z0-9&]+/).filter(Boolean)
  const w = words(said).join(' '); if (!w) return null
  return teams.find(t => words(t).join(' ') === w) ?? null
}

export function draftToGraph (d: Draft, known: Known) {
  // Lanes take the company's team names where the narrative's fit one, so the flowchart's teams are the company's.
  const canon = (t: string) => (known.teams?.length ? companyTeam(known.teams, t) : null) ?? t.trim()
  const teams = [...new Set([...d.lanes, ...d.steps.map(s => s.lane)].filter(t => t.trim()).map(canon))].slice(0, 20)
  if (!teams.length) teams.push('Process')
  const laneOf = new Map<string, string>(teams.map((t, i) => [norm(t), `l${i + 1}`]))
  for (const t of [...d.lanes, ...d.steps.map(s => s.lane)]) { const id = laneOf.get(norm(canon(t))); if (id) laneOf.set(norm(t), id) }
  const lanes = teams.map((t, i) => ({ id: `l${i + 1}`, team: cut(t, 100) }))
  const steps = d.steps.slice(0, 60)
  const idOf = new Map(steps.map((s, i) => [s.key, `s${i + 1}`]))
  const nodes: FlowNode[] = []; const edges: FlowGraph['edges'] = []
  const placed: string[] = []; const unmatched: string[] = []
  const attached = new Map<string, string[]>()

  steps.forEach((s, i) => {
    const id = `s${i + 1}`; const lane = laneOf.get(norm(s.lane)) ?? lanes[0].id
    nodes.push({ id, lane, kind: s.kind, label: cut(s.text.trim() || 'Step', 200) })
    const chain: string[] = []; let k = 0
    const add = (kind: FlowNode['kind'], label: string, ref?: string) => {
      const aid = `${id}a${++k}`; nodes.push({ id: aid, lane, kind, label: cut(label, 200), ...(ref ? { ref: cut(ref, 60) } : {}) }); chain.push(aid)
    }
    for (const c of s.controls) {
      const hit = match(known.controls, c)
      if (hit) { add('control', hit.name, hit.ref); placed.push(hit.ref) } else { add('control', c, /^[A-Z]{2,}[-_ ]?\d/i.test(c) ? c : undefined); unmatched.push(c) }
    }
    for (const r of s.risks) {
      const ctl = known.controls.find(x => x.risk_ref && norm(x.risk_ref) === norm(r))
      add('risk', ctl?.risk_description ? cut(ctl.risk_description, 120) : r, ctl?.risk_ref ?? (/\d/.test(r) ? r : undefined))
    }
    for (const [kind, list, said] of [['system', known.systems, s.systems], ['report', known.reports, s.reports], ['ai', known.ai, s.ai], ['interface', known.interfaces ?? [], s.interfaces ?? []], ['vendor', known.vendors ?? [], s.vendors ?? []]] as const) {
      for (const x of said) { const hit = match(list, x); add(kind, hit?.name ?? x, hit?.ref) }
    }
    attached.set(id, chain)
  })

  // Arrows between steps. The things on a step sit on the arrow leaving it, so the drawing
  // puts them on that step; a step with nothing leaving it keeps them as a short tail.
  const used = new Set<string>()
  for (const a of d.arrows) {
    const from = idOf.get(a.from); const to = idOf.get(a.to); if (!from || !to) continue
    const chain = attached.get(from) ?? []
    const step = steps[Number(from.slice(1)) - 1]
    if (chain.length && !used.has(from) && step.kind !== 'decision') {
      used.add(from); const path = [from, ...chain, to]
      for (let j = 1; j < path.length; j++) edges.push({ from: path[j - 1], to: path[j], ...(j === path.length - 1 && a.label ? { label: cut(a.label, 60) } : {}) })
    } else edges.push({ from, to, ...(a.label ? { label: cut(a.label, 60) } : {}) })
  }
  for (const [from, chain] of attached) if (chain.length && !used.has(from)) {
    const path = [from, ...chain]; for (let j = 1; j < path.length; j++) edges.push({ from: path[j - 1], to: path[j] })
  }
  const graph = GraphSchema.parse({ lanes, nodes, edges }) as FlowGraph
  return { graph, summary: { steps: steps.filter(s => s.kind === 'step' || s.kind === 'decision').length, lanes: lanes.map(l => l.team),
    controls: [...new Set(placed)], unmatched: [...new Set(unmatched)], unclear: d.unclear.slice(0, 20) } }
}

/** A control as the records hold it, for drawing a process from the inventories rather than a narrative. */
export type RecordControl = { ref: string, name: string, team: string | null, risk_ref?: string | null,
  systems: string[], reports: string[], ai: string[], interfaces: string[], vendors: string[], workflowSteps?: number }

/**
 * A process drawn from the records, as the platform map says flowcharts are: from the control inventory,
 * the workflows, IT dependencies, AI in controls, service organisations and IT systems. One lane per team
 * that owns a control, one step per control in RCM order, and on each step the control, its risk and the
 * systems, reports, interfaces, AI uses and service organisations it relies on. The same drawing as a
 * narrative gives, so it is checked, corrected and signed off the same way. No AI.
 */
export function recordsToDraft (process: string, controls: RecordControl[]): Draft {
  const sorted = [...controls].sort((a, b) => a.ref.localeCompare(b.ref, undefined, { numeric: true }))
  const team = (c: RecordControl) => c.team?.trim() || 'No team named'
  const lanes = [...new Set(sorted.map(team))]
  const first = lanes[0] ?? 'Process'
  const steps: DraftStep[] = [
    { key: 'start', kind: 'start', text: `Start: ${process}`, lane: first, controls: [], risks: [], systems: [], reports: [], ai: [] },
    ...sorted.map((c, i) => ({ key: `c${i + 1}`, kind: 'step' as const, text: c.workflowSteps ? `${c.name} (${c.workflowSteps} steps in its workflow)` : c.name, lane: team(c),
      controls: [c.ref], risks: c.risk_ref ? [c.risk_ref] : [], systems: c.systems, reports: c.reports, ai: c.ai, interfaces: c.interfaces, vendors: c.vendors })),
    { key: 'end', kind: 'end', text: 'End', lane: sorted.length ? team(sorted[sorted.length - 1]) : first, controls: [], risks: [], systems: [], reports: [], ai: [] }]
  const arrows = steps.slice(1).map((s, i) => ({ from: steps[i].key, to: s.key, label: '' }))
  const unclear = [
    ...sorted.filter(c => !c.team?.trim()).map(c => `${c.ref} has no team, so it sits in a lane of its own. Confirm its owner's team.`),
    ...(sorted.length ? ['The steps follow the RCM order. Move them into the order the process runs, and add the steps between controls.'] : ['No active controls in this process yet.'])]
  return { title: `${process}: from the records`, lanes, steps, arrows, unclear }
}
