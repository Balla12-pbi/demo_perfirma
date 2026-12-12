// Build your own dashboard: the assistant turns a request into widgets, from the centre's own catalogue only.
import { describe, expect, it } from 'vitest'
import { EXAMPLES, METRICS, SUGGESTED, interpret, metric, metricsFor, viewsOf, type DashCentre, type Widget } from '@/lib/domain/dashBuilder'

const ids = (ws: Widget[]) => ws.map(w => [w.metric, w.view])
const CENTRES: DashCentre[] = ['governance', 'documentation', 'execution', 'analytics']

describe('the catalogue', () => {
  it('has unique ids, and every suggestion and example is in its own centre', () => {
    expect(new Set(METRICS.map(x => x.id)).size).toBe(METRICS.length)
    for (const c of CENTRES) {
      expect(metricsFor(c).length).toBeGreaterThan(5)
      for (const id of SUGGESTED[c]) expect(metric(id)?.centre).toBe(c)
      for (const e of EXAMPLES[c]) expect(interpret(e, c, []).widgets).toHaveLength(1)
    }
  })
})

describe('interpret', () => {
  it('adds a figure, in the view asked for when it fits', () => {
    expect(ids(interpret('Show overdue by team as a bar chart', 'execution', []).widgets)).toEqual([['exe.overdue_by_team', 'bars']])
    expect(ids(interpret('overdue by team as a table', 'execution', []).widgets)).toEqual([['exe.overdue_by_team', 'table']])
    expect(ids(interpret('which controls are overdue?', 'execution', []).widgets)).toEqual([['exe.overdue_list', 'table']])
    // A number cannot be a bar chart: it stays a tile.
    expect(ids(interpret('on time this year as a bar chart', 'execution', []).widgets)).toEqual([['exe.on_time', 'tile']])
  })
  it('adds several at once, and says when one is already there', () => {
    const a = interpret('controls by process and IT systems', 'documentation', [])
    expect(ids(a.widgets)).toEqual([['doc.by_process', 'bars'], ['doc.systems', 'tile']])
    const b = interpret('IT systems', 'documentation', a.widgets)
    expect(b.widgets).toHaveLength(2); expect(b.reply).toMatch(/already/)
  })
  it('keeps a title with "and" in it whole', () => {
    expect(ids(interpret('manual and automated controls', 'analytics', []).widgets)).toEqual([['an.by_nature', 'bars']])
  })
  it('only offers what the centre has', () => {
    const r = interpret('users by role', 'documentation', [])
    expect(r.widgets).toEqual([]); expect(r.reply).toMatch(/could not find/)
    expect(ids(interpret('users by role', 'governance', []).widgets)).toEqual([['gov.users_by_role', 'bars']])
  })
  it('removes, changes the view, moves and clears', () => {
    let ws = interpret('suggest a dashboard', 'execution', []).widgets
    expect(ws.map(w => w.metric)).toEqual(SUGGESTED.execution)
    ws = interpret('remove the on time one', 'execution', ws).widgets
    expect(ws.map(w => w.metric)).not.toContain('exe.on_time')
    ws = interpret('make overdue by team a table', 'execution', ws).widgets
    expect(ws.find(w => w.metric === 'exe.overdue_by_team')!.view).toBe('table')
    ws = interpret('move overdue by team to the top', 'execution', ws).widgets
    expect(ws[0].metric).toBe('exe.overdue_by_team')
    expect(interpret('start again', 'execution', ws).widgets).toEqual([])
  })
  it('lists what it can do when asked for help', () => {
    expect(interpret('help', 'governance', []).reply).toMatch(/Integrity exceptions/)
  })
  it('a list is only ever a table', () => { expect(viewsOf('list')).toEqual(['table']) })
})
