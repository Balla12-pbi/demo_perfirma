// Uploading a company's own inventory (IT systems, interfaces, reports, AI uses, service organisations)
// into the inventory Perfirma already drafted. The file comes in the company's own IDs and column names,
// so Perfirma suggests: which column is which field, which of its records each row is, and which controls
// each row is used by. People accept or change each suggestion. A matched record only has its blanks
// filled ("pre-filled"): nothing the company already confirmed in Perfirma is overwritten.
import type { Field, Resource } from './resources'

export const UPLOADABLE = ['systems', 'interfaces', 'reports', 'bots', 'automated-controls', 'ai-uses', 'service-orgs'] as const
export const canUpload = (key: string) => (UPLOADABLE as readonly string[]).includes(key)
const REF_PREFIX: Record<string, string> = { systems: 'SYS', interfaces: 'INT', reports: 'RPT', 'ai-uses': 'AI', 'service-orgs': 'VEN', bots: 'BOT', 'automated-controls': 'AC' }

export type Sheet = { name: string, rows: string[][] }
export type Person = { id: string, full_name?: string | null, email?: string | null }
export type SystemRef = { id: string, ref: string, name: string, technical_name?: string | null }
export type ControlRef = { id: string, control_ref: string, name?: string | null, segment?: string | null }
export type Existing = Record<string, any> & { id: string, ref: string, status?: string | null }
export type Lookups = { people: Person[], systems: SystemRef[], controls: ControlRef[] }

/** A column the file can fill: one of the inventory's fields, or the controls the row is used by. */
export const CONTROLS = 'controls'
export type Target = { key: string, label: string }
export type Column = { i: number, header: string, sample: string, target: string | null, suggested: string | null }
export type Action = 'update' | 'new' | 'skip'
export type Fill = { field: string, label: string, display: string }
export type PlanRow = {
  n: number, ref: string, name: string, action: Action, why: string,
  match: { id: string, ref: string, name: string, why: string, score: number } | null,
  values: Record<string, unknown>, fill: Fill[], differs: { label: string, theirs: string, ours: string }[],
  controls: { id: string, ref: string }[], segments: string[], notes: string[]
}
export type Plan = { sheet: string, headerRow: number, columns: Column[], targets: Target[], rows: PlanRow[], unused: string[] }

// ── words ──
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/\bg\/l\b/g, 'gl').replace(/[^a-z0-9]+/g, ' ').trim()
const SAME: Record<string, string> = { memo: 'note', memos: 'note', receivable: 'ar', receivables: 'ar' }
const STOP = new Set(['the', 'of', 'and', 'a', 'an', 'to', 'for', 'by', 'in', 'on', 'with', 'from', 'per'])
// Words most names share: they count for less, so "Treasury management system" is not the "Warehouse management system".
const GENERIC = new Set(['system', 'management', 'platform', 'tool', 'application', 'app', 'portal', 'data', 'report', 'service', 'software', 'solution', 'file', 'list', 'display', 'extract', 'export'])
const stem = (w: string) => { w = SAME[w] ?? w; if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3); if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1); return w }
const words = (s: string) => norm(s).split(' ').filter(w => w && !STOP.has(w)).map(stem)
const weight = (w: string) => GENERIC.has(w) ? 0.3 : 1
function dice (a: string[], b: string[]) {
  if (!a.length || !b.length) return 0
  const A = new Set(a), B = new Set(b); let both = 0, wa = 0, wb = 0
  A.forEach(w => { wa += weight(w); if (B.has(w)) both += weight(w) }); B.forEach(w => { wb += weight(w) })
  return 2 * both / (wa + wb)
}
// A name, the name without its brackets, and what is in them: "PriceFlow (pricing workflow)".
const variants = (s: string) => { const out = [s]; const bare = s.replace(/\([^)]*\)/g, ' ').trim(); if (bare && bare !== s) out.push(bare)
  for (const m of s.matchAll(/\(([^)]*)\)/g)) out.push(m[1]); return out.map(words).filter(x => x.length) }
