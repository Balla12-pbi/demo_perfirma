// Removing a load. Before each load, the data it will touch is copied; to
// remove the load, that copy is put back: what the load added is deleted,
// what it changed is restored, what it marked removed returns. Only the
// latest load of each kind can be removed, since later loads build on it.
import type { Ctx } from '@/lib/api/context'
import { HttpError, must } from '@/lib/api/http'

type Part = { table: string, conflict: string, key: (r: any) => string, only?: (r: any) => boolean, fy?: boolean }
const byId = (r: any) => r.id
// Each kind's tables, parents before children (restore in this order, delete in reverse).
export const PARTS: Record<string, Part[]> = {
  structure: [{ table: 'entities', conflict: 'id', key: byId }],
  directory: [{ table: 'people', conflict: 'id', key: byId }],
  fsli_matrix: [{ table: 'fslis', conflict: 'id', key: byId }, { table: 'processes', conflict: 'id', key: byId }, { table: 'accounts', conflict: 'id', key: byId },
    { table: 'fsli_process', conflict: 'fsli_id,process_id', key: r => r.fsli_id + '|' + r.process_id }],
  // Controls typed in by hand are not the extract's to remove.
  rcm: [{ table: 'it_systems', conflict: 'id', key: byId }, { table: 'reports', conflict: 'id', key: byId }, { table: 'bots', conflict: 'id', key: byId },
    { table: 'rcm_controls', conflict: 'id', key: byId, only: r => r.source === 'import' }, { table: 'interfaces', conflict: 'id', key: byId }, { table: 'automated_controls', conflict: 'id', key: byId },
    { table: 'control_scope', conflict: 'id', key: byId }, { table: 'control_people', conflict: 'id', key: byId }, { table: 'control_dependencies', conflict: 'id', key: byId, only: r => r.source === 'file' }],
  scoping: [{ table: 'scope_cells', conflict: 'org_id,fiscal_year,entity_id,fsli_id', key: r => r.entity_id + '|' + r.fsli_id, fy: true },
    { table: 'scope_accounts', conflict: 'org_id,fiscal_year,account_id', key: r => r.account_id, fy: true }]
}
const MAX_ROWS = 60000

async function read (c: Ctx, p: Part, fy?: number) {
  let q: any = c.supabase.from(p.table).select('*').eq('org_id', c.org.id).limit(MAX_ROWS)
  if (p.fy) q = q.eq('fiscal_year', fy)
  const rows = (must(await q) ?? []) as any[]
  return p.only ? rows.filter(p.only) : rows
}

/** The data a load of this kind will touch, as it stands now. */
export async function snapshot (c: Ctx, kind: string, fy?: number) {
  const parts = PARTS[kind]; if (!parts) return null
  const tables: Record<string, any[]> = {}
  for (const p of parts) tables[p.table] = await read(c, p, fy)
  const n = Object.values(tables).reduce((a, t) => a + t.length, 0)
  return n > MAX_ROWS ? null : { kind, fy: fy ?? null, tables }
}

type Load = { id: string, kind: string, created_at: string, undo: any, undone_at: string | null, summary: any }

/** Whether a load can be removed now, and if not, why. */
export function removable (load: Load, all: Load[]) {
  if (load.undone_at) return { ok: false, why: 'Already removed.' }
  if (load.summary?.cleared) return { ok: false, why: 'Clearing all controls cannot be undone. Load the RCM extract again.' }
  const sameKind = all.filter(x => x.kind === load.kind && !x.undone_at && (load.kind !== 'scoping' || x.summary?.fiscal_year === load.summary?.fiscal_year))
  if (sameKind.some(x => x.created_at > load.created_at)) return { ok: false, why: 'Remove the later load of this kind first.' }
  if (load.undo) return { ok: true, exact: true }
  // Made before loads kept a copy: only the first of its kind can go, taking everything of that kind with it.
  if (!sameKind.some(x => x.created_at < load.created_at)) return { ok: true, exact: false }
  return { ok: false, why: 'This load was made before loads kept a copy of the data before them, and earlier loads of this kind followed it, so it cannot be put back exactly.' }
}

const strip = (r: any) => { const { updated_at, created_at, ...rest } = r; return JSON.stringify(rest) }

/** What removing the load would do: per table, rows deleted and rows put back. */
export async function plan (c: Ctx, load: Load) {
  const parts = PARTS[load.kind]; if (!parts) throw new HttpError(400, 'This kind of load cannot be removed.')
  const fy = load.undo?.fy ?? load.summary?.fiscal_year ?? undefined
  const before: Record<string, any[]> = load.undo?.tables ?? Object.fromEntries(parts.map(p => [p.table, []]))
  const out = []
  for (const p of parts) out.push({ part: p, ...diffPart(p, before[p.table] ?? [], await read(c, p, fy)) })
  return { fy, steps: out }
}

/** For one table: the rows to delete (not there before) and to put back (gone, or changed since). */
export function diffPart (p: Part, before: any[], now: any[]) {
  const was = new Map(before.map(r => [p.key(r), r]))
  const nowMap = new Map(now.map(r => [p.key(r), r]))
  return {
    del: now.filter(r => !was.has(p.key(r))),
    put: [...was.values()].filter(r => { const cur = nowMap.get(p.key(r)); return !cur || strip(cur) !== strip(r) })
  }
}

export async function remove (c: Ctx, load: Load) {
  const { steps } = await plan(c, load)
  // Delete children first, then parents; restore parents first, then children.
  for (const s of [...steps].reverse()) {
    if (s.part.conflict === 'id') {
      const ids = s.del.map((r: any) => r.id)
      for (let i = 0; i < ids.length; i += 500) must(await c.supabase.from(s.part.table).delete().in('id', ids.slice(i, i + 500)))
    } else {
      for (const r of s.del) {
        let q: any = c.supabase.from(s.part.table).delete().eq('org_id', c.org.id)
        for (const col of s.part.conflict.split(',')) if (col !== 'org_id') q = q.eq(col, r[col])
        must(await q)
      }
    }
  }
  for (const s of steps) {
    for (let i = 0; i < s.put.length; i += 500) {
      const rows = s.put.slice(i, i + 500).map(({ updated_at, ...r }: any) => r)
      must(await c.supabase.from(s.part.table).upsert(rows, { onConflict: s.part.conflict }))
    }
  }
  return steps.map(s => ({ table: s.part.table, deleted: s.del.length, restored: s.put.length }))
}
