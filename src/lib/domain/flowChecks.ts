// A flowchart's integrity and validation checks, worked out from the chart and what sits behind it
// (the RCM and the inventories), and the review questions they raise, one finding at a time.
// No AI: every check is a rule. The one check Perfirma cannot test (sensitive data in the sources)
// is for the creator to confirm.
import type { FlowGraph, FlowNode } from './types'

export type Ctx = {
  controls: Record<string, { id: string, ref: string, owner?: string | null, owner_id?: string | null, risk?: { ref: string } | null } | undefined>
  risks: Record<string, { ref: string, controls: { ref: string }[] } | undefined>
  reports: Record<string, { id: string, ref: string, name: string, usedIn: unknown[] } | undefined>
  ai: Record<string, { id: string, ref: string, name: string, usedIn: unknown[] } | undefined>
  systems: Record<string, { id: string, ref: string, name: string, controls: unknown[], reports: unknown[] } | undefined>
  interfaces?: Record<string, { id: string, ref: string, name: string, control: string | null } | undefined>
  vendors?: Record<string, { id: string, ref: string, name: string, controls: unknown[] } | undefined>
}
export type CheckId = 'sensitive' | 'process' | 'teams' | 'risks_rcm' | 'risks_covered' | 'controls_rcm' | 'dependencies' | 'ai' | 'systems' | 'flow'
export type Finding = { check: CheckId, nodes: string[], text: string, group: 'Anomaly' | 'Inventory record', record?: { kind: 'control' | 'report' | 'ai_use' | 'system' | 'interface' | 'service_org', id: string }, control?: string }
export type Check = { id: CheckId, label: string, state: 'pass' | 'fail' | 'confirm', findings: Finding[] }

export const CHECK_LABEL: Record<CheckId, string> = {
  sensitive: 'All sensitive data has been removed from the sources.',
  process: 'The flowchart is mapped to a business process.',
  teams: 'Every step is in a team’s lane.',
  risks_rcm: 'Every risk is a risk in the RCM.',
  risks_covered: 'Every risk is addressed by a control, and every control addresses a risk.',
  controls_rcm: 'Every control is a control in the RCM.',
  dependencies: 'Every report, interface and service organisation is in its inventory and linked to a control.',
  ai: 'Every AI use is in the AI inventory and linked to a control.',
  systems: 'Every IT system is in the inventory and linked to a control, report or AI use.',
  flow: 'The flow is complete: a start and an end, every step connected, every decision with two paths.'
}
const ORDER: CheckId[] = ['sensitive', 'process', 'teams', 'risks_rcm', 'risks_covered', 'controls_rcm', 'dependencies', 'ai', 'systems', 'flow']
const FLOW = new Set(['start', 'step', 'decision', 'end'])
const k = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()
const find = <T>(m: Record<string, T | undefined> | undefined, n: FlowNode) => m ? m[k(n.ref)] ?? m[k(n.label)] ?? null : null
type Rec = NonNullable<Finding['record']>
const rec = (kind: Rec['kind'], id: string): Rec => ({ kind, id })
const name = (n: FlowNode) => n.ref ? `${n.ref} (${n.label})` : `“${n.label}”`

/**
 * Runs the checks. `mapped` says whether the flowchart has a business process (its own, or through
 * the RCM controls on it); `confirmed` whether the creator has confirmed the sources are clean.
 */