const initials = (ws: string[]) => ws.map(w => w[0]).join('')
/** How alike two names are, 0 to 1. */
export function similar (a: string, b: string): number {
  let best = 0
  for (const x of variants(a)) for (const y of variants(b)) {
    best = Math.max(best, dice(x, y))
    if (x.length === 1 && y.length >= 2 && x[0] === initials(y)) best = Math.max(best, 0.9)
    if (y.length === 1 && x.length >= 2 && y[0] === initials(x)) best = Math.max(best, 0.9)
  }
  return best
}
/** Transaction codes and program names (FAGLB03, S_ALR_87012178, MT940), not IDs like RPT-C16. */
export const codes = (s: unknown) => new Set([...String(s ?? '').matchAll(/(?<![-\w])[A-Z][A-Z0-9_]*\d[A-Z0-9_]*(?![-\w])/g)].map(m => m[0]).filter(c => c.length >= 3 && /[A-Z]{2}|_/.test(c)))

// ── columns ──
// What a company's own columns tend to be called, by field. Labels and field names are tried as well.
const SYN: Record<string, string[]> = {
  ref: ['id', 'ref', 'reference', 'code', 'number'],
  name: ['name', 'title', 'application', 'application name', 'system name', 'interface', 'interface name', 'report name', 'report', 'provider', 'supplier', 'vendor name', 'service organisation', 'ai', 'ai name'],
  technical_name: ['technical name', 'transaction', 'program', 'transaction program', 'tcode', 'transaction code'],
  description: ['description', 'notes', 'what it does'], purpose: ['purpose', 'what it does', 'description'],
  vendor: ['vendor'], provider: ['provider', 'vendor'], hosting: ['hosting', 'deployment', 'hosted'], version: ['version', 'version in use', 'release'],
  owner_person_id: ['it owner', 'technical owner', 'system owner', 'owner'], it_owner_person_id: ['it owner', 'technical owner'],
  business_owner_person_id: ['business owner', 'process owner'], relationship_owner_person_id: ['relationship owner', 'relationship manager', 'contract owner'],
  system_id: ['system', 'application', 'platform', 'source system', 'source application'],
  source_system_id: ['source', 'source system', 'source application', 'from'], target_system_id: ['target', 'target system', 'target application', 'to'],
  direction: ['direction'], frequency: ['frequency', 'schedule'], middleware: ['method', 'middleware', 'transfer method', 'protocol'],
  last_modified: ['last changed', 'last modified', 'last change', 'changed on'], itgc_in_scope: ['sox relevant', 'in scope', 'itgc in scope', 'sox'],
  itgc_access: ['logical access', 'access in itgc', 'logical access in itgc'], itgc_change: ['change mgmt', 'change management', 'change mgmt in itgc'], itgc_operations: ['it ops', 'it operations', 'it ops in itgc'],
  report_type: ['type', 'report type'], kind: ['type', 'kind'], autonomy: ['autonomy'], validated_on: ['last validated', 'validated', 'validated on'],
  services: ['service provided', 'services', 'service'], soc_report: ['soc report', 'soc', 'assurance report'], soc_period_start: ['soc period from', 'period from', 'soc from'],
  soc_period_end: ['soc period to', 'period to', 'soc to', 'period end'], bridge_letter_until: ['bridge letter', 'bridge letter to'], opinion: ['opinion'], exceptions: ['exceptions', 'exceptions noted'],
  subservice_orgs: ['subservice organisations', 'subservice', 'sub service organisations'], parameters: ['parameters', 'key parameters'],
  data_fields: ['key data', 'key data carried', 'key fields', 'data carried', 'fields'], segment: ['segment', 'where used'], where_used: ['where used', 'used in segments', 'segments', 'entities'],
  how_it_works: ['how it works', 'logic', 'how the automation works', 'automation logic'], inputs_used: ['inputs', 'inputs used', 'input data'],
  automation_type: ['type of automation', 'automation type'], outputs: ['outputs', 'what it produces', 'output'], exceptions_handling: ['exception handling', 'what happens to exceptions', 'exceptions handling'],
  config_url: ['configuration link', 'config link', 'baseline link'],
  controls_in_place: ['controls in place', 'controls in place if no soc', 'controls in place if no soc 1', 'compensating controls', 'mitigating controls'],
  [CONTROLS]: ['controls', 'control', 'used in', 'used in controls', 'controls relying on it', 'used in a sox control', 'sox control', 'key controls', 'rcm controls']
}
// Fields a file should not fill: links Perfirma keeps itself, and the drawing-like fields.
const SKIP = new Set(['control_id', 'service_org_id', 'entity_id', 'is_service_org'])
export const targetsFor = (r: Resource): Target[] => [...r.fields.filter(f => !SKIP.has(f.name) && f.type !== 'json').map(f => ({ key: f.name, label: f.label })), { key: CONTROLS, label: 'Controls that use it' }]

