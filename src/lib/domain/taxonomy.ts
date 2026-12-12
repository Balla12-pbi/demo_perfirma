// The agreed taxonomy: the words the company has decided to use for its business processes, FSLIs,
// segments and regions. Its files often use others ("Revenue & Receivables" for "Order to Cash"). The
// platform suggests the change; the 2nd line approves it; only then is it made. Pure, so it can be tested.

export type TermType = 'process' | 'fsli' | 'segment' | 'region'
export const TERM_LABEL: Record<TermType, string> = { process: 'Business process', fsli: 'FSLI', segment: 'Segment', region: 'Region' }
export type Term = { type: TermType, term: string, aliases: string[] }
/** A word in use in the files: how often, and where. */
export type Use = { type: TermType, value: string, uses: number, where: string[] }
export type Suggestion = { type: TermType, from: string, to: string | null, why: string, uses: number, where: string[], choices: string[] }
/** Approved changes of wording, by field: what the file says → what is loaded. People and entities are matched the same way. */
export type Field = TermType | 'person' | 'entity'
export type Maps = Partial<Record<Field, Record<string, string>>>

export const norm = (v: string) => v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
const key = (v: string) => v.trim().toLowerCase()

// Names the same standard cycle goes by. A suggestion only: the 2nd line says yes or no.
const CYCLES: string[][] = [
  ['order to cash', 'otc', 'o2c', 'revenue', 'revenues', 'revenue and receivables', 'revenue and accounts receivable', 'revenue cycle', 'revenue to cash', 'sales', 'sales and receivables', 'sales and accounts receivable', 'quote to cash', 'lead to cash', 'accounts receivable', 'receivables', 'billing and collections'],
  ['procure to pay', 'ptp', 'p2p', 'purchase to pay', 'source to pay', 'requisition to pay', 'purchasing', 'purchases and payables', 'purchasing and payables', 'procurement', 'accounts payable', 'payables', 'expenditure'],
  ['record to report', 'rtr', 'r2r', 'financial close', 'financial close and reporting', 'close and reporting', 'financial reporting', 'financial statement close', 'month end close', 'period end close', 'general ledger'],
  ['hire to retire', 'htr', 'h2r', 'payroll', 'hr and payroll', 'payroll and hr', 'human resources', 'people and payroll'],
  ['treasury', 'trs', 'cash and treasury', 'treasury and cash', 'cash management', 'treasury and cash management'],
  ['tax', 'taxation', 'income tax', 'income taxes', 'corporate tax'],
  ['fixed assets', 'acquire to retire', 'property plant and equipment', 'ppe', 'capital expenditure', 'capex', 'asset management'],
  ['inventory', 'inventory management', 'plan to produce', 'make to stock', 'inventory and cost of sales', 'inventory and costing'],
  ['it general controls', 'itgc', 'itgcs', 'information technology', 'it controls'],
  ['entity level controls', 'elc', 'elcs', 'control environment']
]
const cycleOf = (v: string) => CYCLES.findIndex(c => c.includes(norm(v)))
const words = (v: string) => new Set(norm(v).split(' ').filter(w => w.length > 2 && w !== 'and' && w !== 'the' && w !== 'net' && w !== 'total').map(w => w.replace(/s$/, '')))
/** How alike two names are, by the words they share: 0 to 1. */
export function alike (a: string, b: string) {
  const x = words(a), y = words(b); if (!x.size || !y.size) return 0
  return [...x].filter(w => y.has(w)).length / new Set([...x, ...y]).size
}

/**
 * Where the files use a word that is not the agreed one. With an agreed list, each other word is put to
 * the term it is listed under, means, or looks like. Without one for a type, only words that mean the
 * same thing as each other are raised, for the 2nd line to pick one.
 */
