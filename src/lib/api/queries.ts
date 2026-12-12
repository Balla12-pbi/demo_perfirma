// Reads the API routes share: every row of a company's table, how many there
// are, people's names, and the load history. All under the user's row-level security.
import type { Ctx } from './context'
import { must } from './http'

// The API returns at most this many rows per request (Supabase's "Max rows", 1,000 by
// default) whatever the query asks for, so larger tables are read a page at a time.
export const PAGE = 1000
export const MAX_ROWS = 50000
// Pages need a stable order. Most tables have an id; these are keyed by their columns.
const ORDER: Record<string, string[]> = {
  fsli_process: ['fsli_id', 'process_id'], scope_cells: ['fiscal_year', 'entity_id', 'fsli_id'],
  scope_accounts: ['fiscal_year', 'account_id'], flowchart_signoffs: ['flowchart_id', 'lane_id'],
  flowchart_controls: ['flowchart_id', 'control_id'], memberships: ['user_id']
}

/** Every row of a company's table (up to 50,000), optionally narrowed further. Read in pages of 1,000, so none are dropped. */
export async function allRows<T = any> (c: Ctx, table: string, cols: string, narrow?: (q: any) => any): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    let q: any = c.supabase.from(table).select(cols).eq('org_id', c.org.id)
    if (narrow) q = narrow(q)
    for (const k of ORDER[table] ?? ['id']) q = q.order(k, { ascending: true })
    const rows = (must(await q.range(from, from + PAGE - 1)) as T[] | null) ?? []
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

/** The rows whose column is one of these values. Asked for in groups, so a long list stays within the URL limit. */
export async function rowsWhereIn<T = any> (c: Ctx, table: string, cols: string, column: string, values: (string | null | undefined)[], chunk = 150): Promise<T[]> {
  const list = [...new Set(values.filter(Boolean))] as string[]
  if (!list.length) return []
  const groups: string[][] = []
  for (let i = 0; i < list.length; i += chunk) groups.push(list.slice(i, i + chunk))
  return (await Promise.all(groups.map(g => allRows<T>(c, table, cols, q => q.in(column, g))))).flat()
}

/** How many of a company's rows a table holds; with notNull, only those where that column is set. */
export async function countRows (c: Ctx, table: string, notNull?: string): Promise<number> {
  let q: any = c.supabase.from(table).select('*', { count: 'exact', head: true }).eq('org_id', c.org.id)
  if (notNull) q = q.not(notNull, 'is', null)
  const r = await q; must(r); return r.count ?? 0
}

/** Each user's name, or their email when they have no name, by user id. */
export async function displayNames (c: Ctx, userIds: (string | null | undefined)[]): Promise<Map<string, string | null>> {
  const ids = [...new Set(userIds.filter(Boolean))] as string[]
  if (!ids.length) return new Map()
  const rows = (must(await c.supabase.from('profiles').select('user_id, full_name, email').in('user_id', ids)) ?? []) as { user_id: string, full_name: string | null, email: string | null }[]
  return new Map(rows.map(n => [n.user_id, n.full_name ?? n.email]))
}

/** A company's loads, newest first. Each says whether it still holds its copy of what came before (undo: true), never the copy itself. */
export async function loadHistory (c: Ctx, cols: string, limit: number) {
  const rows = (must(await c.supabase.from('imports').select(`${cols}, has_undo:undo->>kind`).eq('org_id', c.org.id)
    .order('created_at', { ascending: false }).limit(limit)) ?? []) as any[]
  return rows.map(({ has_undo, ...r }) => ({ ...r, undo: has_undo ? true : null }))
}