function headerScore (header: string, t: Target): number {
  const h = norm(header); if (!h) return 0
  const names = [norm(t.label), norm(t.key.replace(/_person_id$|_id$/, '').replace(/_/g, ' ')), ...(SYN[t.key] ?? [])]
  if (names.includes(h)) return 1
  if (t.key === 'ref' && /(^| )(id|ref|code)$/.test(h)) return 0.95
  const hw = h.split(' '); let best = 0
  for (const n of names) { const nw = n.split(' '); if (nw.every(w => hw.includes(w))) best = Math.max(best, Math.min(0.9, 0.55 + 0.1 * nw.length)) }
  return best
}

/** The sheet and row the table starts on: the sheet with the most rows under a header of 3 or more columns. */
function findTable (sheets: Sheet[]) {
  let best: { sheet: Sheet, at: number, rows: number } | null = null
  for (const s of sheets) {
    if (/^read ?me|^instructions|^notes$/i.test(s.name.trim())) continue
    const at = s.rows.slice(0, 12).findIndex(r => r.filter(c => String(c).trim()).length >= 3)
    if (at < 0) continue
    const rows = s.rows.slice(at + 1).filter(r => r.some(c => String(c).trim())).length
    if (!best || rows > best.rows) best = { sheet: s, at, rows }
  }
  return best
}

export function suggestColumns (headers: string[], targets: Target[]): (string | null)[] {
  const pairs: { i: number, t: string, s: number }[] = []
  headers.forEach((h, i) => targets.forEach(t => { const s = headerScore(h, t); if (s >= 0.6) pairs.push({ i, t: t.key, s }) }))
  pairs.sort((a, b) => b.s - a.s || a.i - b.i)
  const out: (string | null)[] = headers.map(() => null); const used = new Set<string>()
  for (const p of pairs) if (out[p.i] === null && !used.has(p.t)) { out[p.i] = p.t; used.add(p.t) }
  return out
}

