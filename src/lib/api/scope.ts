// Replace a year's scope, from the scope grid or a scoping file alike. A
// changed scope is a new draft: whatever was approved no longer describes it.
import type { Ctx } from './context'
import { must } from './http'

export async function replaceScope (c: Ctx, fy: number, cells: { entity_id: string, fsli_id: string }[], accounts: string[]) {
  const org_id = c.org.id
  must(await c.supabase.from('scope_cells').delete().eq('org_id', org_id).eq('fiscal_year', fy))
  must(await c.supabase.from('scope_accounts').delete().eq('org_id', org_id).eq('fiscal_year', fy))
  for (let i = 0; i < cells.length; i += 1000) {
    must(await c.supabase.from('scope_cells').insert(cells.slice(i, i + 1000).map(x => ({ org_id, fiscal_year: fy, ...x, created_by: c.user.id }))))
  }
  for (let i = 0; i < accounts.length; i += 1000) {
    must(await c.supabase.from('scope_accounts').insert(accounts.slice(i, i + 1000).map(account_id => ({ org_id, fiscal_year: fy, account_id, created_by: c.user.id }))))
  }
  const y = must(await c.supabase.from('scope_years').select('status').eq('org_id', org_id).eq('fiscal_year', fy).maybeSingle()) as { status: string } | null
  if (!y) must(await c.supabase.from('scope_years').insert({ org_id, fiscal_year: fy }))
  else if (y.status !== 'draft') must(await c.supabase.from('scope_years').update({ status: 'draft' }).eq('org_id', org_id).eq('fiscal_year', fy))
}
