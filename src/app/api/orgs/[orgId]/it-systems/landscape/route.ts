// POST { mode: 'rules' }      suggest the interfaces from which systems the controls rely on together (no AI; nothing saved)
// POST { mode: 'ai' }         propose them with AI, from what the records say (nothing saved)
// POST { create: [ ... ] }    create the proposed interfaces a person kept, each linked to its systems
//                             (or to a party outside the inventory) and to the controls that rely on it
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { FREQUENCIES } from '@/lib/domain/lists'
import { AiUnavailable } from '@/lib/server/aiDraft'
import { NATURES, proposeLandscape } from '@/lib/server/aiLandscape'
import { suggestConnections } from '@/lib/domain/landscapeRules'

export const maxDuration = 300
const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

const Keep = z.object({ create: z.array(z.object({
  source_system_id: z.string().uuid().nullable(), target_system_id: z.string().uuid().nullable(),
  external_source: z.string().trim().max(120).nullable(), external_target: z.string().trim().max(120).nullable(),
  name: z.string().trim().min(1).max(200), frequency: z.enum(FREQUENCIES), nature: z.enum(NATURES),
  control_ids: z.array(z.string().uuid()).max(20), why: z.string().trim().max(500)
})).min(1).max(40) })

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(canEdit(c), 'Readers cannot change the landscape.')
  const body = await jsonBody(req) as any
  const [systems, controls, reports, bots, ai, existing] = await Promise.all([
    allRows<any>(c, 'it_systems', 'id, ref, name, description, category, system_type, vendor', q => q.neq('status', 'archived')),
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, description, frequency, system_id', q => q.eq('status', 'active')),
    allRows<any>(c, 'reports', 'id, ref, name, system_id', q => q.neq('status', 'archived')), allRows<any>(c, 'bots', 'id, ref, name, system_id', q => q.neq('status', 'archived')),
    allRows<any>(c, 'ai_uses', 'id, ref, name, system_id', q => q.neq('status', 'archived')),
    allRows<any>(c, 'interfaces', 'ref, name, source_system_id, target_system_id, external_source, external_target', q => q.neq('status', 'archived'))])

  // ── creating what was kept ──
  if (body?.create) {
    const keep = Keep.parse(body).create
    const sys = new Set(systems.map(s => s.id)); const ctl = new Set(controls.map(x => x.id))
    let n = Math.max(0, ...existing.map(i => Number(/^INT-(\d+)$/i.exec(i.ref)?.[1] ?? 0)))
    const made: string[] = []
    for (const k of keep) {
      if ((k.source_system_id && !sys.has(k.source_system_id)) || (k.target_system_id && !sys.has(k.target_system_id))) throw new HttpError(400, 'An interface names a system that is not in the inventory.')
      if (!(k.source_system_id || k.external_source) || !(k.target_system_id || k.external_target)) throw new HttpError(400, 'Each interface needs where data comes from and where it goes.')
      const ids = k.control_ids.filter(id => ctl.has(id))
      const ref = `INT-${String(++n).padStart(3, '0')}`
      const row = must(await c.supabase.from('interfaces').insert({ org_id: c.org.id, ref, name: k.name, source_system_id: k.source_system_id, target_system_id: k.target_system_id,
        external_source: k.source_system_id ? null : k.external_source, external_target: k.target_system_id ? null : k.external_target,
        frequency: k.frequency, nature: k.nature, control_id: ids[0] ?? null }).select('id').single()) as { id: string }
      if (ids.length) must(await c.supabase.from('control_dependencies').insert(ids.map(control_id => ({ org_id: c.org.id, control_id, kind: 'interface', target_id: row.id, how_used: k.why || null }))))
      made.push(ref)
    }
    return ok({ created: made }, 201)
  }

  // ── suggesting without AI: from which systems each control relies on ──
  if (body?.mode !== 'ai') {
    const deps = await allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id')
    const on = new Map<string, string | null>([...reports, ...bots, ...ai].map(x => [x.id, x.system_id ?? null]))
    const ruled = controls.map(x => ({ id: x.id, ref: x.control_ref, frequency: x.frequency,
      systems: [x.system_id, ...deps.filter(d => d.control_id === x.id).map(d => d.kind === 'system' ? d.target_id : on.get(d.target_id) ?? null)].filter(Boolean) as string[] }))
    const { suggestions, core } = suggestConnections(systems, ruled, { ai: new Set(ai.map(a => a.system_id).filter(Boolean)), bots: new Set(bots.map(b => b.system_id).filter(Boolean)) }, existing)
    const coreName = systems.find(x => x.id === core)?.name
    return ok({ interfaces: suggestions, model: null, notes: suggestions.length ? [
      `Suggested from which systems each control relies on together${coreName ? `, with ${coreName} as the core finance system` : ''}.`,
      'Check each direction, say what moves, and mark the ones a person keys or uploads as manual.',
      'Parties outside the inventory (such as the bank) are not suggested: add them under IT Dependencies → Interfaces, or draft with AI.'] : ['No control relies on two systems together yet, so there is nothing to suggest. Link controls to their systems first, or draft with AI.'] })
  }

  // ── proposing with AI ──
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'AI is switched off for this company. An administrator can switch it on under Settings.')
  if (!systems.length) throw new HttpError(400, 'There are no IT systems yet to connect.')
  const S = new Map(systems.map(s => [s.id, s.ref]))
  const records = [
    'IT SYSTEMS (reference | name | category | type | what it is)', ...systems.map(s => `${s.ref} | ${s.name} | ${s.category ?? '-'} | ${s.system_type ?? '-'} | ${(s.description ?? '').slice(0, 200)}`),
    'CONTROLS (reference | name | what it does)', ...controls.slice(0, 300).map(x => `${x.control_ref} | ${x.name} | ${(x.description ?? '').replace(/\s+/g, ' ').slice(0, 600)}`),
    'REPORTS (reference | name | system)', ...reports.slice(0, 300).map(r => `${r.ref} | ${r.name} | ${S.get(r.system_id) ?? '-'}`),
    'BOTS', ...bots.map(b => `${b.ref} | ${b.name} | ${S.get(b.system_id) ?? '-'}`),
    'AI AGENTS', ...ai.map(a => `${a.ref} | ${a.name} | ${S.get(a.system_id) ?? '-'}`),
    'INTERFACES ALREADY RECORDED (do not repeat)', ...existing.map(i => `${i.ref} | ${i.name} | ${S.get(i.source_system_id) ?? i.external_source ?? '-'} → ${S.get(i.target_system_id) ?? i.external_target ?? '-'}`)
  ].join('\n')
  try {
    const p = await proposeLandscape(records)
    const side = (said: string) => {
      const ext = /^external\s*:\s*(.+)$/i.exec(said.trim()); if (ext) return { id: null, external: ext[1].trim().slice(0, 120) }
      const s = systems.find(x => norm(x.ref) === norm(said)) ?? systems.find(x => norm(x.name) === norm(said)) ?? systems.find(x => norm(said).includes(norm(x.name)) || norm(x.name).includes(norm(said)))
      return s ? { id: s.id as string, external: null } : null
    }
    const C = new Map(controls.map(x => [norm(x.control_ref), x.id as string]))
    const interfaces = p.interfaces.flatMap(i => {
      const a = side(i.from); const b = side(i.to)
      if (!a || !b || (a.id && a.id === b.id) || (!a.id && !b.id)) return []
      return [{ source_system_id: a.id, external_source: a.external, target_system_id: b.id, external_target: b.external, name: i.name.slice(0, 200),
        frequency: i.frequency, nature: i.nature, control_refs: i.controls.filter(r => C.has(norm(r))), control_ids: i.controls.map(r => C.get(norm(r))).filter(Boolean) as string[], why: i.why.slice(0, 500) }]
    })
    return ok({ interfaces, notes: p.notes.slice(0, 20), model: p.model })
  } catch (e) {
    if (e instanceof AiUnavailable) throw new HttpError(503, e.message)
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('landscape', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
})
