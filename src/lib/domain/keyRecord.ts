// A key report's or AI use's full record: each field (or input and output) with where it
// comes from and the controls over it, and the data flow from fields to the report (or
// from inputs through the agent to the operator), laid out as columns joined by arrows.

export type FieldKind = 'Raw' | 'Calculated' | 'System' | 'Input' | 'Output' | 'Config'
export type FieldControl = { id: string, text: string }
export type FieldRow = { name: string, key: boolean, kind: FieldKind, desc: string, table: string, system: string, external: boolean, controls: FieldControl[] }

const KIND: Record<string, FieldKind> = { raw: 'Raw', calculated: 'Calculated', system: 'System', input: 'Input', output: 'Output', config: 'Config' }
const ASSURANCE = new Set(['Baseline', 'Use', 'Monitor', 'Change', 'Validation', 'Review'])
const lines = (t: unknown) => typeof t === 'string' ? t.split(/\n|;/).map(x => x.trim()).filter(Boolean) : []

/** "GL-02 new accounts approved; ITGC ERP access" → each control's reference and what it does. A line with no reference keeps its text. */
export function parseControls (t: unknown): FieldControl[] {
  return lines(t).map(l => {
    const m = /^(\S+?)[:·]?\s+(.+)$/.exec(l)
    // A reference has a digit (GL-02), is in capitals (ITGC), or names a kind of assurance.
    const ref = m && (/^[A-Z][A-Za-z]*[-_]?[A-Za-z]*-?\d[\w-]*$/.test(m[1]) || /^[A-Z]{2,}[A-Z0-9-]*$/.test(m[1]) || ASSURANCE.has(m[1]))
    return ref ? { id: m![1], text: m![2].replace(/^[–-]\s*/, '') } : { id: '', text: l }
  })
}

/** The fields shown in the record. A report's from its key fields; an AI use's from its items, or else its input and output lines. */
export function fieldRows (kind: 'report' | 'ai_use', r: Record<string, any>, system: string | null): FieldRow[] {
  const items = Array.isArray(r.data_fields) ? (r.data_fields as any[]).filter(f => f && f.field) : []
  if (items.length) return items.map(f => ({
    name: String(f.field), key: !!f.key, kind: KIND[f.type] ?? (kind === 'report' ? 'Raw' : 'Input'), desc: f.definition ?? '',
    table: f.source ?? '', system: f.system || (kind === 'report' && f.type !== 'system' ? system ?? '' : ''), external: !!f.external, controls: parseControls(f.controls)
  }))
  if (kind === 'report') return []
  return [...lines(r.inputs).map(x => ({ name: x, key: true, kind: 'Input' as const, desc: '', table: '', system: '', external: false, controls: [] })),
    ...lines(r.outputs).map(x => ({ name: x, key: true, kind: 'Output' as const, desc: '', table: '', system: '', external: false, controls: [] }))]
}

// ── The data flow ──

export type FlowNode = { title: string, sub: string, dashed?: boolean, strong?: boolean, none?: boolean }
export type FlowColumn = { head: string, tone: 'field' | 'table' | 'system' | 'report' | 'agent' | 'operator', nodes: FlowNode[] }
export const FLOW = { W: 190, GAP: 56, H: 46, VGAP: 10, TOP: 28 }

