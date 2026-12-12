// The audit log as people read it (Logs, and each record's history).
import { describe, expect, it } from 'vitest'
import { changes, LOG_TABLES, summary, tableLabel } from '@/lib/domain/logs'

describe('the log', () => {
  it('names each area in plain words', () => {
    expect(tableLabel('rcm_controls')).toBe('Control'); expect(tableLabel('reports')).toBe('Report')
    expect(tableLabel('control_dependencies')).toBe('Link between a control and what it relies on')
    expect(LOG_TABLES).toContain('ai_uses'); expect(new Set(LOG_TABLES).size).toBe(LOG_TABLES.length)
  })
  it('says what a change did, leaving out the timestamps', () => {
    expect(summary('INSERT', null, { ref: 'RPT-C12' })).toBe('Created RPT-C12')
    expect(summary('DELETE', { name: 'Old' }, null)).toBe('Deleted Old')
    expect(summary('UPDATE', { status: 'draft', name: 'A', updated_at: 1 }, { status: 'in_review', name: 'B', updated_at: 2 })).toBe('Status draft → in_review, and 1 other field')
    expect(summary('UPDATE', { updated_at: 1 }, { updated_at: 2 })).toBe('Saved, nothing changed')
    expect(changes({ how_used: null, version: 'v1' }, { how_used: 'Matches', version: 'v1' })).toEqual([{ field: 'how used', from: '–', to: 'Matches' }])
  })
})
