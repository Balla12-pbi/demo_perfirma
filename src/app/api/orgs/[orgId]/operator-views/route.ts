// POST { kind: 'report' | 'ai_use', id, action: 'propose' | 'review' | 'validate', shown? }
//   propose which parts of a record control operators see; the business owner reviews;
//   the second line validates, and that version goes live. The database checks who may do each.
import { z } from 'zod'
import { orgContext } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string }> }
const Part = z.boolean().optional()

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const b = z.object({ kind: z.enum(['report', 'ai_use']), id: z.string().uuid(), action: z.enum(['propose', 'review', 'validate']),
    shown: z.object({ purpose: Part, fields: Part, never: Part, evidence: Part, tech: Part, flow: Part }).optional() }).parse(await jsonBody(req))
  const version = must(await c.supabase.rpc('operator_view_act', { p_org: c.org.id, p_kind: b.kind, p_record: b.id, p_action: b.action, p_shown: b.shown ?? null })) as number
  return ok({ version })
})
