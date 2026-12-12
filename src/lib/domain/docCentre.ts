// The Documentation Centre: the source of truth for how the processes run, which controls cover
// them, and the technology and data behind them. Seven connected areas, in three groups, and how
// each one leads to the next when the company starts from its RCM (the flowchart comes last).

export type AreaGroup = 'process' | 'controls' | 'technology'
export type AreaId = 'flowcharts' | 'service_orgs' | 'controls' | 'ai' | 'systems' | 'dependencies' | 'data'
export type Area = { id: AreaId, name: string, group: AreaGroup, about: string, inside: string[] }

export const GROUP_NAME: Record<AreaGroup, string> = { process: 'Process', controls: 'Controls', technology: 'Technology' }

// Clockwise from the top of the wheel.
export const AREAS: Area[] = [
  { id: 'flowcharts', name: 'Flowcharts', group: 'process', about: 'One picture of each process: its steps and teams, the risks and controls on each step, and what they rely on. Created last.',
    inside: ['Process flowcharts', 'Steps and teams', 'Risks and controls on each step', 'What each step relies on', 'Drafts from the records'] },
  { id: 'controls', name: 'Controls', group: 'controls', about: 'The risks and the controls that address them, from the RCM, and how each control is performed.',
    inside: ['Control inventory', 'As a list, or by team, process or owner', 'Each control’s owner and risk', 'Each control’s workflow'] },
  { id: 'service_orgs', name: 'Service organisations', group: 'process', about: 'Third parties that run a step of a process or host a system, and the CUECs the company keeps.',
    inside: ['Service organisation inventory', 'CUECs', 'Systems they host'] },
  { id: 'dependencies', name: 'IT dependencies', group: 'technology', about: 'The reports (IPE), automated controls, interfaces and BOTs the controls rely on.',
    inside: ['Reports (IPE)', 'Automated controls', 'Interfaces', 'BOTs'] },
  { id: 'systems', name: 'IT systems', group: 'technology', about: 'Where the reports, automations and AI run.',
    inside: ['IT systems', 'Interfaces', 'IT flowchart (coming soon)'] },
  { id: 'data', name: 'Data architecture', group: 'technology', about: 'The data behind the reports and the AI.',
    inside: ['Key data sets', 'Where each comes from', 'What relies on it'] },
  { id: 'ai', name: 'AI in controls', group: 'controls', about: 'AI agents and AI-assisted steps used in a control.',
    inside: ['AI inventory', 'Owners', 'Systems they run on'] }
]

/** How the areas connect: from one to the next, and what passes between them. */
export const CONNECTIONS: { from: AreaId, to: AreaId, how: string }[] = [
  { from: 'controls', to: 'dependencies', how: 'Each control names the reports, automated controls and BOTs it relies on' },
  { from: 'controls', to: 'ai', how: 'A control names the AI it uses' },
  { from: 'controls', to: 'service_orgs', how: 'A control shows where a step is outsourced (CUECs)' },
  { from: 'dependencies', to: 'systems', how: 'Reports, automations and BOTs run on IT systems' },
  { from: 'ai', to: 'systems', how: 'AI runs on IT systems' },
  { from: 'dependencies', to: 'data', how: 'The data behind the reports' },
  { from: 'ai', to: 'data', how: 'The data behind the AI' },
  { from: 'systems', to: 'service_orgs', how: 'IT systems hosted by a service organisation' },
  { from: 'controls', to: 'flowcharts', how: 'The risks and controls are drawn on each step' },
  { from: 'dependencies', to: 'flowcharts', how: 'Drawn on the flowchart, beside the controls that rely on them' },
  { from: 'ai', to: 'flowcharts', how: 'Drawn on the flowchart, beside the control that uses it' },
  { from: 'service_orgs', to: 'flowcharts', how: 'Drawn on the flowchart where a step is outsourced' },
  { from: 'systems', to: 'flowcharts', how: 'Drawn on the flowchart where a step runs in a system' }
]

/** The connections an area has, each with the other area and which way it runs. */
export function connectionsOf (id: AreaId) {
  return CONNECTIONS.filter(c => c.from === id || c.to === id).map(c => ({ other: c.from === id ? c.to : c.from, out: c.from === id, how: c.how }))
}

