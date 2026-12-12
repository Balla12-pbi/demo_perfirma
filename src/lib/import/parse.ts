// Reading the company's files: group structure, FSLI matrix, Active Directory
// and the RCM extract, as Excel (any tab) or CSV. Columns are found by the
// names companies actually use; a file is checked before anything is saved.
import * as XLSX from 'xlsx'
import { splitSystemNames } from '@/lib/domain/lists'

export type ImportKind = 'structure' | 'fsli_matrix' | 'directory' | 'rcm'
/** row and message say it; the rest lets set-up's assistant fix it in place: which tab, which rows and column, and what could go there. */
export type Problem = { row: number | null, message: string, sheet?: string, code?: 'missing' | 'duplicate' | 'choose' | 'blank', rows?: number[], col?: number, what?: string, choices?: string[], cols?: Record<string, number> }
export type Parsed<T> = { rows: T[], errors: Problem[], warnings: Problem[], sheet: string | null, reportRows?: ReportRow[] }

export type StructureRow = { code: string, name: string, segment: string | null, business_unit: string | null, region: string | null, country: string | null, parent_code: string | null }
export type MatrixRow = { fsli: string, statement: string | null, account_number: string | null, account_name: string | null, process: string | null, process_code: string | null, relation: 'P' | 'S' | 'Pv' }
export type DirectoryRow = { employee_id: string, full_name: string, email: string | null, title: string | null, team: string | null, manager_employee_id: string | null, active: boolean }
export type RcmRow = {
  control_ref: string, name: string, description: string | null, objective: string | null, risk_ref: string | null, risk_description: string | null,
  process: string | null, owner: string | null, frequency: string | null, nature: 'manual' | 'it_dependent' | 'automated', key_control: boolean,
  uses_threshold: boolean, threshold_note: string | null, entities: string[], fslis: string[]
  accounts: string[], sub_process: string | null, segment: string | null, assertions: string | null, control_kind: 'preventive' | 'detective' | null,
  technology: string | null, technology_role: string | null, manual_review: string | null, owner_function: string | null, evidence_retained: string | null,
  /** IDs the file gives its systems and interfaces ("SYS-ERP: ERP"), by lower-case name. */
  it_refs?: Record<string, string>,
  related_itgc: string | null, due_by: string | null, preparers: { name: string, fn: string | null }[], reviewers: { name: string, fn: string | null }[],
  systems: string[], reports: { ref: string | null, name: string }[], interfaces: string[], suggestions: Suggestions
}
export type ReportRow = { ref: string, name: string, system: string | null, report_type: string | null, parameters: string | null, ca_procedure: string | null, controls: string[] }
export type Suggestions = { threshold?: string, interface?: boolean, ai?: boolean, bot?: boolean, reports?: boolean, system?: boolean }

const MAX_ROWS = 50_000
const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()
// A cell may list several things, one per line: the lines are kept.
const keepLines = (v: unknown) => String(v ?? '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim()
const norm = (v: unknown) => clean(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const NOTHING = /^(-|–|—|n\/?a|none)$/i
const orNull = (v: string) => (v === '' || NOTHING.test(v) ? null : v)
/** A line of notes under a table: one cell filled, or a heading, not a record. */
const isNote = (r: string[]) => r.filter(Boolean).length <= 1
const yes = (v: string) => /^(y|yes|true|1|x|key|✓)$/i.test(v.trim())

/** Every sheet of a workbook (or a CSV), as rows of trimmed strings. */
export function readSheets (buf: ArrayBuffer | Uint8Array): { name: string, rows: string[][] }[] {
  const wb = XLSX.read(buf, { type: 'array', cellDates: false, cellFormula: false, cellHTML: false, dense: true })
  return wb.SheetNames.map(name => ({
    name,
    rows: (XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: false, blankrows: false, defval: '' }) as unknown[][])
      .slice(0, MAX_ROWS).map(r => r.map(keepLines))
  }))
}

