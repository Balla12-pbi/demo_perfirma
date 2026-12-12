// Several files at once: what each tab holds, worked out from its column headings; the assistant's
// fixes, made to the rows before they are read; and the agreed terms. Pure: the browser uses it to
// check the files before anything is sent, and the server uses the same code when they are loaded.
import { PARSERS, type DirectoryRow, type ImportKind, type MatrixRow, type Parsed, type RcmRow, type StructureRow } from './parse'
import type { Term, TermType } from '@/lib/domain/taxonomy'

export type Sheet = { name: string, rows: string[][] }
export type Kind = ImportKind | 'terms'
export const KIND_LABEL: Record<Kind, string> = { terms: 'Agreed terms', structure: 'Group structure', fsli_matrix: 'FSLI matrix', directory: 'Active Directory', rcm: 'RCM extract' }
/** The order they load in, so each finds what it points to. */
export const ORDER: ImportKind[] = ['structure', 'fsli_matrix', 'directory', 'rcm']
/** One change to a file's rows. Rows count as the messages do, from 1. */
export type Fix = { sheet: string, row: number, drop?: boolean, col?: number, value?: string }

export function applyFixes (sheets: Sheet[], fixes: Fix[]): Sheet[] {
  if (!fixes.length) return sheets
  return sheets.map(s => { const mine = fixes.filter(f => f.sheet === s.name); if (!mine.length) return s
    const rows = s.rows.map(r => r)
    for (const f of mine) { const r = rows[f.row - 1]; if (!r) continue
      // A dropped row is emptied, so the rows after it keep their numbers.
      if (f.drop) rows[f.row - 1] = []
      else if (f.col !== undefined && f.col >= 0) { const n = [...r]; while (n.length <= f.col) n.push(''); n[f.col] = (f.value ?? '').trim(); rows[f.row - 1] = n } }
    return { name: s.name, rows } })
}

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const TERM = /^(agreed|preferred|standard|approved|official|correct) (term|name|terminology|taxonomy|wording|process|business process|process name|business process name|label)$/
const ALIAS = /^(also known as|aka|other names?|also called|existing (term|name|terminology)s?|current (term|name)s?|old (term|name)s?|alias(es)?|synonyms?|other terms?)$/

// Files that belong to a centre, not to set-up: said, and set aside.
const LATER: [RegExp, string][] = [
  [/^in scope$/, 'the year’s scoping: upload it in Scope'], [/^(app ref|application name|hosting)$/, 'an IT systems register: upload it in IT systems & interfaces'],
  [/^interface (ref|id|name)$/, 'an interface register: upload it in IT systems & interfaces'], [/^(vendor ref|provider|cuec|soc period from)$/, 'a provider register: upload it in Service organisations'],
  [/^bot (id|ref|name)$/, 'a BOT register: upload it in IT dependencies'], [/^itac ref$/, 'an automated controls list: upload it in IT dependencies'], [/^report (ref|id)$/, 'a report inventory: upload it in IT dependencies'],
  [/^ai (system|agent|use|model)$/, 'an AI register: upload it in AI in controls'], [/^data owner$/, 'a data dictionary: use it in Data'], [/^(dataset|dataset id)$/, 'a list of input data: upload it in Data'], [/^filing$|^fslis? as filed$/, 'the FSLIs as filed: upload it in Master data → FSLIs as filed']
]

