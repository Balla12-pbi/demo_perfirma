// GET  what set-up checks new files against: the master data loaded already, and the agreed terms
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { ok, route } from '@/lib/api/http'
import { allRows, countRows } from '@/lib/api/queries'

export const GET = route(async (_req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Set-up is for the second line or an administrator.')
  const [entities, processes, fslis, accounts, people, controls, terms] = await Promise.all([
    allRows(c, 'entities', 'id, code, name'), allRows(c, 'processes', 'id, name, code'), allRows(c, 'fslis', 'id, name'), allRows(c, 'accounts', 'id, number'),
    allRows(c, 'people', 'id, employee_id, full_name, email, team'), countRows(c, 'rcm_controls'),
    // Before migration 0031 there is nowhere to keep the terms: set-up still works, from the file.
    c.supabase.from('taxonomy_terms').select('type, term, aliases').eq('org_id', c.org.id).limit(5000).then(r => r.error ? null : r.data ?? [])])
  return ok({ entities: entities.map(x => ({ code: x.code, name: x.name })), processes: processes.map(x => ({ name: x.name, code: x.code })), fslis: fslis.map(x => x.name), accounts: accounts.map(x => x.number),
    people: people.map(({ id, ...x }) => x), controls, terms: terms ?? [], terms_kept: terms !== null })
})
