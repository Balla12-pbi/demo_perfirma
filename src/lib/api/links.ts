// How records connect across the core centres: what a control relies on, and
// which controls and dependencies hang off an IT record.
import type { Ctx } from './context'
import { must } from './http'
import { allRows } from './queries'
import { recordPath } from '@/lib/domain/navigation'
import type { Resource } from '@/lib/domain/resources'

const KINDS: Record<string, { table: string, resource: string, label: string }> = {
  system: { table: 'it_systems', resource: 'systems', label: 'IT system' },
  report: { table: 'reports', resource: 'reports', label: 'Report' },
  interface: { table: 'interfaces', resource: 'interfaces', label: 'Interface' },
  automated_control: { table: 'automated_controls', resource: 'automated-controls', label: 'Automated control' },
  bot: { table: 'bots', resource: 'bots', label: 'BOT' },
  ai_use: { table: 'ai_uses', resource: 'ai-uses', label: 'AI in controls' },
  service_org: { table: 'service_orgs', resource: 'service-orgs', label: 'Service organisation' }
}
export const IT_KINDS = Object.keys(KINDS)

const item = (x: any, href: string) => ({ id: x.id, ref: x.ref ?? x.control_ref, name: x.name ?? x.control_ref ?? x.ref, href })

/** For an IT record: the controls that rely on it and, for a system, the dependencies on it. */
export async function linkedRecords (c: Ctx, r: Resource, id: string) {
  if (!r.dependencyKind) return null
  const deps = await allRows<{ control_id: string }>(c, 'control_dependencies', 'control_id', q => q.eq('kind', r.dependencyKind).eq('target_id', id))
  const ids = new Set(deps.map(d => d.control_id))
  const extra = r.key === 'systems' ? await allRows<any>(c, 'rcm_controls', 'id', q => q.eq('system_id', id)) : r.key === 'automated-controls' ? [] : []
  extra.forEach((x: any) => ids.add(x.id))
  const controls = ids.size ? (must(await c.supabase.from('rcm_controls').select('id, control_ref, name').eq('org_id', c.org.id).in('id', [...ids])) ?? []) as any[] : []
  const out: Record<string, unknown> = { controls: controls.map(x => item(x, `/control/${x.id}`)) }
  if (r.key === 'systems') {
    const [reports, automated, bots, interfaces] = await Promise.all([
      allRows<any>(c, 'reports', 'id, ref, name', q => q.eq('system_id', id)), allRows<any>(c, 'automated_controls', 'id, ref', q => q.eq('system_id', id)),
      allRows<any>(c, 'bots', 'id, ref, name', q => q.eq('system_id', id)), allRows<any>(c, 'interfaces', 'id, ref, name', q => q.or(`source_system_id.eq.${id},target_system_id.eq.${id}`))])
    out.reports = reports.map(x => item(x, recordPath('reports', x.id))); out.automated = automated.map(x => item(x, recordPath('automated-controls', x.id)))
    out.bots = bots.map(x => item(x, recordPath('bots', x.id))); out.interfaces = interfaces.map(x => item(x, recordPath('interfaces', x.id)))
  }
  return out
}

/** A control's process, people, coverage and dependencies, by name, and the inventories to choose from. */
export async function controlDetails (c: Ctx, control: { id: string, process_id?: string | null, system_id?: string | null }) {
  const [people, scope, deps, entities, fslis, accounts, processes, ...lists] = await Promise.all([
    allRows<any>(c, 'control_people', 'role, person_id, person_ref, function', q => q.eq('control_id', control.id)),
    allRows<any>(c, 'control_scope', 'entity_id, fsli_id, account_id', q => q.eq('control_id', control.id)),
    allRows<any>(c, 'control_dependencies', 'kind, target_id, source, owner_status, how_used', q => q.eq('control_id', control.id)),
    allRows<any>(c, 'entities', 'id, code, name'), allRows<any>(c, 'fslis', 'id, name'), allRows<any>(c, 'accounts', 'id, number, name'), allRows<any>(c, 'processes', 'id, name'),
    ...IT_KINDS.map(k => allRows<any>(c, KINDS[k].table, k === 'automated_control' ? 'id, ref' : k === 'report' ? 'id, ref, name, key_report' : 'id, ref, name'))])
  const inventories = Object.fromEntries(IT_KINDS.map((k, i) => [k, (lists[i] as any[]).map(x => ({ id: x.id, ref: x.ref, name: x.name ?? x.ref, ...(x.key_report ? { key: true } : {}) }))])) as Record<string, { id: string, ref: string, name: string, key?: boolean }[]>
  const uniq = (a: (string | undefined)[]) => [...new Set(a.filter(Boolean))] as string[]
  const dependencies = deps.filter(d => KINDS[d.kind]).map(d => { const x = inventories[d.kind]?.find(y => y.id === d.target_id)
    return { kind: d.kind, target_id: d.target_id, source: d.source, owner_status: d.owner_status, how_used: d.how_used, ref: x?.ref ?? '?', name: x?.name ?? 'Not in the inventory', label: KINDS[d.kind].label, resource: KINDS[d.kind].resource, key: !!x?.key } })
  return {
    process: processes.find(p => p.id === control.process_id)?.name ?? null,
    preparers: people.filter(p => p.role === 'preparer').map(p => p.person_ref), reviewers: people.filter(p => p.role === 'reviewer').map(p => p.person_ref), people,
    scope: { entities: uniq(scope.map(s => entities.find(e => e.id === s.entity_id)?.name)), fslis: uniq(scope.map(s => fslis.find(f => f.id === s.fsli_id)?.name)),
      accounts: uniq(scope.map(s => { const a = accounts.find(x => x.id === s.account_id); return a ? `${a.number} ${a.name}` : undefined })) },
    dependencies, inventories
  }
}