/** Where each node sits, and the connectors between neighbouring columns: into a shared line, then out to each node. */
export function flowLayout (cols: FlowColumn[]) {
  const { W, GAP, H, VGAP, TOP } = FLOW
  const filled = cols.map(c => c.nodes.length ? c : { ...c, nodes: [{ title: 'Not recorded', sub: '', none: true }] })
  const tall = Math.max(1, ...filled.map(c => c.nodes.length))
  const bodyH = tall * H + (tall - 1) * VGAP
  const placed = filled.map((c, ci) => {
    const h = c.nodes.length * H + (c.nodes.length - 1) * VGAP
    const top = TOP + (bodyH - h) / 2
    return { ...c, x: ci * (W + GAP), nodes: c.nodes.map((n, i) => ({ ...n, y: Math.round(top + i * (H + VGAP)) })) }
  })
  const links: { d: string, dashed: boolean, arrow: boolean }[] = []
  for (let i = 0; i + 1 < placed.length; i++) {
    const a = placed[i], b = placed[i + 1]
    const bus = a.x + W + GAP / 2
    const ys = [...a.nodes, ...b.nodes].map(n => n.y + H / 2)
    for (const n of a.nodes) links.push({ d: `M ${a.x + W} ${n.y + H / 2} H ${bus}`, dashed: !!n.dashed, arrow: false })
    if (Math.max(...ys) > Math.min(...ys)) links.push({ d: `M ${bus} ${Math.min(...ys)} V ${Math.max(...ys)}`, dashed: false, arrow: false })
    for (const n of b.nodes) links.push({ d: `M ${bus} ${n.y + H / 2} H ${b.x - 3}`, dashed: !!n.dashed, arrow: true })
  }
  return { cols: placed, links, width: placed.length * W + (placed.length - 1) * GAP, height: TOP + bodyH }
}

const month = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : ''
const nice = (v: unknown) => typeof v === 'string' && v ? v.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()) : ''
const HOSTING: Record<string, string> = { on_premise: 'On premise', cloud: 'Cloud', saas: 'SaaS', hybrid: 'Hybrid' }

/** The four columns of a record's data flow. */
export function flowColumns (kind: 'report' | 'ai_use', r: Record<string, any>, f: { fields: FieldRow[], system: string | null, systemItgc: boolean, systemHosting?: string | null, name: string, controls: { ref: string, name: string }[] }): FlowColumn[] {
  if (kind === 'report') {
    const key = f.fields.filter(x => x.key)
    const tables = [...new Set([...lines(r.data_tables).flatMap(x => x.split(',').map(y => y.trim())), ...key.map(x => x.table)].filter(Boolean))]
    const runtime = (t: string) => key.some(x => x.table === t && x.kind === 'System') && !key.some(x => x.table === t && x.kind !== 'System')
    return [
      { head: '1. Key fields', tone: 'field', nodes: key.map(x => ({ title: x.name, sub: x.kind === 'System' ? 'System · added at run time' : x.kind === 'Calculated' && x.desc ? `Calculated · ${x.desc}` : x.kind, dashed: x.kind === 'System' })) },
      { head: '2. Data tables', tone: 'table', nodes: tables.map(t => ({ title: t, sub: runtime(t) ? 'Created at run time' : key.find(x => x.table === t && x.external) ? 'External feed' : '', dashed: runtime(t) })) },
      { head: '3. Source system', tone: 'system', nodes: f.system ? [{ title: f.system, sub: [HOSTING[f.systemHosting ?? ''], f.systemItgc ? 'ITGCs in scope' : 'ITGCs not in scope'].filter(Boolean).join(' · ') }] : [] },
      { head: '4. Report', tone: 'report', nodes: [{ title: String(r.technical_name || f.name), sub: [nice(r.report_type), r.baselined ? `baselined${r.last_modified ? ' ' + month(r.last_modified) : ''}` : 'not baselined'].filter(Boolean).join(' · '), strong: !!r.baselined }] }
    ]
  }
  const inputs = f.fields.filter(x => x.kind === 'Input' || x.kind === 'Config')
  const outputs = f.fields.filter(x => x.kind === 'Output')
  return [
    { head: 'Inputs (read-only)', tone: 'table', nodes: inputs.map(x => ({ title: x.name, sub: x.kind === 'Config' ? 'Configuration' : x.system || x.table, dashed: x.kind === 'Config' })) },
    { head: 'Agent', tone: 'agent', nodes: [{ title: f.name, sub: [r.model, r.version && `version ${r.version}`].filter(Boolean).join(' · '), strong: true }] },
    { head: 'Suggestions', tone: 'field', nodes: outputs.map(x => ({ title: x.name, sub: x.desc })) },
    { head: 'Operator decides', tone: 'operator', nodes: f.controls.map(c => ({ title: c.ref, sub: c.name })) }
  ]
}
