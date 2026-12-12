// Who goes where on the org chart of control owners: those who own a control and the managers above them.
export type ChartPerson = { id: string, name: string, title: string | null, team?: string | null, manager: string | null, active?: boolean }
export type ChartControl = { id: string, ref: string, name: string, owner: string | null, state: 'confirmed' | 'waiting' | 'disputed' }

export function orgRoots (people: ChartPerson[], controls: ChartControl[]) {
  const P = new Map(people.map(p => [p.id, p])); const owned = new Map<string, ChartControl[]>()
  for (const c of controls) if (c.owner && P.has(c.owner)) owned.set(c.owner, [...(owned.get(c.owner) ?? []), c])
  // Each owner's line upwards. A reporting line that loops back on itself is cut where it was met first.
  const drawn = new Set<string>(); const up = new Map<string, string | null>()
  for (const id of owned.keys()) {
    const path = new Set<string>(); let at: string | null = id
    while (at && !drawn.has(at)) { const m: string | null = P.get(at)!.manager; path.add(at); drawn.add(at); const next: string | null = m && P.has(m) && !path.has(m) ? m : null; up.set(at, next); at = next }
  }
  const kids = new Map<string, string[]>()
  for (const id of drawn) { const m = up.get(id); if (m) kids.set(m, [...(kids.get(m) ?? []), id]) }
  const name = (id: string) => P.get(id)!.name
  for (const [k, v] of kids) kids.set(k, v.sort((a, b) => name(a).localeCompare(name(b))))
  let roots = [...drawn].filter(id => !up.get(id)).sort((a, b) => name(a).localeCompare(name(b)))
  // Start where the chart starts to branch: a manager who owns nothing and has one line below them is left off.
  while (roots.length === 1 && !owned.has(roots[0]) && kids.get(roots[0])?.length === 1) roots = kids.get(roots[0])!
  const total = (id: string): number => (owned.get(id)?.length ?? 0) + (kids.get(id) ?? []).reduce((n, k) => n + total(k), 0)
  return { roots, kids, owned, total }
}