type Spec = Record<string, RegExp>
/** The header row: the first of the first 25 rows that names every required column. */
function findHeader (rows: string[][], spec: Spec, required: string[]) {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const cells = rows[i].map(norm)
    const col: Record<string, number> = {}
    for (const [k, re] of Object.entries(spec)) { const j = cells.findIndex(c => re.test(c)); if (j >= 0) col[k] = j }
    if (required.every(k => col[k] !== undefined)) return { at: i, col }
  }
  return null
}
const cell = (r: string[], col: Record<string, number>, k: string) => (col[k] === undefined ? '' : r[col[k]] ?? '')

/** Run a parser over each sheet; the first one whose header it recognises wins. */
function firstSheet<T> (sheets: { name: string, rows: string[][] }[], spec: Spec, required: string[], what: string,
  build: (rows: string[][], col: Record<string, number>, at: number) => Omit<Parsed<T>, 'sheet'>): Parsed<T> {
  for (const s of sheets) {
    const h = findHeader(s.rows, spec, required)
    if (h) { const b = build(s.rows, h.col, h.at); const at = (x: Problem): Problem => ({ ...x, sheet: s.name })
      return { ...b, errors: b.errors.map(at), warnings: b.warnings.map(at), sheet: s.name } }
  }
  return { rows: [], errors: [{ row: null, message: `No sheet has the columns a ${what} needs: ${required.join(', ').replace(/_/g, ' ')}.` }], warnings: [], sheet: null }
}

const dupCheck = <T>(rows: T[], key: (r: T) => string, label: string, rowOf: (i: number) => number, col?: number): Problem[] => {
  const seen = new Map<string, number>(); const out: Problem[] = []
  rows.forEach((r, i) => { const k = key(r).toLowerCase(); if (!k) return
    if (seen.has(k)) out.push({ row: rowOf(i), message: `Duplicate ${label} "${key(r)}" (also on row ${seen.get(k)}).`, code: 'duplicate', rows: [rowOf(i)], col, what: label }); else seen.set(k, rowOf(i)) })
  return out
}

// ── group structure: entities, segment, business unit, region; only, no financial data ──
export function parseStructure (sheets: ReturnType<typeof readSheets>): Parsed<StructureRow> {
  const spec: Spec = { code: /^(entity )?(code|id|number|no)$|^entity (code|id)$|^legal entity (code|id)$/, name: /^(entity|legal entity)( name)?$|^name$/,
    segment: /^(segment|business segment|division)$/, business_unit: /^(business unit|bu)( code| name)?$/, region: /^region$/, country: /^country$/, parent: /^parent( entity)?( code| id)?$/ }
  return firstSheet(sheets, spec, ['code', 'name'], 'group structure', (rows, col, at) => {
    const body = rows.slice(at + 1).map((r, i) => ({ r, n: at + 2 + i })).filter(x => (cell(x.r, col, 'code') || cell(x.r, col, 'name')) && !isNote(x.r))
    const out = body.map(({ r }) => ({ code: cell(r, col, 'code'), name: cell(r, col, 'name'), segment: orNull(cell(r, col, 'segment')), business_unit: orNull(cell(r, col, 'business_unit')),
      region: orNull(cell(r, col, 'region')), country: orNull(cell(r, col, 'country')), parent_code: orNull(cell(r, col, 'parent')) }))
    // A parent may be given by name: hold its code.
    const byName = new Map(out.map(x => [x.name.toLowerCase(), x.code]))
    out.forEach(x => { if (x.parent_code) x.parent_code = byName.get(x.parent_code.toLowerCase()) ?? x.parent_code })
    const errors: Problem[] = [...out.flatMap((x, i) => !x.code || !x.name ? [{ row: body[i].n, message: 'An entity needs a code and a name.', code: 'missing' as const, rows: [body[i].n], col: x.code ? col.name : col.code, what: x.code ? 'entity name' : 'entity code' }] : []),
      ...dupCheck(out, x => x.code, 'entity code', i => body[i].n, col.code)]
    // An entity in more than one segment is a blocking error.
    const segs = new Map<string, Set<string>>()
    out.forEach(x => { if (x.code && x.segment) segs.set(x.code.toLowerCase(), new Set([...(segs.get(x.code.toLowerCase()) ?? []), x.segment])) })
    segs.forEach((s, code) => { if (s.size > 1) errors.push({ row: null, message: `Entity ${code.toUpperCase()} is in more than one segment: ${[...s].join(', ')}.`, code: 'choose', col: col.segment, what: 'segment', choices: [...s],
      rows: out.flatMap((x, i) => x.code.toLowerCase() === code && x.segment ? [body[i].n] : []) }) })
    const warnings = out.flatMap((x, i) => !x.segment ? [{ row: body[i].n, message: `${x.code} has no segment.` }] : [])
    return { rows: out.filter(x => x.code && x.name), errors, warnings }
  })
}

