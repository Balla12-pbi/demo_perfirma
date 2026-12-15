// An IT system as a record, and the systems as a landscape. The landscape lays the
// systems out left to right by how data moves between them (each interface is an
// arrow from the system it leaves to the system it reaches). The record lists what
// SOX controls rely on in the system, each with how it is relied on.
import { recordPath } from './navigation'

// ── The landscape ──

export type MapSystem = { id: string, ref: string, name: string, status: string, itgc_in_scope: boolean, category?: string | null }
export type MapInterface = { id: string, ref: string, name: string, source_system_id: string | null, target_system_id: string | null, nature?: string | null, frequency?: string | null,
  external_source?: string | null, external_target?: string | null }
export type Tone = 'ok' | 'wait' | 'plain' | 'ext'
export type MapNode = MapSystem & { x: number, y: number, col: number, tone: Tone, note: string, links: number }
export type MapEdge = { from: string, to: string, d: string, manual: boolean, label: string, lx: number, ly: number, names: string[] }

export const NODE_W = 280, NODE_H = 58
const GAP_X = 130, GAP_Y = 20, PAD = 4

/** How a system shows on the map: validated and in ITGC scope, still being confirmed, or validated and out of scope. */
export function toneOf (s: MapSystem): { tone: Tone, note: string } {
  if (s.category === 'external') return { tone: 'ext', note: 'External, not in inventory' }
  if (s.status !== 'approved') return { tone: 'wait', note: s.status === 'in_review' ? 'Being reviewed' : 'Being confirmed' }
  return s.itgc_in_scope ? { tone: 'ok', note: 'Validated · ITGCs in scope' } : { tone: 'plain', note: 'Validated · not in ITGC scope' }
}

const MANUAL = new Set(['manual', 'semi_manual'])

