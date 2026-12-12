// The FSLIs as filed, read from the filing itself: the line items of its balance sheet and income
// statement, found by rule (no AI). Each comes back as a suggestion for the second line to tick; totals
// and subtotals are found too but left unticked. A spreadsheet that already lists them is read as it is.
import { similar } from '@/lib/domain/inventoryUpload'

export type Filing = '10-K' | '10-Q' | '20-F' | 'annual_report'
export type Statement = 'balance_sheet' | 'income' | null
export type Found = { name: string, statement: Statement, total: boolean, matrix: string | null }
export type Read = { filing: Filing, found: Found[], notFiled: string[], from: 'statements' | 'list' }

/** The kind of filing, from what it says on its cover. */
export function filingOf (text: string): Filing {
  const head = text.slice(0, 20000)
  if (/form\s*20-?f\b/i.test(head)) return '20-F'
  if (/form\s*10-?k\b/i.test(head)) return '10-K'
  if (/form\s*10-?q\b/i.test(head)) return '10-Q'
  return 'annual_report'
}

const BALANCE = /^(the\s+)?((consolidated|group|company|parent company|combined)\s+)*(balance\s+sheets?|statements?\s+of\s+financial\s+position)\b/i
const INCOME = /^(the\s+)?((consolidated|group|company|parent company|combined)\s+)*(income\s+statements?|statements?\s+of\s+(operations|income|earnings|profit\s+or\s+loss|profit\s+and\s+loss|comprehensive\s+(income|loss))|profit\s+and\s+loss\s+accounts?)\b/i
const STOP = /^(the\s+)?((consolidated|group|company)\s+)*(statements?\s+of\s+(cash\s+flows?|changes\s+in\s+(shareholders['’]?|stockholders['’]?|members['’]?\s+)?(equity|deficit))|cash\s+flow\s+statements?|notes\s+to\s+the)\b/i
// An amount: 1,234 · (1,234) · 1,234.5 · 12 · — · –. A trailing run of them ends a line item.
const AMOUNT = /^(\(?-?[$€£]?\d[\d,.]*\)?%?|[—–-]+|nil)$/i
const SKIP = /^(note|notes|\d{4}|£m|\$m|€m|£'?000|\$'?000|€'?000|in (millions|thousands)|restated|unaudited|page)\b|earnings per share|per share|^basic\b|^diluted\b|attributable to|weighted average|^as at\b|^for the (year|period)/i
const TOTAL = /^(total\b|net (assets|liabilities|current (assets|liabilities)|income|loss|profit|revenue|sales)\b|gross (profit|margin|loss)\b|operating (profit|income|loss)\b|(loss|profit|income)\s+(before|for the|from operations|from continuing)|net (profit|loss|earnings) for)/i

/** One line of text as a label and the amounts after it, or null if it is not a line item. */
export function lineItem (line: string): { label: string, amounts: number } | null {
  const tokens = line.replace(/ /g, ' ').trim().split(/\s+/)
  let k = tokens.length
  while (k > 0 && AMOUNT.test(tokens[k - 1])) k--
  const amounts = tokens.length - k
  if (!amounts || k === 0) return null
  // A notes column ("14") is an amount too; at least one real figure must be there.
  if (!tokens.slice(k).some(t => /\d[\d,.]*\d|\(\d|[—–]/.test(t) || /^\d{3,}$/.test(t))) return null
  const label = tokens.slice(0, k).join(' ').replace(/[\s.:…]+$/, '').replace(/\s+\d{1,2}(\s*,\s*\d{1,2})*$/, '').trim()
  if (label.length < 3 || label.length > 100 || !/[a-z]{3}/i.test(label) || SKIP.test(label)) return null
  return { label, amounts }
}

const heading = (line: string) => { const t = line.trim(); if (t.length > 110 || lineItem(t)) return null
  return BALANCE.test(t) ? 'balance_sheet' as const : INCOME.test(t) ? 'income' as const : STOP.test(t) ? 'stop' as const : null }
const key = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * The line items of the primary statements, in order. A statement heading appears more than once in a
 * filing (the contents, the auditor's report, the notes), so the run of lines with the most line items
 * under each heading is taken as that statement.
 */
export function statementLines (lines: string[]): { name: string, statement: Exclude<Statement, null>, total: boolean }[] {
  const runs: { statement: Exclude<Statement, null>, items: string[] }[] = []
  let cur: typeof runs[number] | null = null
  for (const line of lines) {
    const h = heading(line)
    if (h === 'stop') { cur = null; continue }
    if (h) { cur = { statement: h, items: [] }; runs.push(cur); continue }
    if (!cur) continue
    const it = lineItem(line); if (it) cur.items.push(it.label)
  }
  const out: { name: string, statement: Exclude<Statement, null>, total: boolean }[] = []; const seen = new Set<string>()
  for (const s of ['balance_sheet', 'income'] as const) {
    const best = runs.filter(r => r.statement === s).sort((a, b) => b.items.length - a.items.length)[0]
    for (const name of best?.items ?? []) { const k = key(name); if (seen.has(k)) continue; seen.add(k); out.push({ name, statement: s, total: TOTAL.test(name) }) }
  }
  return out
}

/** A spreadsheet that already lists the FSLIs: its FSLI column, and the filing if it says. */
export function listedFslis (rows: string[][]): { names: string[], filing: Filing | null } | null {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const h = rows[i].map(c => key(String(c ?? '')))
    const col = h.findIndex(x => /^(fslis?( as filed)?|line items?|financial statement line items?|captions?)$/.test(x)); if (col < 0) continue
    const fcol = h.findIndex(x => /^(filing|filed in|form)$/.test(x))
    const body = rows.slice(i + 1).filter(r => String(r[col] ?? '').trim())
    const f = fcol >= 0 ? String(body[0]?.[fcol] ?? '') : ''
    return { names: body.map(r => String(r[col]).trim()), filing: /20-?f/i.test(f) ? '20-F' : /10-?k/i.test(f) ? '10-K' : /10-?q/i.test(f) ? '10-Q' : /annual/i.test(f) ? 'annual_report' : null }
  }
  return null
}

/** The FSLI in the matrix each filed one is, if any, and the matrix's FSLIs nothing filed matched. */
export function againstMatrix (names: string[], matrix: string[]) {
  const used = new Set<string>()
  const match = names.map(n => {
    let best: string | null = null, score = 0
    for (const m of matrix) { const s = key(m) === key(n) ? 1 : similar(n, m); if (s > score) { score = s; best = m } }
    if (best && score >= 0.6) { used.add(best); return best }
    return null
  })
  return { match, notFiled: matrix.filter(m => !used.has(m)) }
}

/** Everything found in a filing's text (or a list), checked against the matrix. */
export function readFiling (src: { text: string } | { rows: string[][] }, matrix: string[], existing: string[] = []): Read {
  const have = new Set(existing.map(key))
  let filing: Filing; let items: { name: string, statement: Statement, total: boolean }[]; let from: Read['from']
  if ('rows' in src) {
    const l = listedFslis(src.rows)
    if (l) { filing = l.filing ?? 'annual_report'; items = l.names.map(name => ({ name, statement: null, total: false })); from = 'list' }
    else { const text = src.rows.map(r => r.join(' ')).join('\n'); filing = filingOf(text); items = statementLines(text.split('\n')); from = 'statements' }
  } else { filing = filingOf(src.text); items = statementLines(src.text.split(/\r?\n/)); from = 'statements' }
  items = items.filter(x => !have.has(key(x.name)))
  // What is filed already counts too, for what the matrix has that the filing does not.
  const { match, notFiled } = againstMatrix([...existing, ...items.filter(x => !x.total).map(x => x.name)], matrix)
  let j = existing.length
  return { filing, from, notFiled, found: items.map(x => ({ ...x, matrix: x.total ? null : match[j++] })) }
}
