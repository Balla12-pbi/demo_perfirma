// GET     each lane (team) of a flowchart and whether it has signed off this version
// POST    { lane_id }   sign off a lane, for the version you see
// DELETE  ?lane_id=…    withdraw a sign-off (the person who gave it, or the second line)
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { displayNames } from '@/lib/api/queries'
import type { FlowGraph } from '@/lib/domain/types'

type P = { params: Promise<{ orgId: string, id: string }> }

async function load (p: P) {
  const { orgId, id } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'flowcharts')
  param(id, 'flowchart')
  const chart = must(await c.supabase.from('flowcharts').select('id, version, graph, status').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as { id: string, version: number, graph: FlowGraph, status: string } | null
  if (!chart) throw new HttpError(404, 'No such flowchart.')
  return { c, chart }
}

async function lanes (c: Awaited<ReturnType<typeof orgContext>>, chart: { id: string, version: number, graph: FlowGraph }) {
  const signed = (must(await c.supabase.from('flowchart_signoffs').select('lane_id, team, version, signed_by, signed_at').eq('flowchart_id', chart.id)) ?? []) as any[]
  const names = await displayNames(c, signed.map(s => s.signed_by))
  return (chart.graph?.lanes ?? []).map(l => {
    const s = signed.find(x => x.lane_id === l.id && x.version === chart.version)
    return { lane_id: l.id, team: l.team, signed: !!s, signed_by: s ? names.get(s.signed_by) ?? null : null, signed_at: s?.signed_at ?? null, mine: s?.signed_by === c.user.id }
  })
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, chart } = await load(p)
  return ok({ version: chart.version, lanes: await lanes(c, chart) })
})

export const POST = route(async (req: Request, p: P) => {
  const { c, chart } = await load(p)
  require_(canEdit(c), 'Readers see approved records only.')
  const { lane_id } = z.object({ lane_id: z.string().min(1).max(60) }).parse(await jsonBody(req))
  const lane = chart.graph?.lanes?.find(l => l.id === lane_id)
  if (!lane) throw new HttpError(404, 'No such lane on this flowchart.')
  // A sign-off is never edited: an earlier one (for an older version) is replaced.
  must(await c.supabase.from('flowchart_signoffs').delete().eq('flowchart_id', chart.id).eq('lane_id', lane_id).neq('version', chart.version))
  const done = must(await c.supabase.from('flowchart_signoffs').select('lane_id').eq('flowchart_id', chart.id).eq('lane_id', lane_id).maybeSingle())
  if (done) throw new HttpError(409, `${lane.team} has already signed off this version.`)
  must(await c.supabase.from('flowchart_signoffs').insert({ org_id: c.org.id, flowchart_id: chart.id, lane_id, team: lane.team, version: chart.version, signed_by: c.user.id }))
  return ok({ version: chart.version, lanes: await lanes(c, chart) })
})

export const DELETE = route(async (req: Request, p: P) => {
  const { c, chart } = await load(p)
  const laneId = new URL(req.url).searchParams.get('lane_id') ?? ''
  must(await c.supabase.from('flowchart_signoffs').delete().eq('flowchart_id', chart.id).eq('lane_id', laneId))
  return ok({ version: chart.version, lanes: await lanes(c, chart) })
})