/** The four steps when the company starts from its RCM, with little process documentation. */
export const STEPS: { n: number, name: string, body: string, areas: AreaId[] }[] = [
  { n: 1, name: 'RCM', body: 'Start from the risks and the controls that address them, then document how each control is performed.', areas: ['controls'] },
  { n: 2, name: 'Dependencies', body: 'Each control shows what it relies on: IT dependencies, AI or a service organisation.', areas: ['dependencies', 'ai', 'service_orgs'] },
  { n: 3, name: 'Technology', body: 'Those dependencies lead to the systems and data behind them, and to any service organisation hosting a system.', areas: ['systems', 'data'] },
  { n: 4, name: 'Flowchart', body: 'Created last, it brings everything together. Anything it shows must be linked to at least one control.', areas: ['flowcharts'] }
]

type Rec = { id: string, ref?: string | null, name?: string | null, status?: string | null, system_id?: string | null }
export type RuleData = {
  flowcharts: { id: string, ref?: string | null, title?: string | null, status?: string | null, graph?: { nodes?: { kind?: string, label: string, ref?: string }[] } | null }[]
  controls: { id: string, status?: string | null, system_id?: string | null }[]
  dependencies: { control_id: string, kind: string, target_id: string }[]
  systems: Rec[], reports: Rec[], interfaces: (Rec & { control_id?: string | null, source_system_id?: string | null, target_system_id?: string | null })[]
  aiUses: Rec[], serviceOrgs: Rec[], cuecs: { service_org_id: string | null, control_id: string | null }[]
  automatedControls?: (Rec & { control_id?: string | null })[], bots?: Rec[]
}
export type RuleBreak = { flowchart: string, title: string, kind: string, label: string, why: 'not_linked' | 'not_in_inventory', id?: string }

const KIND_NAME: Record<string, string> = { system: 'IT system', report: 'Report', interface: 'Interface', ai: 'AI use', vendor: 'Service organisation' }
export const kindName = (k: string) => KIND_NAME[k] ?? k

/**
 * The rule: the flowchart is created last, so every IT system, report, interface, AI use and
 * service organisation it shows must be linked to at least one control. Lists what breaks it:
 * shown but linked to no control, or shown and not in the inventory at all.
 */
export function flowchartRule (d: RuleData): RuleBreak[] {
  const live = <T extends { status?: string | null }>(xs: T[] | undefined) => (xs ?? []).filter(x => x.status !== 'archived' && x.status !== 'removed')
  const controls = new Set(live(d.controls).map(c => c.id))
  const linked = new Set<string>()
  for (const x of d.dependencies) if (controls.has(x.control_id)) linked.add(x.target_id)
  for (const x of d.cuecs) if (x.service_org_id && x.control_id && controls.has(x.control_id)) linked.add(x.service_org_id)
  for (const x of d.interfaces) if (x.control_id && controls.has(x.control_id)) linked.add(x.id)
  for (const x of d.automatedControls ?? []) if (x.control_id && controls.has(x.control_id)) { linked.add(x.id); if (x.system_id) linked.add(x.system_id) }
  for (const c of live(d.controls)) if (c.system_id) linked.add(c.system_id)
  // A system is linked through what runs on it: a linked report, interface or BOT.
  for (const r of [...d.reports, ...(d.bots ?? [])]) if (linked.has(r.id) && r.system_id) linked.add(r.system_id)
  for (const i of d.interfaces) if (linked.has(i.id)) { if (i.source_system_id) linked.add(i.source_system_id); if (i.target_system_id) linked.add(i.target_system_id) }
  const pools: Record<string, Rec[]> = { system: live(d.systems), report: live(d.reports), interface: live(d.interfaces), ai: live(d.aiUses), vendor: live(d.serviceOrgs) }
  const out: RuleBreak[] = []
  for (const f of live(d.flowcharts)) {
    const seen = new Set<string>()
    for (const n of f.graph?.nodes ?? []) {
      const pool = n.kind ? pools[n.kind] : undefined; if (!pool) continue
      const ref = n.ref?.trim().toLowerCase(); const name = n.label.trim().toLowerCase()
      const rec = pool.find(r => (ref && r.ref?.toLowerCase() === ref) || r.name?.toLowerCase() === name)
      const k = (rec?.id ?? n.kind + '|' + (ref || name)); if (seen.has(k)) continue; seen.add(k)
      if (!rec) out.push({ flowchart: f.id, title: f.title || f.ref || 'Flowchart', kind: n.kind!, label: n.label, why: 'not_in_inventory' })
      else if (!linked.has(rec.id)) out.push({ flowchart: f.id, title: f.title || f.ref || 'Flowchart', kind: n.kind!, label: rec.name || n.label, why: 'not_linked', id: rec.id })
    }
  }
  return out
}