/** What one tab holds, by its headings: a kind Perfirma loads here, a reports tab of an RCM, or where else it belongs. */
export function sheetKind (s: Sheet): { kind: Kind | 'reports' | null, later?: string } {
  for (let i = 0; i < Math.min(s.rows.length, 25); i++) {
    const h = s.rows[i].map(norm).filter(Boolean); if (!h.length) continue
    const has = (re: RegExp) => h.some(x => re.test(x)); const count = (...res: RegExp[]) => res.filter(has).length
    if (has(TERM) && h.length <= 12) return { kind: 'terms' }
    if (h.length < 2) continue
    if (has(/^in scope$/) && has(/^(fsli|entity|account)/)) return { kind: null, later: LATER[0][1] }
    if (has(/^control (id|ref|reference|number|no)$|^ctrl id$/) && count(/^(control )?(description|activity)$|^control description$/, /^(control )?owner/, /^frequency$/, /objective$/, /^risk/, /^key( control)?$/, /^(business )?process/, /^control name$/) >= 2) return { kind: 'rcm' }
    if (has(/^report (id|ref|reference|number|no)$/) && has(/^report( name| title)?$/) && has(/controls?/)) return { kind: 'reports' }
    if (has(/^(employee|staff|person|user) ?(id|number|no)$/) && has(/name$/)) return { kind: 'directory' }
    if (has(/^id$/) && has(/name$/) && has(/^(work )?e ?mail( address)?$|^upn$|^job title$/)) return { kind: 'directory' }
    const later = LATER.find(([re]) => has(re)); if (later) return { kind: null, later: later[1] }
    if (has(/^(entity |legal entity )?(code|id|number|no)$/) && has(/^(entity|legal entity)( name)?$|^name$/) && count(/segment$|^division$/, /^region$/, /^country$/, /^parent/, /^business unit|^bu$/, /^(legal )?entity/) >= 1) return { kind: 'structure' }
    if (has(/^(fsli|financial statement line( item)?|fs line( item)?|line item|caption)$/)) {
      const grid = s.rows.slice(i + 1, i + 60).some(r => r.filter(c => /^(p|s|pv)$/i.test(c)).length > 0)
      if (grid || has(/account|^gl/) || has(/process|^cycle$/)) return { kind: 'fsli_matrix' }
    }
  }
  return { kind: null }
}

/** One load: the tabs of a file that hold one kind. */
export type Part = { kind: Kind, sheets: string[] }
export function partsOf (sheets: Sheet[], force?: Kind | null): { parts: Part[], later: string | null } {
  if (force) return { parts: [{ kind: force, sheets: sheets.map(s => s.name) }], later: null }
  const found = sheets.map(s => ({ name: s.name, ...sheetKind(s) }))
  const parts: Part[] = []
  const rcm = found.filter(f => f.kind === 'rcm').map(f => f.name)
  for (const f of found) {
    if (!f.kind || f.kind === 'reports' || f.kind === 'rcm') continue
    // Each tab of a matrix is read on its own: accounts on one, processes on another.
    parts.push({ kind: f.kind, sheets: [f.name] })
  }
  // An RCM may have a tab for each process; they are one load, with its reports tab.
  if (rcm.length) parts.push({ kind: 'rcm', sheets: [...rcm, ...found.filter(f => f.kind === 'reports').map(f => f.name)] })
  const reportsOnly = !parts.length && found.some(f => f.kind === 'reports')
  return { parts, later: parts.length ? null : reportsOnly ? LATER[6][1] : found.find(f => f.later)?.later ?? null }
}

const TYPE = (v: string): TermType => /fsli|line item/i.test(v) ? 'fsli' : /segment|division/i.test(v) ? 'segment' : /region/i.test(v) ? 'region' : 'process'
/** The agreed terms: a type (business process if not said), the term, and the other names it goes by. */
export function parseTerms (sheets: Sheet[]): Parsed<Term> {
  for (const s of sheets) for (let i = 0; i < Math.min(s.rows.length, 25); i++) {
    const h = s.rows[i].map(norm); const t = h.findIndex(x => TERM.test(x)); if (t < 0) continue
    const a = h.findIndex(x => ALIAS.test(x)), k = h.findIndex(x => /^(type|category|kind|applies to)$/.test(x))
    const m = new Map<string, Term>()
    s.rows.slice(i + 1).forEach(r => { const term = (r[t] ?? '').trim(); if (!term) return
      const type = k >= 0 ? TYPE(r[k] ?? '') : 'process'; const id = type + '|' + term.toLowerCase(); const x = m.get(id) ?? { type, term, aliases: [] }
      if (a >= 0) (r[a] ?? '').split(/[;\n]/).map(v => v.trim()).filter(Boolean).forEach(v => { if (!x.aliases.includes(v)) x.aliases.push(v) })
      m.set(id, x) })
    return { rows: [...m.values()], errors: [], warnings: [], sheet: s.name }
  }
  return { rows: [], errors: [{ row: null, message: 'No tab has a column called Agreed term.' }], warnings: [], sheet: null }
}

export type AnyRow = StructureRow | MatrixRow | DirectoryRow | RcmRow | Term
/** Read one part of a file, with its fixes made. */
export function readPart (part: Part, sheets: Sheet[], fixes: Fix[]): Parsed<any> {
  const mine = applyFixes(sheets.filter(s => part.sheets.includes(s.name)), fixes)
  return part.kind === 'terms' ? parseTerms(mine) : PARSERS[part.kind](mine)
}
