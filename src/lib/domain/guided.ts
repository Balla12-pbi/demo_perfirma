// A guided conversation, in the shape the control owner's confirmation uses: one question
// at a time, most pre-filled and saying where the answer came from, then everything on one
// page before it is sent. Pure, so each flow (an IT system, a control's workflow) can be
// tested without a page.

export type GOpt = { v: string, l: string, sub?: string, disabled?: string }
export type GSrc = { label: string, tone: 'rcm' | 'guess' | 'before' | 'it' | 'business' | 'doc' | 'owner' | 'lib' }
export type GQ = {
  id: string, part: number, type: 'single' | 'multi' | 'text' | 'custom',
  ask: string, short: string, sub?: string, why?: string,
  options?: GOpt[], prefill?: unknown, src?: GSrc, show?: (a: GAnswers) => boolean,
  draft?: string, placeholder?: string, long?: boolean, optional?: boolean,
  /** For a custom question: the words shown for an answer. */
  label?: (v: unknown) => string,
  /** An answer kept as offered counts as the source's, not the person's. */
  keptLabel?: string
}
export type GAns = { v: any, l: string, skipped?: boolean }
export type GAnswers = Record<string, GAns>
export type GStatus = 'confirmed' | 'changed' | 'draft' | 'added' | 'todo' | 'skipped'

export const visibleQs = (qs: GQ[], a: GAnswers) => qs.filter(q => !q.show || q.show(a))
/** The first question not yet answered, or null when the conversation is done. */
export const nextOpen = (qs: GQ[], a: GAnswers) => visibleQs(qs, a).find(q => !a[q.id])?.id ?? null

export function labelFor (q: GQ, v: unknown): string {
  if (q.type === 'text') return String(v ?? '')
  if (q.type === 'custom') return q.label ? q.label(v) : String(v ?? '')
  const opts = q.options ?? []
  if (Array.isArray(v)) return opts.filter(o => (v as string[]).includes(o.v)).map(o => o.l).join(', ')
  return opts.find(o => o.v === v)?.l ?? String(v ?? '')
}

/** Set an answer, and drop answers to questions it hides. */
export function setAns (qs: GQ[], a: GAnswers, id: string, ans: GAns): GAnswers {
  const next = { ...a, [id]: ans }
  for (const q of qs) if (next[q.id] && q.show && !q.show(next)) delete next[q.id]
  return next
}

const same = (x: unknown, y: unknown) => JSON.stringify(Array.isArray(x) ? [...x].sort() : x) === JSON.stringify(Array.isArray(y) ? [...y].sort() : y)
/** How an answer compares with what was offered: kept as it came, changed, or new. */
export function statusOf (q: GQ, a: GAnswers): GStatus {
  const x = a[q.id]
  if (!x) return 'todo'
  if (x.skipped) return 'skipped'
  const offered = q.type === 'text' ? (q.prefill ?? q.draft) : q.prefill
  if (offered === undefined || offered === null || offered === '') return 'added'
  if (!same(x.v, offered)) return 'changed'
  return q.src?.tone === 'guess' || q.src?.tone === 'lib' ? 'draft' : 'confirmed'
}
export const STATUS_LABEL: Record<GStatus, string> = { confirmed: 'Confirmed', changed: 'Changed', draft: 'Draft kept', added: 'Answered', todo: 'Not yet', skipped: 'Skipped' }

export function counts (qs: GQ[], a: GAnswers) {
  const out: Record<GStatus, number> = { confirmed: 0, changed: 0, draft: 0, added: 0, todo: 0, skipped: 0 }
  for (const q of visibleQs(qs, a)) out[statusOf(q, a)]++
  return out
}

/** Answers for every visible question, as offered: for "jump to the end" in tests and demos. */
export function acceptOffered (qs: GQ[]): GAnswers {
  let a: GAnswers = {}
  for (let i = 0; i < qs.length * 2; i++) {
    const q = visibleQs(qs, a).find(x => !a[x.id]); if (!q) break
    const v = q.type === 'text' ? (q.prefill ?? q.draft ?? 'Answered') : q.prefill ?? (q.type === 'multi' ? [q.options?.[0]?.v] : q.options?.[0]?.v)
    a = setAns(qs, a, q.id, { v, l: labelFor(q, v) })
  }
  return a
}

export const val = <T = string>(a: GAnswers, id: string): T | undefined => a[id]?.v as T | undefined
export const has = (a: GAnswers, id: string, v: string) => { const x = a[id]?.v; return Array.isArray(x) ? x.includes(v) : x === v }
