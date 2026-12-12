// Scoping from a file (Excel, or a table copied out of a PowerPoint): which
// FSLIs and accounts are in scope where. A row names an entity, or a whole
// segment, region or country, and an FSLI or an account. NO FINANCIAL DATA.
import type { Parsed } from './parse'

export type ScopingRow = { entity: string | null, segment: string | null, region: string | null, country: string | null, fsli: string | null, account: string | null }

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()
const norm = (v: unknown) => clean(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const no = (v: string) => /^(n|no|false|0|out|out of scope|-)$/i.test(v.trim())

export function parseScoping (sheets: { name: string, rows: string[][] }[]): Parsed<ScopingRow> {
  const spec: Record<string, RegExp> = { entity: /^(legal )?entity( code| id| name)?$/, segment: /^(segment|business segment|division)$/, region: /^region$/,
    country: /^country$/, fsli: /^(fsli|financial statement line( item)?|line item)$/, account: /^(gl )?(account|acct)( number| no| code)?$/, in_scope: /^(in scope|scope|scoped)$/ }
  for (const s of sheets) {
    for (let i = 0; i < Math.min(s.rows.length, 25); i++) {
      const cells = s.rows[i].map(norm); const col: Record<string, number> = {}
      for (const [k, re] of Object.entries(spec)) { const j = cells.findIndex(c => re.test(c)); if (j >= 0) col[k] = j }
      const where = ['entity', 'segment', 'region', 'country'].some(k => col[k] !== undefined)
      const what = col.fsli !== undefined || col.account !== undefined
      if (!where || !what) continue
      const get = (r: string[], k: string) => (col[k] === undefined ? '' : clean(r[col[k]]))
      const rows: ScopingRow[] = []; const errors: Parsed<ScopingRow>['errors'] = []
      s.rows.slice(i + 1).forEach((r, n) => {
        if (!r.some(Boolean) || (col.in_scope !== undefined && no(get(r, 'in_scope')))) return
        const row = { entity: get(r, 'entity') || null, segment: get(r, 'segment') || null, region: get(r, 'region') || null, country: get(r, 'country') || null,
          fsli: get(r, 'fsli') || null, account: get(r, 'account') || null }
        if (!row.fsli && !row.account) { errors.push({ row: i + 2 + n, message: 'Name an FSLI or an account.' }); return }
        if (!row.entity && !row.segment && !row.region && !row.country) { errors.push({ row: i + 2 + n, message: 'Name an entity, segment, region or country.' }); return }
        rows.push(row)
      })
      return { rows, errors, warnings: [], sheet: s.name }
    }
  }
  return { rows: [], errors: [{ row: null, message: 'No sheet has the columns scoping needs: an entity (or segment, region, country) and an FSLI or account.' }], warnings: [], sheet: null }
}

type E = { id: string, code: string, name: string, segment: string | null, region: string | null, country: string | null }
/** The rows, resolved against master data into scope cells and accounts; names that match nothing are errors. */
export function resolveScoping (rows: ScopingRow[], entities: E[], fslis: { id: string, name: string }[], accounts: { id: string, number: string, fsli_id: string | null }[]) {
  const lc = (s: string | null) => (s ?? '').trim().toLowerCase()
  const cells = new Map<string, { entity_id: string, fsli_id: string }>(); const accts = new Set<string>(); const errors: string[] = []
  for (const r of rows) {
    const ents = r.entity ? entities.filter(e => lc(e.code) === lc(r.entity) || lc(e.name) === lc(r.entity))
      : entities.filter(e => (!r.segment || lc(e.segment) === lc(r.segment)) && (!r.region || lc(e.region) === lc(r.region)) && (!r.country || lc(e.country) === lc(r.country)))
    if (!ents.length) { errors.push(`No entity matches ${r.entity ?? [r.segment, r.region, r.country].filter(Boolean).join(' / ')}.`); continue }
    let fsliId: string | null = null
    if (r.account) {
      const a = accounts.find(x => lc(x.number) === lc(r.account)); if (!a) { errors.push(`Account ${r.account} is not in the chart of accounts.`); continue }
      accts.add(a.id); fsliId = a.fsli_id
    }
    if (r.fsli) { const f = fslis.find(x => lc(x.name) === lc(r.fsli)); if (!f) { errors.push(`FSLI ${r.fsli} is not in the FSLI matrix.`); continue } fsliId = f.id }
    if (fsliId) ents.forEach(e => cells.set(e.id + '|' + fsliId, { entity_id: e.id, fsli_id: fsliId! }))
  }
  return { cells: [...cells.values()], accounts: [...accts], errors: [...new Set(errors)] }
}
