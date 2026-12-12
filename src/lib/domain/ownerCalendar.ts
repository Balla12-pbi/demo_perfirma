// When a manager's team's controls fall due across a calendar year, and how each went.
// A control is due a few working days after the end of the period it covers. Where
// compliance has opened a run for that period, the run's due date and status are used;
// otherwise the date is the expected one and nothing is claimed about how it went.

export const WORKLOAD_LIMIT = 10
export type Freq = 'monthly' | 'quarterly' | 'annual' | 'other'
export type DueStatus = 'done' | 'late' | 'overdue' | 'upcoming' | 'not_opened'
export const STATUS_LABEL: Record<DueStatus, string> = { done: 'Done', late: 'Done late', overdue: 'Overdue', upcoming: 'Upcoming', not_opened: 'No run opened' }

export type CalControl = { id: string, ref: string, name: string, frequency: string | null, key: boolean, owner: string }
export type CalRun = { id: string, control_id: string, period: string, due_on: string | null, status: string, prepared_at: string | null }
export type Occurrence = { control: string, owner: string, period: string, due: string, status: DueStatus, run: string | null, expected: boolean }

// Working day the period's controls are due, counted from the first of the month after the period ends.
const WORKING_DAY: Record<Exclude<Freq, 'other'>, number> = { monthly: 5, quarterly: 10, annual: 15 }

export function freqOf (f: string | null): Freq {
  if (f === 'monthly') return 'monthly'
  if (f === 'quarterly') return 'quarterly'
  if (f === 'annual' || f === 'semi_annual') return 'annual'
  return 'other'
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
/** The n-th Monday-to-Friday of a month (m is 0-based). */
export function nthWorkingDay (y: number, m: number, n: number) {
  let seen = 0
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, m, d)); if (dt.getUTCMonth() !== m) break
    const wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue
    if (++seen === n) return iso(y, m, d)
  }
  return iso(y, m, 28)
}

/** The periods a control covers whose due month falls in this year: each as [period-end year, period-end month]. */
function periodEnds (freq: Exclude<Freq, 'other'>, semi: boolean, year: number, fyEnd: number): [number, number][] {
  const out: [number, number][] = []
  // A period ending in month e (0-based) of year y is due in the month after.
  for (let k = -1; k < 12; k++) {
    const e = (k + 12) % 12, y = k < 0 ? year - 1 : year
    const dueYear = e === 11 ? y + 1 : y; if (dueYear !== year) continue
    const fromYE = (e - (fyEnd - 1) + 12) % 12 // months since the fiscal year end
    if (freq === 'monthly' || (freq === 'quarterly' && fromYE % 3 === 0) || (freq === 'annual' && (fromYE === 0 || (semi && fromYE === 6)))) out.push([y, e])
  }
  return out
}

/**
 * Every due date in a calendar year for these controls. Runs are matched on the period
 * (named by its last month, "2026-09"), or failing that on a run of the control due in the same month.
 * today is an ISO date.
 */
export function occurrences (controls: CalControl[], runs: CalRun[], year: number, fyEnd: number, today: string): Occurrence[] {
  const byPeriod = new Map<string, CalRun>(); const byMonth = new Map<string, CalRun>()
  // The due date compliance set for a period, used for controls in it that have no run yet.
  const periodDue = new Map<string, Map<string, number>>()
  for (const r of runs) {
    byPeriod.set(`${r.control_id}|${r.period.trim()}`, r)
    if (r.due_on) {
      byMonth.set(`${r.control_id}|${r.due_on.slice(0, 7)}`, r)
      const m = periodDue.get(r.period.trim()) ?? new Map(); m.set(r.due_on, (m.get(r.due_on) ?? 0) + 1); periodDue.set(r.period.trim(), m)
    }
  }
  const commonDue = (period: string) => { const m = periodDue.get(period); return m ? [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0] : null }
  const out: Occurrence[] = []
  for (const c of controls) {
    const f = freqOf(c.frequency); if (f === 'other') continue
    for (const [y, e] of periodEnds(f, c.frequency === 'semi_annual', year, fyEnd)) {
      const period = `${y}-${String(e + 1).padStart(2, '0')}`
      const dueMonth = (e + 1) % 12, dueYear = e === 11 ? y + 1 : y
      const fallback = nthWorkingDay(dueYear, dueMonth, WORKING_DAY[f])
      const shared = commonDue(period)
      const run = byPeriod.get(`${c.id}|${period}`) ?? byMonth.get(`${c.id}|${(shared ?? fallback).slice(0, 7)}`) ?? null
      const due = run?.due_on ?? (shared && shared.slice(0, 4) === String(year) ? shared : fallback)
      out.push({ control: c.id, owner: c.owner, period: run?.period ?? period, due, run: run?.id ?? null, expected: !run?.due_on, status: statusOf(run, due, today) })
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due))
}

export function statusOf (run: CalRun | null, due: string, today: string): DueStatus {
  if (run && run.status !== 'open') return (run.prepared_at ?? '').slice(0, 10) > due ? 'late' : 'done'
  if (due >= today) return 'upcoming'
  return run ? 'overdue' : 'not_opened'
}

/** How many fall due each month of the year (0-based months). */
export function perMonth (occ: Occurrence[]) {
  const n = Array(12).fill(0) as number[]
  for (const o of occ) n[+o.due.slice(5, 7) - 1]++
  return n
}

/** Darkness step for a count: 0, 1–2, 3–5, 6–9, 10+. */
export const heat = (n: number) => n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4
export const HEAT_LABELS = ['0', '1–2', '3–5', '6–9', '10+']

/** A calendar file of these deadlines, one all-day event each. */
export function icsFile (items: { uid: string, date: string, title: string, note: string }[], stamp: string) {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
  const day = (d: string) => d.replace(/-/g, '')
  const next = (d: string) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10) }
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Perfirma//Control deadlines//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const i of items) lines.push('BEGIN:VEVENT', `UID:${i.uid}@perfirma`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(i.date)}`, `DTEND;VALUE=DATE:${day(next(i.date))}`,
    `SUMMARY:${esc(i.title)}`, `DESCRIPTION:${esc(i.note)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT')
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
