// Control Execution: which controls are confirmed each period, when each is due, how each
// period went, and what the reviewer checks. Pure, so it can be tested without a page.
import { nthWorkingDay } from './ownerCalendar'

export type ExecControl = { id: string, control_ref: string, name: string, description?: string | null, nature?: string | null, frequency: string | null,
  due_by?: string | null, confirm_each_period?: boolean | null, due_working_day?: number | null }
export type ExecRun = { id: string, control_id: string, period: string, due_on: string | null, status: string, prepared_at: string | null, reviewed_at: string | null }
type Step = { title: string, role: 'preparer' | 'reviewer', minutes: number, todo?: string[], evidence_needed?: string }

/**
 * Whether a control is confirmed each period: as chosen, else every control but an automated one, or one
 * that runs continuously or only when something happens (it has no period to confirm).
 */
export const confirmedEachPeriod = (c: ExecControl) => c.confirm_each_period ?? (c.nature !== 'automated' && !['continuous', 'event_driven'].includes(c.frequency ?? ''))

// Controls performed by many people, item by item, are confirmed elsewhere (journals, purchase orders).
const MANY = /\bjournal(s| entr)|\bpurchase orders?\b|\bPOs?\b|\b(each|every) (invoice|order|payment|requisition|expense claim)|\bexpense claims?\b/i
/** Why Perfirma suggests leaving a control out of Control Execution, if it does. */
export function suggestLeaveOut (c: ExecControl): string | null {
  if (c.nature === 'automated') return 'Automated: the system performs it; its page is in IT Dependencies.'
  if (MANY.test(`${c.name} ${c.description ?? ''}`)) return 'Performed by many people, item by item (such as journal entries or purchase orders).'
  return null
}

// Weekly and daily controls are confirmed once a month, for the month's occurrences.
const DEFAULT_DAY: Record<string, number> = { daily: 5, weekly: 5, monthly: 5, quarterly: 10, semi_annual: 15, annual: 15 }
/** The working day after the period's end the control is due: as set, else from the RCM's "Due by", else by frequency. */
export function workingDay (c: ExecControl): number | null {
  if (c.due_working_day) return c.due_working_day
  const m = (c.due_by ?? '').match(/working day\s*(\d{1,2})|\bWD\s*(\d{1,2})\b/i)
  if (m) return Math.min(23, Math.max(1, Number(m[1] ?? m[2])))
  return DEFAULT_DAY[c.frequency ?? ''] ?? null
}

/**
 * The control's due date for a period named by its last month ("2026-11"), or null when the control
 * does not fall due that period (a quarterly control in a month that does not end a quarter of the fiscal year).
 * fyEnd is the fiscal year's last month, 1 to 12.
 */
export function dueIn (c: ExecControl, period: string, fyEnd: number): string | null {
  const m = period.trim().match(/^(\d{4})-(\d{2})$/); if (!m) return null
  const y = Number(m[1]), e = Number(m[2]) - 1
  const fromYE = (e - (fyEnd - 1) + 12) % 12
  const f = c.frequency
  const falls = f === 'monthly' || f === 'weekly' || f === 'daily' || (f === 'quarterly' && fromYE % 3 === 0) || (f === 'semi_annual' && fromYE % 6 === 0) || (f === 'annual' && fromYE === 0)
  if (!falls) return null
  const day = workingDay(c); if (!day) return null
  return nthWorkingDay(e === 11 ? y + 1 : y, (e + 1) % 12, day)
}

export type RunState = 'on_time' | 'late' | 'overdue' | 'due_soon' | 'not_due' | 'in_review'
/** How a period went, or stands, as of today (ISO date). */
export function runState (r: Pick<ExecRun, 'status' | 'due_on' | 'prepared_at'>, today: string): RunState {
  const due = r.due_on
  if (r.status !== 'open') {
    if (!due || !r.prepared_at) return r.status === 'prepared' ? 'in_review' : 'on_time'
    return r.prepared_at.slice(0, 10) > due ? 'late' : r.status === 'prepared' ? 'in_review' : 'on_time'
  }
  if (!due) return 'not_due'
  if (due < today) return 'overdue'
  const soon = new Date(Date.parse(today + 'T00:00:00Z') + 14 * 864e5).toISOString().slice(0, 10)
  return due <= soon ? 'due_soon' : 'not_due'
}
export const STATE_LABEL: Record<RunState, string> = { on_time: 'On time', late: 'Late', overdue: 'Overdue', due_soon: 'Due soon', not_due: 'Not yet due', in_review: 'With the reviewer' }

/** The figures across the top: on time, late, overdue, due in the next two weeks. */
export function counts (runs: ExecRun[], today: string) {
  const s = runs.map(r => runState(r, today))
  return { on_time: s.filter(x => x === 'on_time').length, late: s.filter(x => x === 'late').length, overdue: s.filter(x => x === 'overdue').length, due_soon: s.filter(x => x === 'due_soon').length,
    in_review: s.filter(x => x === 'in_review').length }
}

/** Days late (positive) or early, between a due date and when it was confirmed. */
export const daysLate = (due: string | null, at: string | null) => due && at ? Math.round((Date.parse(at.slice(0, 10)) - Date.parse(due)) / 864e5) : null

/** What the reviewer checks, from the workflow: each reviewer step's checks, else one check per preparer step. */
export function reviewerItems (steps: Step[]): string[] {
  const own = steps.filter(s => s.role === 'reviewer').flatMap(s => s.todo?.length ? s.todo : [s.title])
  const items = own.length ? own : steps.filter(s => s.role !== 'reviewer').map(s => `${s.title} was done${s.evidence_needed ? `, with ${s.evidence_needed.charAt(0).toLowerCase()}${s.evidence_needed.slice(1)}` : ''}`)
  return [...new Set([...items, 'The link to the evidence opens, and the evidence is for this period'].map(x => x.trim()).filter(Boolean))].slice(0, 40)
}

/** The workflow's estimate, in total and task by task. */
export function estimate (steps: Step[]) {
  return { total: steps.reduce((n, s) => n + (Number(s.minutes) || 0), 0), tasks: steps.map((s, i) => ({ i, title: s.title, role: s.role, minutes: Number(s.minutes) || 0 })) }
}

/** The people in a manager's team: everyone who reports to them, directly or not. */
export function teamOf (me: string | null, people: { id: string, employee_id: string, manager_employee_id: string | null }[]): Set<string> {
  const out = new Set<string>(); if (!me) return out
  const byManager = new Map<string, typeof people>()
  for (const p of people) if (p.manager_employee_id) byManager.set(p.manager_employee_id, [...(byManager.get(p.manager_employee_id) ?? []), p])
  const start = people.find(p => p.id === me); if (!start) return out
  const todo = [start.employee_id]
  while (todo.length) { const e = todo.pop()!; for (const p of byManager.get(e) ?? []) if (!out.has(p.id) && p.id !== me) { out.add(p.id); todo.push(p.employee_id) } }
  return out
}