// ── values ──
const SELECT: Record<string, [string, RegExp][]> = {
  hosting: [['hybrid', /hybrid/], ['saas', /saas|software as a service/], ['on_premise', /on.?prem|data ?cent/], ['cloud', /cloud|aws|azure|gcp/]],
  soc_report: [['soc1_type2', /soc ?1.*type ?(2|ii)\b/], ['soc1_type1', /soc ?1.*type ?(1|i)\b/], ['soc2_type2', /soc ?2.*type ?(2|ii)\b/], ['soc2_type1', /soc ?2.*type ?(1|i)\b/], ['none', /^(none|no|n\/?a)$|no soc|soc ?2|soc ?3/]],
  report_type: [['customised', /custom|bespoke|z[a-z_]/], ['query', /query/], ['spreadsheet', /spreadsheet|excel/], ['standard', /standard/]],
  kind: [['agent', /agent/], ['model', /\bmodel\b|machine learning|\bml\b/], ['assisted_step', /assist|copilot|chat/]],
  autonomy: [['suggest_only', /suggest/], ['acts_with_approval', /approv/], ['acts_alone', /alone|autonom/]],
  opinion: [['unqualified', /unqualified|clean|unmodified/], ['qualified', /qualified|modified/], ['adverse', /adverse/], ['disclaimer', /disclaim/]]
}
function asSelect (f: Field, v: string): string | null {
  const l = v.toLowerCase()
  for (const [opt, re] of SELECT[f.name] ?? []) if (f.options?.includes(opt) && re.test(l)) return opt
  const n = norm(v); return f.options?.find(o => norm(o.replace(/_/g, ' ')) === n) ?? null
}
export function asDate (v: string): string | null {
  const s = v.trim(); let m
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` // day first, as in the UK and Europe
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/))) return `20${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` // Excel's own m/d/yy
  if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 864e5); return d.toISOString().slice(0, 10) }
  return null
}
const asBool = (v: string) => /^(y|yes|true|1|x|✓|in scope)\b/i.test(v.trim()) ? true : /^(n|no|false|0|out of scope)\b/i.test(v.trim()) ? false : null
const person = (v: string, people: Person[]) => { const n = norm(v); if (!n) return null
  return people.find(p => p.email && p.email.toLowerCase() === v.trim().toLowerCase()) ?? people.find(p => norm(p.full_name) === n) ?? null }
/** The system a name in the file means: by ID, by transaction-like code, else by a similar enough name. */
export function findSystem (v: string, systems: SystemRef[]): { sys: SystemRef, score: number } | null {
  if (!v.trim()) return null
  const exact = systems.find(s => norm(s.ref) === norm(v) || norm(s.name) === norm(v)); if (exact) return { sys: exact, score: 1 }
  const cs = codes(v); let best: { sys: SystemRef, score: number } | null = null
  for (const s of systems) {
    let score = Math.max(similar(v, s.name), s.technical_name ? similar(v, s.technical_name) * 0.9 : 0)
    if ([...codes(`${s.name} ${s.technical_name ?? ''}`)].some(c => cs.has(c))) score = Math.max(score, 0.95)
    if (!best || score > best.score) best = { sys: s, score }
  }
  return best && best.score >= 0.55 ? best : null
}
/** The controls a cell names: by their reference (CON-05), or by their exact name. */
export function findControls (v: string, controls: ControlRef[]): ControlRef[] {
  const out = new Map<string, ControlRef>(); const t = ` ${v.toLowerCase()} `
  for (const c of controls) {
    const ref = c.control_ref.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`(^|[^a-z0-9])${ref}($|[^a-z0-9])`).test(t) || (c.name && c.name.length > 6 && t.includes(c.name.toLowerCase()))) out.set(c.id, c)
  }
  return [...out.values()]
}

const blank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)
const show = (v: unknown) => Array.isArray(v) ? v.map((x: any) => x.field ?? x).join('; ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '')

/**
 * Reads the file against the inventory: the columns and what each fills, and for each row its match, what it
 * would fill in, the controls it names and what Perfirma suggests doing with it. `mapping` overrides the
 * suggested target of a column (by its index); null leaves the column out.
 */
export function planUpload (r: Resource, sheets: Sheet[], existing: Existing[], look: Lookups, mapping: Record<number, string | null> = {}): Plan {
  const table = findTable(sheets); const targets = targetsFor(r)
  if (!table) return { sheet: '', headerRow: 0, columns: [], targets, rows: [], unused: [] }
  const headers = table.sheet.rows[table.at].map(h => String(h).trim())
  const body = table.sheet.rows.slice(table.at + 1)
  const suggested = suggestColumns(headers, targets)
  const columns: Column[] = headers.map((header, i) => ({ i, header, sample: String(body.find(x => String(x[i] ?? '').trim())?.[i] ?? '').slice(0, 80),
    suggested: suggested[i], target: i in mapping ? (mapping[i] && targets.some(t => t.key === mapping[i]) ? mapping[i] : null) : suggested[i] }))
  const field = new Map(r.fields.map(f => [f.name, f]))
  const used = columns.filter(c => c.target)

  // Each row read into field values.
  const read = body.map((cells, k) => {
    const n = table.at + k + 2 // the row number in the spreadsheet
    const values: Record<string, unknown> = {}; const notes: string[] = []; let controls: ControlRef[] = []; let text = ''
    for (const c of used) {
      const raw = String(cells[c.i] ?? '').trim(); text += ' ' + raw; if (!raw) continue
      if (c.target === CONTROLS) { controls = [...controls, ...findControls(raw, look.controls)]; continue }
      const f = field.get(c.target!); if (!f) continue
      switch (f.type) {
        case 'select': { const o = asSelect(f, raw); if (o) values[f.name] = o; else notes.push(`${c.header}: "${raw}" is not one of the choices for ${f.label}`)
          if (f.name === 'soc_report' && o === 'none' && /soc ?2|soc ?3/i.test(raw)) notes.push(`${c.header}: "${raw}" is not a SOC 1, so it is recorded as none`)
          if (f.name === 'soc_report' && o?.startsWith('soc2')) notes.push(`${c.header}: a SOC 2 is not a SOC 1, so it does not count as coverage`); break }
        case 'date': { const d = asDate(raw); if (d) values[f.name] = d; else notes.push(`${c.header}: "${raw}" is not a date`); break }
        case 'boolean': { const b = asBool(raw); if (b !== null) values[f.name] = b; break }
        case 'url': if (/^https?:\/\//i.test(raw)) values[f.name] = raw; break
        case 'datafields': values[f.name] = raw.split(/[;\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 100)
          .map(x => ({ field: x.slice(0, 200), key: true, definition: '', type: 'raw', source: '', controls: '' })); break
        case 'ref':
          if (f.ref === 'people') { const p = person(raw, look.people); if (p) values[f.name] = p.id; else notes.push(`${c.header}: no one called "${raw}" in the directory`) }
          else if (f.ref === 'systems') {
            // "RPA platform → SAP S/4HANA": the source is the first system named, the target the last.
            const parts = raw.split(/\s*(?:→|->|>|\/\/)\s*/).filter(Boolean); const pick = f.name === 'target_system_id' ? parts[parts.length - 1] : parts[0]
            const s = findSystem(pick, look.systems) ?? findSystem(raw, look.systems)
            if (s) values[f.name] = s.sys.id
            else if (f.name === 'source_system_id' && field.has('external_source')) values.external_source = raw
            else if (f.name === 'target_system_id' && field.has('external_target')) values.external_target = raw
            else notes.push(`${c.header}: "${raw}" is not one of the IT systems`)
          }
          break
        case 'number': { const x = Number(raw.replace(/[, ]/g, '')); if (Number.isFinite(x)) values[f.name] = Math.round(x); break }
        default: values[f.name] = raw.slice(0, f.type === 'textarea' ? (f.max ?? 5000) : (f.max ?? 300))
      }
    }
    return { n, values, notes, controls: [...new Map(controls.map(x => [x.id, x])).values()], text }
  }).filter(x => Object.keys(x.values).length || x.controls.length)

  // Which of Perfirma's records each row is: the same ID, the same transaction code, else a similar name
  // (helped a little when it is on the same system). Each record is matched at most once, best first.
  const pairs: { row: number, rec: Existing, score: number, why: string }[] = []
  read.forEach((x, k) => {
    const name = String(x.values.name ?? x.values.technical_name ?? ''); const ref = String(x.values.ref ?? ''); const cs = codes(x.text)
    for (const e of existing) {
      let score = 0, why = ''
      if (ref && norm(ref) === norm(e.ref)) { score = 1; why = 'Same ID' }
      const shared = [...codes(`${e.name ?? ''} ${e.technical_name ?? ''}`)].find(c => cs.has(c))
      if (shared && score < 0.95) { score = 0.95; why = `Same transaction or program, ${shared}` }
      const sim = name ? similar(name, String(e.name ?? e.technical_name ?? e.ref)) : 0
      const sameSystem = x.values.system_id && e.system_id && x.values.system_id === e.system_id
      const s2 = sim >= 0.35 && sameSystem ? Math.min(0.94, sim + 0.15) : sim
      if (s2 > score) { score = s2; why = sim === 1 ? 'Same name' : sameSystem && sim < 0.55 ? 'Similar name, on the same system' : 'Similar name' }
      // A record that belongs to one control (an automated control drafted from the RCM) is the row naming that control, when nothing closer is found.
      if (score < 0.9 && e.control_id && x.controls.some(c => c.id === e.control_id)) { score = 0.9; why = 'Same control' }
      if (score >= 0.55) pairs.push({ row: k, rec: e, score, why })
    }
  })
  pairs.sort((a, b) => b.score - a.score)
  const matchOf = new Map<number, typeof pairs[0]>(); const taken = new Set<string>()
  for (const p of pairs) if (!matchOf.has(p.row) && !taken.has(p.rec.id)) { matchOf.set(p.row, p); taken.add(p.rec.id) }

  const segOf = new Map(look.controls.map(c => [c.id, c.segment ?? '']))
  const rows: PlanRow[] = read.map((x, k) => {
    const m = matchOf.get(k); const segments = [...new Set(x.controls.map(c => segOf.get(c.id)).filter(Boolean) as string[])].sort()
    const values = { ...x.values }
    if (field.has('segment') && blank(values.segment) && segments.length) values.segment = segments.join('; ')
    if (field.has('control_id') && x.controls.length) values.control_id = x.controls[0].id
    const { fill, differs } = m ? compare(r, values, m.rec) : { fill: [], differs: [] }
    const name = String(values.name ?? values.technical_name ?? m?.rec.name ?? m?.rec.technical_name ?? ''); const ref = String(values.ref ?? '')
    let action: Action, why: string
    if (m) { action = fill.length || x.controls.length ? 'update' : 'skip'; why = fill.length ? `${m.why}: fills in ${fill.length} blank${fill.length === 1 ? '' : 's'}` : x.controls.length ? `${m.why}: links it to its controls` : `${m.why}: nothing to add` }
    else if (!name) { action = 'skip'; why = 'No name' }
    else if (x.controls.length) { action = 'new'; why = 'Not in Perfirma yet, and a control uses it' }
    else { action = 'skip'; why = 'Not in Perfirma, and no control uses it' }
    return { n: x.n, ref, name, action, why, match: m ? { id: m.rec.id, ref: m.rec.ref, name: String(m.rec.name ?? m.rec.technical_name ?? m.rec.ref), why: m.why, score: Math.round(m.score * 100) / 100 } : null,
      values, fill, differs, controls: x.controls.map(c => ({ id: c.id, ref: c.control_ref })), segments, notes: x.notes }
  })
  return { sheet: table.sheet.name, headerRow: table.at + 1, columns, targets, rows, unused: columns.filter(c => !c.target && c.header).map(c => c.header) }
}

/** What a row would fill in on a record (its blanks only), and where the file and Perfirma disagree. */
export function compare (r: Resource, values: Record<string, unknown>, rec: Existing) {
  const fill: Fill[] = []; const differs: { label: string, theirs: string, ours: string }[] = []
  for (const f of r.fields) {
    if (f.name === 'ref' || f.name === 'name' || !(f.name in values)) continue
    const v = values[f.name]; const ours = rec[f.name]
    if (f.type === 'datafields') {
      const have = new Set((Array.isArray(ours) ? ours : []).map((x: any) => norm(x?.field)))
      const add = (v as any[]).filter(x => !have.has(norm(x.field)))
      if (add.length) fill.push({ field: f.name, label: f.label, display: `adds ${add.map(x => x.field).join('; ')}` })
      continue
    }
    if (blank(ours) || (f.type === 'boolean' && ours === null)) fill.push({ field: f.name, label: f.label, display: show(v) })
    else if (f.type !== 'ref' && norm(show(ours)) !== norm(show(v))) differs.push({ label: f.label, theirs: show(v), ours: show(ours) })
  }
  return { fill, differs }
}

/** The update for a record: its blanks from the row, and new key fields added to the ones it has. */
export function fillValues (r: Resource, values: Record<string, unknown>, rec: Existing): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const x of compare(r, values, rec).fill) {
    if (x.field === 'data_fields') { const have = Array.isArray(rec.data_fields) ? rec.data_fields : []; const names = new Set(have.map((d: any) => norm(d?.field)))
      out.data_fields = [...have, ...(values.data_fields as any[]).filter(d => !names.has(norm(d.field)))] } else out[x.field] = values[x.field]
  }
  return out
}

/** A new record from a row: its own ID if free, else the next one in Perfirma's series. */
export function newRecord (r: Resource, row: PlanRow, takenRefs: Set<string>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row.values }
  let ref = String(out.ref ?? '').trim().slice(0, 50)
  if (!ref || takenRefs.has(ref.toLowerCase())) {
    const p = REF_PREFIX[r.key] ?? 'REC'; let i = 1
    while (takenRefs.has(`${p}-${String(i).padStart(3, '0')}`.toLowerCase())) i++
    ref = `${p}-${String(i).padStart(3, '0')}`
  }
  takenRefs.add(ref.toLowerCase()); out.ref = ref
  if (r.key === 'ai-uses' && !out.kind) out.kind = 'assisted_step'
  return out
}
