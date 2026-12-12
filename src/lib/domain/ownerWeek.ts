// A control owner's week: each person's controls on the day they fall due, and how much is on track.
import { occurrences, type CalControl, type CalRun } from './ownerCalendar'

export type WeekState = 'done' | 'due' | 'review' | 'overdue'
export type WeekItem = { id: string, control: string, ref: string, name: string, person: string, due: string, state: WeekState, run: string | null }
export const WEEK_LABEL: Record<WeekState, string> = { done: 'Done', due: 'Due', review: 'With the reviewer', overdue: 'Overdue' }

const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5))
/** The Monday of the week a day is in; a weekend looks to the week ahead. */
export function monday (d: string) { const w = new Date(d + 'T00:00:00Z').getUTCDay(); return addDays(d, w === 0 ? 1 : w === 6 ? 2 : 1 - w) }

/** Every control falling due from five weeks back to eight weeks on, and anything overdue however old. */
export function weekItems (controls: CalControl[], runs: CalRun[], today: string, fyEnd: number): WeekItem[] {
  const from = addDays(today, -35), to = addDays(today, 56)
  const years = [...new Set([+today.slice(0, 4) - 1, +today.slice(0, 4), +to.slice(0, 4)])]
  const C = new Map(controls.map(c => [c.id, c])); const R = new Map(runs.map(r => [r.id, r]))
  const seen = new Set<string>(); const out: WeekItem[] = []
  for (const y of years) for (const o of occurrences(controls, runs, y, fyEnd, today)) {
    const id = `${o.control}|${o.due}|${o.period}`; const c = C.get(o.control)
    if (!c || seen.has(id)) continue; seen.add(id)
    // A day gone by with no run opened has nothing to act on.
    const r = o.run ? R.get(o.run) : undefined
    const state: WeekState | null = r?.status === 'prepared' ? 'review' : o.status === 'overdue' ? 'overdue' : o.status === 'done' || o.status === 'late' ? 'done' : o.status === 'upcoming' ? 'due' : o.due >= today ? 'due' : null
    if (!state || (state !== 'overdue' && (o.due < from || o.due > to))) continue
    out.push({ id, control: c.id, ref: c.ref, name: c.name, person: c.owner, due: o.due, state, run: o.run })
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.ref.localeCompare(b.ref))
}

/** How many of the controls have nothing overdue. */
export function onTrack (controls: { id: string }[], items: WeekItem[]) {
  const late = new Set(items.filter(i => i.state === 'overdue').map(i => i.control))
  const ok = controls.filter(c => !late.has(c.id)).length
  return { ok, total: controls.length, pct: controls.length ? Math.round(ok / controls.length * 100) : null }
}

/** The Monday of the week a date falls in, weekends included. */
export const weekOf = (d: string) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7))