export function suggestTerms (terms: Term[], uses: Use[]): Suggestion[] {
  const out: Suggestion[] = []
  for (const type of Object.keys(TERM_LABEL) as TermType[]) {
    const mine = terms.filter(t => t.type === type); const used = uses.filter(u => u.type === type)
    if (mine.length) {
      const agreed = new Set(mine.map(t => key(t.term))); const choices = mine.map(t => t.term)
      for (const u of used) {
        if (agreed.has(key(u.value))) continue
        const listed = mine.find(t => t.aliases.some(a => norm(a) === norm(u.value)) || norm(t.term) === norm(u.value))
        const means = !listed && type === 'process' && cycleOf(u.value) >= 0 ? mine.find(t => [t.term, ...t.aliases].some(x => cycleOf(x) === cycleOf(u.value))) : undefined
        const near = !listed && !means ? mine.map(t => ({ t, n: Math.max(...[t.term, ...t.aliases].map(x => alike(x, u.value))) })).filter(x => x.n >= 0.5).sort((a, b) => b.n - a.n)[0]?.t : undefined
        const to = listed ?? means ?? near
        out.push({ ...u, from: u.value, to: to?.term ?? null, choices, why: listed ? 'Listed as another name for it' : means ? 'Usually the same process' : near ? 'A similar name' : 'Not in the agreed terms' } as Suggestion & Use)
      }
      continue
    }
    const groups = new Map<string, Use[]>()
    for (const u of used) { const c = type === 'process' ? cycleOf(u.value) : -1; const g = c >= 0 ? 'c' + c : norm(u.value); groups.set(g, [...(groups.get(g) ?? []), u]) }
    for (const [g, us] of groups) {
      if (us.length < 2) continue
      // The one the company already keeps in its own matrix, else the most used.
      const best = [...us].sort((a, b) => Number(b.where.includes('FSLI matrix')) - Number(a.where.includes('FSLI matrix')) || b.uses - a.uses)[0]
      for (const u of us) if (u !== best) out.push({ type, from: u.value, to: best.value, uses: u.uses, where: u.where, choices: us.map(x => x.value), why: g[0] === 'c' && norm(u.value) !== norm(best.value) ? 'Usually the same process' : 'The same name, written differently' })
    }
  }
  return out.map(({ type, from, to, why, uses, where, choices }) => ({ type, from, to, why, uses, where, choices }))
}

/** Count the words in use, across the files. */
export function usesOf (found: { type: TermType, value: string | null, where: string }[]): Use[] {
  const m = new Map<string, Use>()
  for (const f of found) { if (!f.value) continue; const k = f.type + '|' + key(f.value); const u = m.get(k) ?? { type: f.type, value: f.value, uses: 0, where: [] }
    u.uses++; if (!u.where.includes(f.where)) u.where.push(f.where); m.set(k, u) }
  return [...m.values()]
}

const swap = (m: Record<string, string> | undefined) => { const t = new Map(Object.entries(m ?? {}).map(([a, b]) => [key(a), b])); return <T extends string | null>(v: T): T => (v === null ? v : (t.get(key(v)) ?? v) as T) }
/** The rows of a file with the approved wording and matches in place. */
export function applyMaps (kind: string, rows: any[], maps: Maps): any[] {
  const p = swap(maps.process), f = swap(maps.fsli), s = swap(maps.segment), r = swap(maps.region), who = swap(maps.person), e = swap(maps.entity)
  const person = (xs: { name: string, fn: string | null }[]) => xs.map(x => ({ ...x, name: who(x.name) }))
  if (kind === 'structure') return rows.map(x => ({ ...x, segment: s(x.segment), region: r(x.region) }))
  if (kind === 'fsli_matrix') return rows.map(x => ({ ...x, fsli: f(x.fsli), process: p(x.process), ...(x.process && p(x.process) !== x.process ? { process_code: null } : {}) }))
  if (kind === 'rcm') return rows.map(x => ({ ...x, process: p(x.process), segment: s(x.segment), fslis: x.fslis.map(f), entities: x.entities.map(e), owner: who(x.owner), preparers: person(x.preparers), reviewers: person(x.reviewers) }))
  return rows
}

export type Person = { employee_id: string, full_name: string, email: string | null, team?: string | null }
/** Whoever in the directory a name in the RCM is likely to mean, when only one fits. */
export function likelyPerson (name: string, people: Person[]): Person | null {
  const bare = name.replace(/\(.*?\)/g, ' ').trim()
  const turned = /^[^,]+,[^,]+$/.test(bare) ? bare.split(',').reverse().join(' ') : bare
  const a = norm(turned.includes('@') ? turned.split('@')[0] : turned).split(' ').filter(Boolean)
  if (a.length < 2) return null
  const hits = people.filter(x => { const b = norm(x.full_name).split(' '); if (b.length < 2) return false
    const same = a[a.length - 1] === b[b.length - 1]
    return same && (a[0] === b[0] || (a[0][0] === b[0][0] && (a[0].length === 1 || b[0].length === 1 || a[0].startsWith(b[0]) || b[0].startsWith(a[0])))) })
  return hits.length === 1 ? hits[0] : null
}