// ── FSLI × chart of accounts × business process ──
const STATEMENT = (v: string) => /balance|financial position|^bs$/i.test(v) ? 'balance_sheet' : /income|profit|p ?& ?l|^is$/i.test(v) ? 'income_statement' : /disclos|note|present/i.test(v) ? 'disclosure' : null
const RELATION = (v: string): 'P' | 'S' | 'Pv' => /^pv$|pervasive/i.test(v.trim()) ? 'Pv' : /^s$|secondary/i.test(v.trim()) ? 'S' : 'P'
export function parseFsliMatrix (sheets: ReturnType<typeof readSheets>): Parsed<MatrixRow> {
  const spec: Spec = { fsli: /^(fsli|financial statement line( item)?|fs line( item)?|line item|caption)$/, statement: /^(financial )?statement$|^category$/,
    account_number: /^(gl )?(account|acct)( number| no| code| id)?$|^gl( code)?$/, account_name: /^(gl )?(account|acct) (name|description)$/,
    process: /^(business )?process( name)?$|^cycle$/, process_code: /^process code$/, relation: /^(relation|role|p ?\/ ?s|primary ?\/ ?secondary)$/ }
  return firstSheet(sheets, spec, ['fsli'], 'FSLI matrix', (rows, col, at) => {
    const isFsli = (v: string) => !!v && !/^(#|total\b)/i.test(v)
    const body = rows.slice(at + 1).map((r, i) => ({ r, n: at + 2 + i })).filter(x => isFsli(cell(x.r, col, 'fsli')) && !isNote(x.r))
    // A grid: one column per process, with P, S or Pv in the cells.
    if (col.process === undefined) {
      const used = new Set(Object.values(col))
      const MARK = /^(p|s|pv)$/i
      const procCols = rows[at].map((h, j) => ({ h, j })).filter(({ h, j }) => h && !h.startsWith('#') && !used.has(j)
        && body.some(x => MARK.test(x.r[j] ?? '')) && body.every(x => !x.r[j] || MARK.test(x.r[j])))
      if (procCols.length) {
        const out: MatrixRow[] = body.flatMap(({ r }) => procCols.filter(p => r[p.j]).map(p => {
          const m = p.h.match(/^([A-Z][A-Z0-9&]{1,7})\s+(.+)$/)
          return { fsli: cell(r, col, 'fsli'), statement: STATEMENT(cell(r, col, 'statement')), account_number: null, account_name: null,
            process: m ? m[2] : p.h, process_code: m ? m[1] : null, relation: RELATION(r[p.j]) }
        }))
        const warnings = body.filter(({ r }) => !procCols.some(p => r[p.j])).map(x => ({ row: x.n, message: `${cell(x.r, col, 'fsli')} has no business process.` }))
        return { rows: out, errors: [], warnings }
      }
    }
    const out: MatrixRow[] = body.map(({ r }) => ({ fsli: cell(r, col, 'fsli'), statement: STATEMENT(cell(r, col, 'statement')),
      account_number: orNull(cell(r, col, 'account_number')), account_name: orNull(cell(r, col, 'account_name')),
      process: orNull(cell(r, col, 'process')), process_code: orNull(cell(r, col, 'process_code')), relation: RELATION(cell(r, col, 'relation')) }))
    const errors: Problem[] = []
    // One account, one FSLI.
    const acct = new Map<string, string>()
    out.forEach((x, i) => { if (!x.account_number) return; const prev = acct.get(x.account_number)
      if (prev && prev.toLowerCase() !== x.fsli.toLowerCase()) errors.push({ row: body[i].n, message: `Account ${x.account_number} is mapped to both ${prev} and ${x.fsli}.`, code: 'choose', col: col.fsli, what: 'FSLI', choices: [prev, x.fsli],
        rows: out.flatMap((y, j) => y.account_number === x.account_number ? [body[j].n] : []) }); else acct.set(x.account_number, x.fsli) })
    const warnings = out.flatMap((x, i) => !x.process ? [{ row: body[i].n, message: `${x.fsli}${x.account_number ? ' / ' + x.account_number : ''} has no business process.` }] : [])
    return { rows: out, errors, warnings }
  })
}

// ── Active Directory ──
export function parseDirectory (sheets: ReturnType<typeof readSheets>): Parsed<DirectoryRow> {
  const spec: Spec = { employee_id: /^(employee|staff|person|user)( id| number| no)?$|^(employee|user) ?id$|^id$/, name: /^(full |display )?name$|^employee name$/,
    email: /^(work )?e ?mail( address)?$|^upn$/, title: /^(job )?title$|^position$/, team: /^(team|department|dept)$/,
    manager: /^manager( employee)?( id| number)?$|^line manager( id)?$|^reports to( id)?$/, status: /^(status|active|employment status)$/ }
  return firstSheet(sheets, spec, ['employee_id', 'name'], 'directory', (rows, col, at) => {
    const body = rows.slice(at + 1).map((r, i) => ({ r, n: at + 2 + i })).filter(x => cell(x.r, col, 'employee_id') && !isNote(x.r))
    const out = body.map(({ r }) => { const st = cell(r, col, 'status')
      return { employee_id: cell(r, col, 'employee_id'), full_name: cell(r, col, 'name'), email: orNull(cell(r, col, 'email').toLowerCase()),
        title: orNull(cell(r, col, 'title')), team: orNull(cell(r, col, 'team')), manager_employee_id: orNull(cell(r, col, 'manager')),
        active: !st || !/^(inactive|left|leaver|terminated|disabled|no|false|0)$/i.test(st) } })
    const errors = [...out.flatMap((x, i) => !x.full_name ? [{ row: body[i].n, message: `${x.employee_id} has no name.`, code: 'missing' as const, rows: [body[i].n], col: col.name, what: 'name' }] : []),
      ...dupCheck(out, x => x.employee_id, 'employee ID', i => body[i].n, col.employee_id), ...dupCheck(out, x => x.email ?? '', 'email', i => body[i].n, col.email)]
    // A manager may be given by name: hold their employee ID.
    const byName = new Map(out.map(x => [x.full_name.toLowerCase(), x.employee_id]))
    out.forEach(x => { if (x.manager_employee_id) x.manager_employee_id = byName.get(x.manager_employee_id.toLowerCase()) ?? x.manager_employee_id })
    return { rows: out.filter(x => x.full_name), errors, warnings: [] }
  })
}

// ── RCM extract from the GRC ──
const FREQ: [RegExp, string][] = [[/continu|real ?time|ongoing/i, 'continuous'], [/daily|day/i, 'daily'], [/week/i, 'weekly'], [/month/i, 'monthly'],
  [/quarter/i, 'quarterly'], [/semi|half/i, 'semi_annual'], [/annual|year/i, 'annual'], [/event|ad ?hoc|as (needed|required)|transaction|when it happens|each occurrence|per occurrence|on demand/i, 'event_driven']]
const NATURE = (v: string): RcmRow['nature'] => /^auto|automated/i.test(v) ? 'automated' : /it.?dep|semi|it-dependent|manual.*system/i.test(v) ? 'it_dependent' : 'manual'
const KIND = (v: string): RcmRow['control_kind'] => /prevent/i.test(v) ? 'preventive' : /detect/i.test(v) ? 'detective' : null
const NO_PERSON = /^(n\/?a|none|-|–)(\b|$)/i

/** What the description suggests, for the control owner to confirm. Words only: nothing is decided here. */
export function scanDescription (text: string | null, technology: string | null = null): Suggestions {
  const t = text ?? ''; const tech = technology ?? ''; const out: Suggestions = {}
  const m = t.match(/\b(?:above|over|exceed(?:s|ing)?|greater than|more than|in excess of)\s+((?:[£$€]|[A-Z]{3}\s)?\s?\d[\d,.]*\s?(?:%|k|m|bn)?)/i) ?? t.match(/\b(tolerance|threshold|materiality)\b/i)
  if (m) out.threshold = m[0].trim()
  if (/\binterfaces?\b|file transfer|middleware|\bfeeds?\b/i.test(t)) out.interface = true
  if (/\bai\b|ai agent|machine learning|\bllm\b/i.test(t + ' ' + tech)) out.ai = true
  if (/\bbots?\b|\brpa\b/i.test(t + ' ' + tech)) out.bot = true
  if (/\breports?\b|\bextracts?\b|\bipe\b|\bregisters?\b/i.test(t)) out.reports = true
  if (/\b(erp|sap|oracle|netsuite|workday|system)\b/i.test(t)) out.system = true
  return out
}

/** "RPT-C01: Price change log" lines, or plain names or IDs, as reports. */
/** "IF-010: Bank feed" → the name, with its ID kept in refs: an ID starts with a capital and has a hyphen. */
export const withIds = (names: string[], refs: Record<string, string>) => names.map(x => {
  const m = x.match(/^([A-Z][A-Z0-9]*-[\w.-]+)\s*:\s*(.+)$/); if (!m) return x
  refs[m[2].trim().toLowerCase()] = m[1]; return m[2].trim()
})
// "RPT-014: Aged debtors" is an ID and a name, in either column; a bare ID is its own name until the reports tab names it.
const asReports = (ids: string, names: string, list: (v: string) => string[]) => {
  const split = (x: string) => { const m = x.match(/^([A-Z0-9][\w.-]*)\s*:\s*(.+)$/); return m ? { ref: m[1], name: m[2].trim() } : null }
  const named = list(names).map(x => split(x) ?? { ref: null, name: x })
  const seen = new Set(named.map(x => x.ref).filter(Boolean))
  return [...named, ...list(ids).map(x => split(x) ?? { ref: /^[A-Z0-9][\w.-]*$/.test(x) ? x : null, name: x }).filter(x => !x.ref || !seen.has(x.ref))]
}

// The reports tab that some RCM workbooks carry.
export function parseReports (sheets: ReturnType<typeof readSheets>): ReportRow[] {
  const spec: Spec = { ref: /^report (id|ref|reference|number|no)$/, name: /^report( name| title)?$/, system: /^(source )?system$/, type: /^report type$|^type$/,
    parameters: /^(key )?parameters$/, ca: /^completeness (and|&)? ?accuracy|^c ?a procedure/, controls: /^used in controls?|^controls?( id)?$/ }
  for (const s of sheets) {
    const h = findHeader(s.rows, spec, ['ref', 'name']); if (!h) continue
    return s.rows.slice(h.at + 1).filter(r => cell(r, h.col, 'ref') && !isNote(r)).map(r => ({ ref: cell(r, h.col, 'ref'), name: cell(r, h.col, 'name'),
      system: orNull(cell(r, h.col, 'system')), report_type: orNull(cell(r, h.col, 'type')), parameters: orNull(cell(r, h.col, 'parameters')),
      ca_procedure: orNull(cell(r, h.col, 'ca')), controls: cell(r, h.col, 'controls').split(/[;,\n]| and /).map(x => x.trim()).filter(Boolean) }))
  }
  return []
}

// A tab of an RCM. An extract may hold one tab for each segment or process, so every tab with the columns counts.
export function parseRcm (sheets: ReturnType<typeof readSheets>): Parsed<RcmRow> {
  const spec: Spec = { ref: /^control (id|ref|reference|number|no)$|^ctrl id$/, name: /^control( name| title)?$/, description: /^control (description|activity)$|^description$/,
    objective: /^(control )?objective$/, risk_ref: /^risk (id|ref|reference|number)$/, risk_description: /^risk$|^risk description\b|^what could go wrong$/,
    process: /^(business )?process( name)?$|^cycle$/, sub_process: /^(\w+ )?sub ?process$/, owner: /^(control )?owner( email| id| name)?$|^performer$/, owner_function: /^control owner function$/,
    frequency: /^frequency$/, nature: /^(nature|type|control type|control nature|automation|manual automated)$/, kind: /^preventive detective$|^detective preventive$/,
    key: /^key( control)?$/, threshold: /^threshold$|^uses threshold$/, entities: /^entit(y|ies)( in scope)?$|^legal entit(y|ies)( in scope)?$/, fslis: /^fslis?$|^financial statement line items?$/,
    accounts: /^gl accounts?$|^accounts?$|^account numbers?$/, segment: /^segment$/, assertions: /assertions$/, technology: /^technology( used)?$/, technology_role: /^role of technology$/,
    manual_review: /^manual review/, preparer: /^preparers?$/, preparer_fn: /^preparer function$/, reviewer: /^reviewers?$/, reviewer_fn: /^reviewer function$/,
    reports: /^(key )?reports?( ipe)?( used)?\b|^ipe( used)?$/, report_names: /^report names?$/, systems: /^source systems?$|^(supporting )?(it )?systems?( used)?$/, interfaces: /^interfaces?( used)?$/,
    evidence: /^evidence( retained)?$/, related_itgc: /itgcs?\b/, due_by: /^(control )?due( by)?$/ }
  const all: RcmRow[] = []; const errors: Problem[] = []; const warnings: Problem[] = []; let first: string | null = null
  // Entity codes may be split by commas; names often contain commas ("Accounts receivable, net"), so those are split by semicolons or lines only.
  const list = (v: string, commas = true) => v.split(commas ? /[;,\n]/ : /[;\n]/).map(s => s.trim()).filter(s => s && !NOTHING.test(s))
  const seen = new Map<string, string>()
  for (const s of sheets) {
    const h = findHeader(s.rows, spec, ['ref']); if (!h) continue
    first ??= s.name; const { at, col } = h
    // "OTC sub-process": the column says the process.
    const prefix = col.sub_process === undefined ? null : (s.rows[at][col.sub_process] ?? '').match(/^([A-Za-z0-9]+)[ -]+sub/i)?.[1] ?? null
    const body = s.rows.slice(at + 1).map((r, i) => ({ r, n: at + 2 + i })).filter(x => cell(x.r, col, 'ref') && !isNote(x.r))
    const people = (names: string, fn: string) => list(names, false).filter(n => !NO_PERSON.test(n)).map(name => ({ name, fn: orNull(fn) }))
    // A row of a control with no ID: it cannot be loaded, so it is said rather than dropped in silence.
    s.rows.slice(at + 1).forEach((r, i) => { const n = at + 2 + i
      if (!cell(r, col, 'ref') && (cell(r, col, 'description') || cell(r, col, 'name')) && r.filter(Boolean).length >= 3) warnings.push({ row: n, sheet: s.name, code: 'missing', rows: [n], col: col.ref, what: 'control ID',
        message: `Row ${n} has no control ID, so it is left out: ${(cell(r, col, 'name') || cell(r, col, 'description')).slice(0, 80)}` }) })
    body.forEach(({ r, n }) => {
      const ref = cell(r, col, 'ref'); const k = ref.toLowerCase()
      if (seen.has(k)) { errors.push({ row: n, message: `Duplicate control ID "${ref}" (also on ${seen.get(k)}).`, sheet: s.name, code: 'duplicate', rows: [n], col: col.ref, what: 'control ID' }); return }
      seen.set(k, `row ${n}`)
      const th = cell(r, col, 'threshold'); const fq = cell(r, col, 'frequency'); const desc = orNull(cell(r, col, 'description')); const sub = orNull(cell(r, col, 'sub_process')); const tech = orNull(cell(r, col, 'technology'))
      const it_refs: Record<string, string> = {}
      const row: RcmRow = { control_ref: ref, name: cell(r, col, 'name') || sub || (desc ? desc.split(/(?<=[.;])\s/)[0].slice(0, 120) : ref), description: desc,
        objective: orNull(cell(r, col, 'objective')), risk_ref: orNull(cell(r, col, 'risk_ref')), risk_description: orNull(cell(r, col, 'risk_description')),
        process: orNull(cell(r, col, 'process')) ?? prefix, owner: orNull(cell(r, col, 'owner')), frequency: FREQ.find(([re]) => re.test(fq))?.[1] ?? null,
        nature: NATURE(cell(r, col, 'nature')), key_control: yes(cell(r, col, 'key')),
        uses_threshold: !!th && !/^(no|n|none|false|0|-|n\/a)$/i.test(th), threshold_note: th && !yes(th) && !/^(no|n|none|false|0|-|n\/a)$/i.test(th) ? th : null,
        entities: list(cell(r, col, 'entities')), fslis: list(cell(r, col, 'fslis'), false), accounts: list(cell(r, col, 'accounts')),
        sub_process: sub, segment: orNull(cell(r, col, 'segment')), assertions: orNull(cell(r, col, 'assertions')), control_kind: KIND(cell(r, col, 'kind')),
        technology: tech, technology_role: orNull(cell(r, col, 'technology_role')), manual_review: orNull(cell(r, col, 'manual_review')), owner_function: orNull(cell(r, col, 'owner_function')),
        evidence_retained: orNull(cell(r, col, 'evidence')), related_itgc: orNull(cell(r, col, 'related_itgc')), due_by: orNull(cell(r, col, 'due_by')),
        preparers: people(cell(r, col, 'preparer'), cell(r, col, 'preparer_fn')), reviewers: people(cell(r, col, 'reviewer'), cell(r, col, 'reviewer_fn')),
        systems: withIds(splitSystemNames(cell(r, col, 'systems')), it_refs), reports: asReports(cell(r, col, 'reports'), cell(r, col, 'report_names'), v => list(v, false)), interfaces: withIds(list(cell(r, col, 'interfaces'), false), it_refs), it_refs,
        suggestions: scanDescription(desc, tech) }
      all.push(row)
      const missing = [!row.owner && 'owner', !row.frequency && 'frequency', !row.description && 'description'].filter(Boolean)
      if (missing.length) warnings.push({ row: n, message: `${ref} has no ${missing.join(', ')}.`, sheet: s.name, code: 'blank', what: ref,
        cols: Object.fromEntries((['owner', 'frequency', 'description'] as const).filter(k => missing.includes(k) && col[k] !== undefined).map(k => [k, col[k]])) })
    })
  }
  if (!first) return { rows: [], errors: [{ row: null, message: 'No sheet has a control ID column. Check the extract has a column called Control ID.' }], warnings: [], sheet: null }
  return { rows: all, errors, warnings, sheet: first, reportRows: parseReports(sheets) }
}

export const PARSERS = { structure: parseStructure, fsli_matrix: parseFsliMatrix, directory: parseDirectory, rcm: parseRcm } as const

/** What a load would change against what is there now, by business key. */
export function diff<T extends Record<string, unknown>> (incoming: T[], existing: T[], key: (x: T) => string, fields: (keyof T)[]) {
  const now = new Map(existing.map(x => [key(x).toLowerCase(), x]))
  const seen = new Set<string>()
  const changes: { type: 'added' | 'changed' | 'removed', key: string, fields?: string[] }[] = []
  for (const x of incoming) {
    const k = key(x).toLowerCase(); seen.add(k); const was = now.get(k)
    if (!was) { changes.push({ type: 'added', key: key(x) }); continue }
    const moved = fields.filter(f => String(x[f] ?? '') !== String(was[f] ?? '')).map(String)
    if (moved.length) changes.push({ type: 'changed', key: key(x), fields: moved })
  }
  for (const [k, x] of now) if (!seen.has(k)) changes.push({ type: 'removed', key: key(x) })
  return changes
}
