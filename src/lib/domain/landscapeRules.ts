// The system landscape suggested without AI, from what the records already hold: systems one
// control relies on together are connected; the system most controls rely on is the core
// finance system; systems where AI agents, reporting or reconciliations run take data from it;
// a system where BOTs run sits between the sources and the core; the rest are sources. A person
// checks each suggestion (direction, what moves, how often, manual or not) before it is kept.

export type RuleSystem = { id: string, ref: string, name: string, category?: string | null }
export type RuleControl = { id: string, ref: string, frequency: string | null, systems: string[] }
export type Suggestion = { source_system_id: string, target_system_id: string, external_source: null, external_target: null, name: string,
  frequency: string, nature: 'automated_batch', control_ids: string[], control_refs: string[], why: string }
export type Role = 'core' | 'source' | 'middle' | 'downstream'

const DOWNSTREAM = /data ?warehouse|\bbi\b|business intelligence|reporting|analytics|dashboard|blackline|reconcil|consolidat|ai (agent )?platform/i
const FREQ: Record<string, string> = { continuous: 'Real time', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', semi_annual: 'Yearly', annual: 'Yearly', event_driven: 'On demand' }
const ORDER = ['Real time', 'Hourly', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'On demand']

/** Each system's part in the landscape. */
export function roles (systems: RuleSystem[], controls: RuleControl[], hosts: { ai: Set<string>, bots: Set<string> }) {
  const uses = new Map(systems.map(s => [s.id, controls.filter(c => c.systems.includes(s.id)).length]))
  const core = [...systems].sort((a, b) => (uses.get(b.id)! - uses.get(a.id)!) || a.ref.localeCompare(b.ref))[0]?.id ?? null
  const role = new Map<string, Role>(systems.map(s => [s.id,
    s.id === core ? 'core' : hosts.ai.has(s.id) || DOWNSTREAM.test(`${s.name} ${s.category ?? ''}`) ? 'downstream' : hosts.bots.has(s.id) ? 'middle' : 'source']))
  return { core, role }
}

export function suggestConnections (systems: RuleSystem[], controls: RuleControl[], hosts: { ai: Set<string>, bots: Set<string> },
  existing: { source_system_id: string | null, target_system_id: string | null }[]): { suggestions: Suggestion[], core: string | null } {
  const { core, role } = roles(systems, controls, hosts)
  const S = new Map(systems.map(s => [s.id, s]))
  const pairs = new Map<string, { from: string, to: string, controls: RuleControl[] }>()
  const add = (from: string, to: string, c: RuleControl) => { if (from === to) return; const k = `${from}>${to}`
    const p = pairs.get(k) ?? { from, to, controls: [] }; if (!p.controls.includes(c)) p.controls.push(c); pairs.set(k, p) }
  for (const c of controls) {
    const sys = [...new Set(c.systems)].filter(id => S.has(id)); if (sys.length < 2) continue
    const of = (r: Role) => sys.filter(id => role.get(id) === r)
    const hub = sys.includes(core ?? '') ? core! : null
    const sources = of('source'), middles = of('middle'), downs = of('downstream')
    if (hub) {
      // Sources feed the core directly, or through the BOT platform when the control uses one.
      for (const s of sources) { if (middles.length) middles.forEach(m => add(s, m, c)); else add(s, hub, c) }
      middles.forEach(m => add(m, hub, c))
      downs.forEach(d => add(hub, d, c))
    } else {
      // No core in this control: sources and the BOT platform feed what reads the data.
      const ups = [...sources, ...middles]; const targets = downs.length ? downs : middles.length ? middles : []
      for (const u of ups) for (const t of targets) add(u, t, c)
    }
  }
  const have = new Set(existing.filter(e => e.source_system_id && e.target_system_id).map(e => `${e.source_system_id}>${e.target_system_id}`))
  const suggestions = [...pairs.values()].filter(p => !have.has(`${p.from}>${p.to}`)).map(p => {
    const freqs = p.controls.map(c => FREQ[c.frequency ?? ''] ?? 'Monthly')
    const frequency = ORDER.find(f => freqs.includes(f)) ?? 'Monthly'
    const refs = p.controls.map(c => c.ref).sort()
    return { source_system_id: p.from, target_system_id: p.to, external_source: null, external_target: null,
      name: `${S.get(p.from)!.name} to ${S.get(p.to)!.name}`, frequency, nature: 'automated_batch' as const,
      control_ids: p.controls.map(c => c.id), control_refs: refs,
      why: `${refs.length === 1 ? refs[0] + ' relies' : refs.join(', ') + ' rely'} on both systems.` }
  }).sort((a, b) => order(role.get(a.source_system_id)) - order(role.get(b.source_system_id)) || a.name.localeCompare(b.name))
  return { suggestions, core }
}
const order = (r?: Role) => ({ source: 0, middle: 1, core: 2, downstream: 3 }[r ?? 'source'])
