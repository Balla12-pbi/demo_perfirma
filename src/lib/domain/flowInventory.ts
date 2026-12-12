// The flowchart inventory: each flowchart with where it applies, worked out from the controls it is
// linked to (their entities and FSLIs), its process, the teams in its lanes, its owner, and whether
// it is current. Pure, so it can be tested without a page.

export type InvDim = 'segment' | 'entity' | 'region' | 'country' | 'process' | 'fsli' | 'team' | 'owner'
export const DIMS: InvDim[] = ['segment', 'entity', 'region', 'country', 'process', 'fsli', 'team', 'owner']
export const DIM_LABEL: Record<InvDim, string> = { segment: 'Segment', entity: 'Entity', region: 'Region', country: 'Country', process: 'Business process', fsli: 'FSLI', team: 'Team', owner: 'Owner' }

export type InvStatus = 'current' | 'review_due' | 'draft'
export const STATUS_LABEL: Record<InvStatus, string> = { current: 'Current', review_due: 'Review due', draft: 'Draft' }
export type InvRow = { id: string, ref: string, title: string, version: number, status: InvStatus, why: string | null, values: Record<InvDim, string[]> }

type Data = {
  flowcharts: { id: string, ref: string, title: string, version?: number | null, status?: string | null, approved_at?: string | null, process_id?: string | null, owner_person_id?: string | null, graph?: { lanes?: { team: string }[] } | null }[]
  flowchartControls: { flowchart_id: string, control_id: string }[]
  controls: { id: string, status?: string | null, process_id?: string | null }[]
  controlScope: { control_id: string, entity_id: string | null, fsli_id: string | null }[]
  entities: { id: string, name: string, segment?: string | null, region?: string | null, country?: string | null }[]
  fslis: { id: string, name: string }[]
  processes: { id: string, name: string }[]
  people: { id: string, full_name?: string | null }[]
}

const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.map(x => (x ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))

/**
 * Each flowchart's row. Draft until approved; review due once its approval is over a year old, or a
 * change has been reported on one of its controls since; otherwise current.
 * `changes` are the change reports: the control they are about and when.
 */
export function inventoryRows (d: Data, changes: { control_id: string, at: string }[], today: string): InvRow[] {
  const ents = new Map(d.entities.map(e => [e.id, e])); const fsl = new Map(d.fslis.map(f => [f.id, f.name])); const proc = new Map(d.processes.map(p => [p.id, p.name]))
  const ppl = new Map(d.people.map(p => [p.id, p.full_name ?? ''])); const live = new Set(d.controls.filter(c => c.status !== 'removed').map(c => c.id))
  const ctlProc = new Map(d.controls.map(c => [c.id, c.process_id ?? null]))
  const yearAgo = new Date(Date.parse(today + 'T00:00:00Z') - 365 * 864e5).toISOString().slice(0, 10)
  return d.flowcharts.filter(f => f.status !== 'archived').map(f => {
    const ctl = d.flowchartControls.filter(x => x.flowchart_id === f.id && live.has(x.control_id)).map(x => x.control_id)
    const scope = d.controlScope.filter(s => ctl.includes(s.control_id))
    const es = uniq(scope.map(s => s.entity_id)).map(id => ents.get(id)).filter(Boolean) as Data['entities']
    const processes = f.process_id && proc.get(f.process_id) ? [proc.get(f.process_id)!] : uniq(ctl.map(c => proc.get(ctlProc.get(c) ?? '')))
    let status: InvStatus = 'current'; let why: string | null = null
    if (f.status !== 'approved') { status = 'draft'; why = 'Not yet approved' }
    else {
      const since = (f.approved_at ?? '').slice(0, 10)
      const changed = changes.filter(x => ctl.includes(x.control_id) && x.at.slice(0, 10) >= since)
      if (!since || since < yearAgo) { status = 'review_due'; why = 'Approved more than a year ago' }
      else if (changed.length) { status = 'review_due'; why = `${changed.length} change${changed.length === 1 ? '' : 's'} reported on its controls since it was approved` }
    }
    return { id: f.id, ref: f.ref, title: f.title, version: f.version ?? 1, status, why, values: {
      segment: uniq(es.map(e => e.segment)), entity: uniq(es.map(e => e.name)), region: uniq(es.map(e => e.region)), country: uniq(es.map(e => e.country)),
      process: processes, fsli: uniq(scope.map(s => fsl.get(s.fsli_id ?? ''))), team: uniq((f.graph?.lanes ?? []).map(l => l.team)),
      owner: f.owner_person_id && ppl.get(f.owner_person_id) ? [ppl.get(f.owner_person_id)!] : []
    } }
  })
}

