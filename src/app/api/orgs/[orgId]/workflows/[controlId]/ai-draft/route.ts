// POST { document_id }  draft steps from a pasted procedure with AI. Returns the
// draft only; the person reviews it and saves the workflow themselves.
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { AiUnavailable, draftSteps } from '@/lib/server/aiDraft'
import { documentSource } from '@/lib/server/docText'

export const maxDuration = 120

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string, controlId: string }> }) => {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'control_workflows')
  require_(canEdit(c), 'Readers cannot draft workflows.')
  param(controlId, 'control')
  const { document_id } = z.object({ document_id: z.string().uuid() }).parse(await jsonBody(req))
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'Drafting with AI is switched off for this company. An administrator can switch it on under Settings.')
  const [control, doc] = await Promise.all([
    c.supabase.from('rcm_controls').select('control_ref, name, description').eq('org_id', c.org.id).eq('id', controlId).maybeSingle().then(must),
    c.supabase.from('control_documents').select('body, file_path, file_name').eq('org_id', c.org.id).eq('control_id', controlId).eq('id', document_id).maybeSingle().then(must)]) as any[]
  if (!control || !doc) throw new HttpError(404, 'No such document.')
  // Pasted text, or what an uploaded PDF, Word or text file holds.
  let source: string | { pdf: string }
  if (doc.body?.trim()) source = doc.body
  else if (doc.file_path) {
    const s = await documentSource(c.supabase, doc.file_path, doc.file_name)
    if ('none' in s) throw new HttpError(400, s.none)
    source = 'pdf' in s ? { pdf: s.pdf } : s.text
  } else throw new HttpError(400, 'A link only: paste its text under “Link or text” to draft from it.')
  try {
    return ok(await draftSteps({ ref: control.control_ref, name: control.name, description: control.description }, source))
  } catch (e) {
    if (e instanceof AiUnavailable) throw new HttpError(503, e.message)
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('AI draft', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
})