/** Each connected system in a column by the longest chain of interfaces leading into it. Loops are cut at the last step. */
export function layout (inventory: MapSystem[], given: MapInterface[]) {
  // A party outside the inventory (the bank, an FX provider) becomes a box of its own, one per name.
  const outside = new Map<string, MapSystem>()
  const party = (name: string | null | undefined) => { const n = (name ?? '').trim(); if (!n) return null
    const id = 'ext:' + n.toLowerCase(); if (!outside.has(id)) outside.set(id, { id, ref: 'External', name: n, status: 'approved', itgc_in_scope: false, category: 'external' }); return id }
  const interfaces = given.map(i => ({ ...i, source_system_id: i.source_system_id ?? party(i.external_source), target_system_id: i.target_system_id ?? party(i.external_target) }))
  const systems = [...inventory, ...outside.values()]
  const byId = new Map(systems.map(s => [s.id, s]))
  const links = interfaces.filter(i => i.source_system_id && i.target_system_id && i.source_system_id !== i.target_system_id && byId.has(i.source_system_id) && byId.has(i.target_system_id))
  const linked = new Set(links.flatMap(i => [i.source_system_id!, i.target_system_id!]))
  const ids = systems.filter(s => linked.has(s.id)).map(s => s.id)
  // Longest path, relaxed at most once per system so that a loop cannot run forever.
  const col = new Map(ids.map(id => [id, 0]))
  for (let n = 0; n < ids.length; n++) {
    let moved = false
    for (const i of links) { const want = col.get(i.source_system_id!)! + 1
      if (want > col.get(i.target_system_id!)! && want < ids.length) { col.set(i.target_system_id!, want); moved = true } }
    if (!moved) break
  }
  const cols: string[][] = []
  for (const id of ids) (cols[col.get(id)!] ??= []).push(id)
  const dense = cols.filter(Boolean)
  // Order each column by where the systems feeding it sit, so the arrows cross less.
  const row = new Map<string, number>()
  dense.forEach((c, ci) => {
    const at = (id: string) => { const from = links.filter(i => i.target_system_id === id && row.has(i.source_system_id!)).map(i => row.get(i.source_system_id!)!)
      return from.length ? from.reduce((a, b) => a + b, 0) / from.length : Number.MAX_SAFE_INTEGER }
    if (ci > 0) c.sort((a, b) => at(a) - at(b) || byId.get(a)!.ref.localeCompare(byId.get(b)!.ref))
    else c.sort((a, b) => byId.get(a)!.ref.localeCompare(byId.get(b)!.ref))
    c.forEach((id, i) => row.set(id, i))
  })
  const tallest = Math.max(0, ...dense.map(c => c.length))
  const height = tallest ? tallest * NODE_H + (tallest - 1) * GAP_Y + PAD * 2 : 0
  const width = dense.length ? dense.length * NODE_W + (dense.length - 1) * GAP_X + PAD * 2 : 0
  const nodes: MapNode[] = dense.flatMap((c, ci) => {
    const top = (height - (c.length * NODE_H + (c.length - 1) * GAP_Y)) / 2
    return c.map((id, ri) => { const s = byId.get(id)!
      return { ...s, ...toneOf(s), col: ci, x: PAD + ci * (NODE_W + GAP_X), y: Math.round(top + ri * (NODE_H + GAP_Y)), links: links.filter(i => i.source_system_id === id || i.target_system_id === id).length } })
  })
  const at = new Map(nodes.map(n => [n.id, n]))
  // One arrow per pair of systems, however many interfaces run between them.
  const pairs = new Map<string, MapInterface[]>()
  for (const i of links) { const k = `${i.source_system_id}>${i.target_system_id}`; pairs.set(k, [...(pairs.get(k) ?? []), i]) }
  const edges: MapEdge[] = [...pairs.values()].map(list => {
    const a = at.get(list[0].source_system_id!)!, b = at.get(list[0].target_system_id!)!
    const back = b.col <= a.col
    const x1 = back ? a.x + NODE_W / 2 : a.x + NODE_W, y1 = back ? a.y + NODE_H : a.y + NODE_H / 2
    const x2 = back ? b.x + NODE_W / 2 : b.x - 2, y2 = back ? b.y + NODE_H + 2 : b.y + NODE_H / 2
    const bend = back ? Math.max(40, Math.abs(x2 - x1) / 3) : (x2 - x1) / 2
    const d = back ? `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 + bend}, ${x2} ${y2}` : `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
    const freq = [...new Set(list.map(i => (i.frequency ?? '').trim().toLowerCase()).filter(Boolean))]
    const label = list.length > 1 ? `${list.length} interfaces` : (freq[0] ?? (MANUAL.has(list[0].nature ?? '') ? 'manual' : ''))
    return { from: a.id, to: b.id, d, manual: list.every(i => MANUAL.has(i.nature ?? '')), label, names: list.map(i => `${i.ref} · ${i.name}`),
      lx: back ? (x1 + x2) / 2 : x1 + 8, ly: back ? Math.max(y1, y2) + bend * 0.75 + 4 : y1 - 6 }
  })
  const bottom = Math.max(height, ...edges.map(e => e.ly + 8))
  return { width, height: Math.ceil(bottom), nodes, edges, unlinked: systems.filter(s => !linked.has(s.id)).map(s => ({ ...s, ...toneOf(s) })) }
}

// ── The record's IT dependencies ──

export type DepType = 'Key report' | 'Report' | 'Automated control' | 'Interface' | 'BOT' | 'AI use'
export const DEP_GROUPS: { label: string, types: DepType[] }[] = [
  { label: 'Reports', types: ['Key report', 'Report'] }, { label: 'Automated controls', types: ['Automated control'] },
  { label: 'Interfaces', types: ['Interface'] }, { label: 'BOTs', types: ['BOT'] }, { label: 'AI uses', types: ['AI use'] }]
export type DepRow = { kind: string, id: string, ref: string, name: string, desc: string, type: DepType, controls: { id: string, ref: string }[], status: string, ok: boolean, href: string }

const month = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : ''
const nice = (v?: string | null) => v ? v.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()) : ''

export type DepInput = {
  systemId: string
  systems: { id: string, name: string }[]
  reports: any[], automated: any[], interfaces: any[], bots: any[], ai: any[]
  dependencies: { kind: string, target_id: string, control_id: string }[]
  controls: { id: string, control_ref: string }[]
}

/** What SOX controls rely on in this system, and how each is relied on. Green when the reliance is supported. */
export function dependencyRows (x: DepInput): DepRow[] {
  const ctl = new Map(x.controls.map(c => [c.id, c.control_ref]))
  const sys = new Map(x.systems.map(s => [s.id, s.name]))
  const using = (kind: string, id: string, also?: string | null) => {
    const ids = [...new Set([...x.dependencies.filter(d => d.kind === kind && d.target_id === id).map(d => d.control_id), ...(also ? [also] : [])])]
    return ids.filter(i => ctl.has(i)).map(i => ({ id: i, ref: ctl.get(i)! })).sort((a, b) => a.ref.localeCompare(b.ref))
  }
  const rows: DepRow[] = []
  for (const r of x.reports) {
    const key = !!r.key_report
    rows.push({ kind: 'report', id: r.id, ref: r.ref, name: r.name, desc: r.purpose ?? nice(r.report_type), type: key ? 'Key report' : 'Report', controls: using('report', r.id), href: recordPath('reports', r.id),
      ...(r.baselined ? { ok: true, status: `Baselined${r.last_modified ? ' ' + month(r.last_modified) : ''}` }
        : key && r.itgc_in_scope ? { ok: false, status: 'Baseline to do' } : { ok: false, status: 'Checked for completeness each time' }) })
  }
  for (const a of x.automated) rows.push({ kind: 'automated_control', id: a.id, ref: a.ref, name: a.technical_name || a.ref, desc: nice(a.nature), type: 'Automated control', controls: using('automated_control', a.id, a.control_id), href: recordPath('automated-controls', a.id),
    ...(a.config_url ? { ok: true, status: `Configuration documented${a.last_modified ? ' · changed ' + month(a.last_modified) : ''}` } : { ok: false, status: 'Configuration not documented' }) })
  for (const i of x.interfaces) {
    const other = i.source_system_id === x.systemId ? `To ${sys.get(i.target_system_id) ?? 'another system'}` : `From ${sys.get(i.source_system_id) ?? 'another system'}`
    const controls = using('interface', i.id, i.control_id)
    rows.push({ kind: 'interface', id: i.id, ref: i.ref, name: i.name, desc: [other, i.frequency, nice(i.nature)].filter(Boolean).join(' · '), type: 'Interface', controls, href: recordPath('interfaces', i.id),
      ...(i.control_id && ctl.has(i.control_id) ? { ok: true, status: `Completeness check ${ctl.get(i.control_id)}` } : { ok: false, status: 'No completeness check named' }) })
  }
  for (const b of x.bots) rows.push({ kind: 'bot', id: b.id, ref: b.ref, name: b.name, desc: b.description ?? '', type: 'BOT', controls: using('bot', b.id), href: recordPath('bots', b.id),
    ...(b.itgc_in_scope ? { ok: true, status: `In ITGC scope${b.last_modified ? ' · changed ' + month(b.last_modified) : ''}` } : { ok: false, status: 'Not in ITGC scope' }) })
  for (const a of x.ai) rows.push({ kind: 'ai_use', id: a.id, ref: a.ref, name: a.name, desc: a.purpose ?? nice(a.kind), type: 'AI use', controls: using('ai_use', a.id), href: recordPath('ai-uses', a.id),
    ...(a.validated_on ? { ok: true, status: `Validated ${month(a.validated_on)}` } : { ok: false, status: 'Not validated yet' }) })
  return rows
}

/** The CUECs a service organisation expects, each covered by an RCM control or still to design. */
export function cuecRows (cuecs: { id: string, ref: string, description: string, control_id: string | null }[], controls: { id: string, control_ref: string }[]) {
  const ctl = new Map(controls.map(c => [c.id, c.control_ref]))
  return cuecs.map(c => ({ id: c.id, ref: c.ref, description: c.description, control: c.control_id ? ctl.get(c.control_id) ?? null : null, control_id: c.control_id, covered: !!(c.control_id && ctl.has(c.control_id)) }))
    .sort((a, b) => a.ref.localeCompare(b.ref))
}
