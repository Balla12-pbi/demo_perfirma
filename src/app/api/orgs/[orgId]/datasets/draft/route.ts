// POST { apply?: boolean }  draft the input data inventory from the records the controls rely on: one
//      draft dataset for each report, interface, automated control and AI use a control relies on that
//      has none yet, linked to those controls as suggestions. Without apply, only says what it would add.
//      Nothing already recorded is changed; the datasets go through the usual review and sign-off.
import { z } from 'zod'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { requireWrite, resourceContext } from '@/lib/api/resources'
import { draftDatasets, sourcesFrom } from '@/lib/domain/inputData'

const Body = z.object({ apply: z.boolean().optional() })

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const { c, r } = await resourceContext((await params).orgId, 'datasets')
  requireWrite(c, r)
  const b = Body.parse(await jsonBody(req).catch(() => ({})))
  const [dependencies, reports, interfaces, automatedControls, aiUses, existing, systems] = await Promise.all([
    allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id'),
    allRows<any>(c, 'reports', 'id, ref, name, status, system_id, business_owner_person_id, owner_person_id'),
    allRows<any>(c, 'interfaces', 'id, ref, name, status, control_id, source_system_id, target_system_id, business_owner_person_id'),
    allRows<any>(c, 'automated_controls', 'id, ref, status, control_id, system_id, business_owner_person_id'),
    allRows<any>(c, 'ai_uses', 'id, ref, name, status, system_id, business_owner_person_id, owner_person_id'),
    allRows<any>(c, 'input_datasets', 'ref, source_id'),
    allRows<any>(c, 'it_systems', 'id, ref, name')])
  const drafts = draftDatasets(sourcesFrom({ dependencies, reports, interfaces, automatedControls, aiUses }), existing)
  const sys = new Map(systems.map(s => [s.id, `${s.ref} ${s.name}`]))
  const list = drafts.map(x => ({ ref: x.ref, name: x.name, kind: x.kind, controls: x.controls.length, system: x.system ? sys.get(x.system) ?? null : null }))
  if (!b.apply || !drafts.length) return ok({ drafts: list, added: 0 })
  const rows = must(await c.supabase.from('input_datasets').insert(drafts.map(x => ({ org_id: c.org.id, ref: x.ref, name: x.name, kind: x.kind, source_id: x.source_id, owner_person_id: x.owner_person_id })))
    .select('id, ref')) as { id: string, ref: string }[]
  const id = new Map(rows.map(x => [x.ref, x.id]))
  const links = drafts.flatMap(x => x.controls.map(control_id => ({ org_id: c.org.id, control_id, kind: 'dataset', target_id: id.get(x.ref)!, source: 'hand', owner_status: 'suggested' })))
  if (links.length) must(await c.supabase.from('control_dependencies').upsert(links, { onConflict: 'control_id,kind,target_id', ignoreDuplicates: true }))
  return ok({ drafts: list, added: rows.length }, 201)
})
