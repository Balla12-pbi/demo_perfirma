// Communication between the 1st and 2nd line: the conversations the 1st line opens (questions on a
// record, consultations, changes reported) with how long the open ones have waited, and the messages
// the 2nd line sends, month by month. Pure, so it can be tested without a page.

export type ThreadKind = 'question' | 'consultation' | 'change'
export const THREAD_LABEL: Record<ThreadKind, string> = { question: 'Questions on a record', consultation: 'Consultations', change: 'Changes reported' }
type Thread = { id: string, ref?: string | null, subject?: string | null, kind?: string | null, status: string, urgent?: boolean | null, created_at: string, closed_at?: string | null }
type Message = { id: string, created_at: string }
const days = (a: string, b: string) => Math.max(0, Math.floor((Date.parse(b) - Date.parse(a)) / 864e5))

export function commsSummary (threads: Thread[], messages: Message[], today: string) {
  const now = today + 'T23:59:59Z'
  const kinds = (Object.keys(THREAD_LABEL) as ThreadKind[]).map(k => {
    const ts = threads.filter(t => (t.kind ?? 'question') === k)
    const open = ts.filter(t => t.status === 'open'); const closed = ts.filter(t => t.status === 'closed' && t.closed_at)
    const took = closed.map(t => days(t.created_at, t.closed_at!)).sort((a, b) => a - b)
    return { kind: k, total: ts.length, open: open.length, urgent: open.filter(t => t.urgent).length,
      oldest: open.length ? Math.max(...open.map(t => days(t.created_at, now))) : 0, median: took.length ? took[Math.floor((took.length - 1) / 2)] : null }
  })
  // The open conversations that have waited longest, urgent first.
  const waiting = threads.filter(t => t.status === 'open').map(t => ({ id: t.id, ref: t.ref ?? '', subject: t.subject ?? '', kind: (t.kind ?? 'question') as ThreadKind, urgent: !!t.urgent, days: days(t.created_at, now) }))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.days - a.days).slice(0, 6)
  // The last six months: conversations opened and messages sent.
  const months: { key: string, label: string, opened: number, sent: number }[] = []
  const d = new Date(today + 'T00:00:00Z')
  for (let i = 5; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); const key = m.toISOString().slice(0, 7)
    months.push({ key, label: m.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), opened: threads.filter(t => t.created_at.slice(0, 7) === key).length, sent: messages.filter(x => x.created_at.slice(0, 7) === key).length })
  }
  return { kinds, waiting, months, open: threads.filter(t => t.status === 'open').length, sent90: messages.filter(x => days(x.created_at, now) <= 90).length }
}