/** How a dimension reads in the table: the one value, "Multiple", or a dash. */
export const shown = (v: string[]) => v.length === 0 ? '—' : v.length === 1 ? v[0] : 'Multiple'

export type Filters = Partial<Record<InvDim, string>>
/** Whether a row matches the filters (each the value chosen for a dimension) and the words searched. */
export function matches (r: InvRow, f: Filters, text = '', skip?: InvDim) {
  for (const k of DIMS) if (k !== skip && f[k] && !r.values[k].includes(f[k]!)) return false
  const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 2)
  if (!words.length) return true
  const hay = [r.ref, r.title, ...DIMS.flatMap(k => r.values[k])].join(' ').toLowerCase()
  return words.every(w => hay.includes(w))
}

/** The values a dimension takes across the rows, for its filter. */
export const options = (rows: InvRow[], k: InvDim) => uniq(rows.flatMap(r => r.values[k]))

const SYN: [string, InvDim, RegExp][] = [['p2p', 'process', /procure|purchas|payable/i], ['o2c', 'process', /order to cash|revenue|receivable|sales/i], ['otc', 'process', /order to cash|revenue|receivable|sales/i],
  ['payroll', 'process', /payroll|hire to retire|people/i], ['close', 'process', /close|reporting/i], ['itgc', 'process', /it general|itgc/i],
  ['us', 'country', /united states|^usa?$/i], ['usa', 'country', /united states|^usa?$/i], ['uk', 'country', /united kingdom|^uk$|great britain/i], ['apac', 'region', /asia/i], ['emea', 'region', /europe|emea/i]]

/**
 * The filters a plain question sets: any value of any dimension named in it ("payroll flowcharts in the US",
 * "owned by Claire Martin"), longest match first, then common shorthand (P2P, O2C, US, UK). Each word
 * sets one filter only: where it is, then what, then who.
 */
export function parseAsk (q: string, rows: InvRow[]): Filters {
  let ql = ' ' + q.toLowerCase().replace(/[^a-z0-9&\s]/g, ' ').replace(/\s+/g, ' ') + ' '
  const out: Filters = {}
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9&\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const take = (phrase: string) => { ql = ql.replace(' ' + phrase + ' ', ' ') }
  const direct = (k: InvDim) => {
    if (out[k]) return
    let best = '', used = ''
    for (const v of options(rows, k)) {
      const vl = norm(v); if (vl.length < 2) continue
      const last = k === 'owner' ? vl.split(' ').pop()! : null
      const hit = ql.includes(' ' + vl + ' ') ? vl : ql.includes(' ' + vl + 's ') ? vl + 's' : last && last.length > 2 && ql.includes(' ' + last + ' ') ? last : ''
      if (hit && v.length > best.length) { best = v; used = hit }
    }
    if (best) { out[k] = best; take(used) }
  }
  const shorthand = (k: InvDim) => {
    for (const [word, dim, re] of SYN) {
      if (dim !== k || out[k] || !ql.includes(' ' + word + ' ')) continue
      const hit = options(rows, k).find(v => re.test(v)); if (hit) { out[k] = hit; take(word) }
    }
  }
  for (const k of ['country', 'region', 'entity', 'segment', 'process'] as InvDim[]) direct(k)
  for (const k of ['country', 'region', 'process'] as InvDim[]) shorthand(k)
  for (const k of ['fsli', 'team', 'owner'] as InvDim[]) direct(k)
  return out
}