export function flowChecks (g: FlowGraph, ctx: Ctx, opts: { mapped: boolean, confirmed: boolean }): Check[] {
  const f: Finding[] = []
  const by = new Map(g.nodes.map(n => [n.id, n]))
  const near = (id: string) => g.edges.flatMap(e => e.from === id ? [e.to] : e.to === id ? [e.from] : []).map(x => by.get(x)).filter(Boolean) as FlowNode[]
  // What sits with a node: its neighbours, and what else is on the step it sits on.
  const around = (id: string) => { const n1 = near(id); return [...n1, ...n1.filter(x => FLOW.has(x.kind ?? 'step')).flatMap(x => near(x.id))].filter(x => x.id !== id) }
  const lanes = new Set(g.lanes.map(l => l.id))
  const onChart = new Set(g.nodes.filter(n => n.kind === 'control').map(n => k(find(ctx.controls, n)?.ref ?? n.ref ?? n.label)))
  const hostControl = (n: FlowNode) => { const c = around(n.id).find(x => x.kind === 'control'); return c ? find(ctx.controls, c)?.id : undefined }

  if (!opts.mapped) f.push({ check: 'process', nodes: [], group: 'Anomaly', text: 'The flowchart is not mapped to a business process, and none of its controls is in the RCM to give it one. Which process is it?' })
  for (const n of g.nodes) {
    if (FLOW.has(n.kind ?? 'step') && (!n.lane || !lanes.has(n.lane))) f.push({ check: 'teams', nodes: [n.id], group: 'Anomaly', text: `The step ${name(n)} is not in any team’s lane. Which team performs it?` })
    if (n.kind === 'risk') {
      const r = find(ctx.risks, n)
      if (!r) f.push({ check: 'risks_rcm', nodes: [n.id], group: 'Anomaly', text: `The risk ${name(n)} is not a risk in the RCM. Is it one of the RCM’s risks under another reference, or a new risk to add?` })
      const linked = around(n.id).some(x => x.kind === 'control') || (r?.controls ?? []).some(c => onChart.has(k(c.ref)))
      if (!linked) f.push({ check: 'risks_covered', nodes: [n.id], group: 'Anomaly', text: `No control on the flowchart addresses the risk ${name(n)}. Which control does?` })
    }
    if (n.kind === 'control') {
      const c = find(ctx.controls, n)
      if (!c) f.push({ check: 'controls_rcm', nodes: [n.id], group: 'Anomaly', text: `The control ${name(n)} is not in the RCM. Is it an RCM control under another reference, or not a key control?` })
      else if (!c.risk && !around(n.id).some(x => x.kind === 'risk')) f.push({ check: 'risks_covered', nodes: [n.id], group: 'Anomaly', record: rec('control', c.id), control: c.id,
        text: `The control ${name(n)} is not linked to any risk, and every control must address at least one. Which risk does it address?` })
    }
    if (n.kind === 'report') {
      const r = find(ctx.reports, n)
      if (!r) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', text: `The report ${name(n)} is not in the reports inventory. Is it an existing report under another name, or a new one to add?` })
      else if (!r.usedIn.length) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', record: rec('report', r.id), control: hostControl(n), text: `The report ${r.ref} · ${r.name} is not linked to any control. Which control relies on it?` })
    }
    if (n.kind === 'interface') {
      const r = find(ctx.interfaces, n)
      if (!r) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', text: `The interface ${name(n)} is not in the interfaces inventory. Is it a new one to add?` })
      else if (!r.control) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', record: rec('interface', r.id), control: hostControl(n), text: `The interface ${r.ref} · ${r.name} is not linked to a control. Does a control rely on it, or should it come off the flowchart?` })
    }
    if (n.kind === 'vendor') {
      const r = find(ctx.vendors, n)
      if (!r) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', text: `The service organisation ${name(n)} is not in the inventory. Is it a new one to add?` })
      else if (!r.controls.length) f.push({ check: 'dependencies', nodes: [n.id], group: 'Inventory record', record: rec('service_org', r.id), control: hostControl(n), text: `The service organisation ${r.name} is linked to no control through a CUEC. Which control relies on it?` })
    }
    if (n.kind === 'ai') {
      const r = find(ctx.ai, n)
      if (!r) f.push({ check: 'ai', nodes: [n.id], group: 'Inventory record', text: `The AI use ${name(n)} is not in the AI inventory. Is it still used, and should it be recorded?` })
      else if (!r.usedIn.length) f.push({ check: 'ai', nodes: [n.id], group: 'Inventory record', record: rec('ai_use', r.id), control: hostControl(n), text: `The AI use ${r.ref} · ${r.name} is not linked to any control. Which control uses it?` })
    }
    if (n.kind === 'system') {
      const r = find(ctx.systems, n)
      if (!r) f.push({ check: 'systems', nodes: [n.id], group: 'Inventory record', text: `The IT system ${name(n)} is not in the IT systems inventory. Is it an existing system under another name, or a new one?` })
      else if (!r.controls.length && !r.reports.length) f.push({ check: 'systems', nodes: [n.id], group: 'Inventory record', record: rec('system', r.id), control: hostControl(n), text: `The IT system ${r.ref} · ${r.name} is linked to no control, report or AI use. What runs on it here?` })
    }
  }
  // The flow: a start and an end; every step reached and leading on; every decision with two paths.
  const flow = g.nodes.filter(n => FLOW.has(n.kind ?? 'step'))
  const inn = (id: string) => g.edges.filter(e => e.to === id && FLOW.has(by.get(e.from)?.kind ?? 'step')).length
  const out = (id: string) => g.edges.filter(e => e.from === id && FLOW.has(by.get(e.to)?.kind ?? 'step')).length
  if (!flow.some(n => n.kind === 'start')) f.push({ check: 'flow', nodes: [], group: 'Anomaly', text: 'The flowchart has no start. Where does the process begin?' })
  if (!flow.some(n => n.kind === 'end')) f.push({ check: 'flow', nodes: [], group: 'Anomaly', text: 'The flowchart has no end. Where does the process finish?' })
  for (const n of flow) {
    if (n.kind === 'decision' && out(n.id) < 2) f.push({ check: 'flow', nodes: [n.id], group: 'Anomaly', text: `The decision ${name(n)} has only ${out(n.id) ? 'one path' : 'no path'} out. What happens on the other answer?` })
    else if (n.kind !== 'end' && n.kind !== 'decision' && !out(n.id)) f.push({ check: 'flow', nodes: [n.id], group: 'Anomaly', text: `Nothing follows ${name(n)}. What happens next?` })
    if (n.kind !== 'start' && !inn(n.id)) f.push({ check: 'flow', nodes: [n.id], group: 'Anomaly', text: `Nothing leads to ${name(n)}. What comes before it?` })
  }
  return ORDER.map(id => {
    const findings = f.filter(x => x.check === id)
    return { id, label: CHECK_LABEL[id], state: id === 'sensitive' ? (opts.confirmed ? 'pass' : 'confirm') : findings.length ? 'fail' : 'pass', findings }
  })
}

/** The opening question: the steps and teams found, for the creator to confirm before the details. */
export function understanding (g: FlowGraph) {
  const steps = g.nodes.filter(n => n.kind === 'step' || n.kind === 'decision').length
  const teams = g.lanes.map(l => l.team)
  return `There are ${steps} step${steps === 1 ? '' : 's'} across ${teams.length} team${teams.length === 1 ? '' : 's'}${teams.length ? `: ${teams.join(', ')}` : ''}. Does this match how the process runs today?`
}
