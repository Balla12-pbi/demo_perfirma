// Which words on a screenshot to cover. The words and their positions come from
// text recognition run in the browser, so the image never leaves the person's
// machine for this; a person still reviews every box before anything is kept.
//
// Two modes. "Sensitive": cover what looks like personal, bank, financial or
// security data, and names the company already holds (people, entities). "Keep
// labels": cover every word except the labels a guide needs (menus, column
// headers), which is safer for screens full of numbers.

export type Word = { text: string, x0: number, y0: number, x1: number, y1: number }
export type Box = { x: number, y: number, w: number, h: number }
export type Reason = 'email' | 'bank' | 'card' | 'amount' | 'id' | 'name' | 'web' | 'other'

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/
const SORT_CODE = /^\d{2}-\d{2}-\d{2}$/
const CARDISH = /^\d{13,19}$/
const AMOUNT = /^[-(]?[£$€¥]?\(?\d{1,3}(?:[,. ]\d{3})+(?:[.,]\d{1,2})?\)?$|^[-(]?[£$€¥]\d+(?:[.,]\d{1,2})?\)?$|^-?\d+[.,]\d{2}$/
const LONG_ID = /^[A-Z]{0,4}[-#]?\d{5,}$/i
const WEB = /^(https?:\/\/|www\.)|^[\w-]+(\.[\w-]+)+\/|\\\\|^[a-z]:\\/i

const clean = (t: string) => t.replace(/^[^\w£$€¥(@\\-]+|[^\w)%]+$/g, '')

/** Why a single word should be covered, or null. */
export function sensitive (raw: string): Reason | null {
  const t = clean(raw)
  if (!t) return null
  if (EMAIL.test(t)) return 'email'
  const compact = t.replace(/\s/g, '')
  if (IBAN.test(compact) || SORT_CODE.test(t)) return 'bank'
  if (CARDISH.test(compact.replace(/-/g, ''))) return 'card'
  if (AMOUNT.test(t)) return 'amount'
  if (LONG_ID.test(t)) return 'id'
  if (WEB.test(t)) return 'web'
  return null
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** The boxes to suggest. `names` are people, entities and others the company holds, matched as whole words or runs of words. */
export function suggestBoxes (words: Word[], opts: { mode: 'sensitive' | 'keep_labels', names?: string[], keep?: string[], pad?: number }): (Box & { reason: Reason })[] {
  const pad = opts.pad ?? 3
  const hit = new Map<number, Reason>()
  if (opts.mode === 'keep_labels') {
    const keep = new Set((opts.keep ?? []).map(norm))
    words.forEach((w, i) => { const n = norm(w.text); if (n && !keep.has(n) && !/^[\p{P}\p{S}]+$/u.test(w.text.trim())) hit.set(i, sensitive(w.text) ?? 'other') })
  } else {
    words.forEach((w, i) => { const r = sensitive(w.text); if (r) hit.set(i, r) })
    // Names held by the company: each name's words in order, within one line.
    const names = (opts.names ?? []).map(n => norm(n).split(' ').filter(Boolean)).filter(n => n.length && n.join('').length >= 3)
    const tokens = words.map(w => norm(w.text))
    for (const name of names) for (let i = 0; i + name.length <= tokens.length; i++) {
      if (name.every((p, k) => tokens[i + k] === p) && sameLine(words.slice(i, i + name.length))) for (let k = 0; k < name.length; k++) hit.set(i + k, 'name')
    }
  }
  return [...hit.entries()].map(([i, reason]) => { const w = words[i]; return { x: Math.max(0, w.x0 - pad), y: Math.max(0, w.y0 - pad), w: w.x1 - w.x0 + 2 * pad, h: w.y1 - w.y0 + 2 * pad, reason } })
}

const sameLine = (ws: Word[]) => ws.every(w => Math.abs((w.y0 + w.y1) / 2 - (ws[0].y0 + ws[0].y1) / 2) <= Math.max(ws[0].y1 - ws[0].y0, 6))

/** Labels a finance guide keeps visible in "keep labels" mode, on top of the company's own. */
export const COMMON_LABELS = ['account', 'amount', 'balance', 'date', 'period', 'entity', 'currency', 'customer', 'supplier', 'vendor', 'invoice', 'number', 'description', 'status', 'total', 'debit', 'credit', 'posted', 'approved', 'name', 'type', 'report', 'run', 'file', 'edit', 'view', 'help', 'search', 'filter', 'export', 'from', 'to', 'open', 'closed', 'due', 'days', 'limit', 'order', 'hold', 'release', 'user', 'role', 'ok', 'cancel', 'save', 'submit', 'yes', 'no']

// A document's text, checked before it is uploaded: what looks personal or confidential.
// Amounts are not flagged here: a procedure's thresholds are meant to be in it.
export type Finding = { reason: Exclude<Reason, 'amount' | 'other'>, count: number, examples: string[] }
const FIND_LABEL: Record<Finding['reason'], [string, string]> = { email: ['email address', 'email addresses'], bank: ['bank account detail', 'bank account details'], card: ['card number', 'card numbers'], id: ['long ID number', 'long ID numbers'], name: ['person named', 'people named'], web: ['link', 'links'] }
export const findingLabel = (f: Finding) => `${f.count} ${FIND_LABEL[f.reason][f.count === 1 ? 0 : 1]}`
/** What in a document's text looks sensitive. `names` are the people the company holds. Each example is masked. */
export function scanText (text: string, names: string[] = []): Finding[] {
  const hits = new Map<Finding['reason'], Set<string>>()
  const add = (r: Finding['reason'], v: string) => { if (!hits.has(r)) hits.set(r, new Set()); hits.get(r)!.add(v) }
  for (const raw of text.split(/\s+/)) {
    const r = sensitive(raw)
    if (r && r !== 'amount' && r !== 'other' && r !== 'web') add(r, clean(raw))
  }
  const body = ' ' + norm(text) + ' '
  for (const n of names) { const k = norm(n); if (k.includes(' ') && body.includes(' ' + k + ' ')) add('name', n) }
  const mask = (v: string) => v.length <= 4 ? '••••' : v.slice(0, 2) + '•'.repeat(Math.min(v.length - 4, 8)) + v.slice(-2)
  return [...hits].map(([reason, set]) => ({ reason, count: set.size, examples: [...set].slice(0, 3).map(mask) }))
}
