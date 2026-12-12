// POST { history: [{ question, answer }], finish? }
//   the next question of the AI interview, or, when it ends, the proposed changes.
//   When it ends, the questions and answers are kept with the control's documents.
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { ContentSchema, draftFromRcm } from '@/lib/domain/controlWorkflow'
import { MAX_QUESTIONS } from '@/lib/domain/interview'
import { AiUnavailable } from '@/lib/server/aiDraft'
import { interviewTurn } from '@/lib/server/aiInterview'

export const maxDuration = 120

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string, controlId: string }> }) => {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'control_workflows')
  require_(canEdit(c), 'Readers cannot take part in an interview.')
  param(controlId, 'control')
  const b = z.object({ history: z.array(z.object({ question: z.string().max(1000), answer: z.string().trim().min(1).max(4000) })).max(MAX_QUESTIONS), finish: z.boolean().default(false) }).parse(await jsonBody(req, 128 * 1024))
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'AI is switched off for this company. An administrator can switch it on under Settings.')
  const [control, wf] = await Promise.all([
    c.supabase.from('rcm_controls').select('control_ref, name, description, risk_description, nature, frequency, evidence_retained').eq('org_id', c.org.id).eq('id', controlId).maybeSingle().then(must),
    c.supabase.from('control_workflows').select('content').eq('org_id', c.org.id).eq('control_id', controlId).maybeSingle().then(must)]) as any[]
  if (!control) throw new HttpError(404, 'No such control.')
  const stored = wf?.content ? ContentSchema.safeParse(wf.content) : null
  const content = stored?.success ? stored.data : draftFromRcm({ ...control, risk_description: control.risk_description }, null)
  let turn
  try {
    turn = await interviewTurn({ ref: control.control_ref, name: control.name, description: control.description, risk: control.risk_description, nature: control.nature }, content, b.history, b.finish)
  } catch (e) {
    if (e instanceof AiUnavailable) throw new HttpError(503, e.message)
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('AI interview', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
  // The record of what was asked and answered, kept beside the workflow.
  if (turn.done && b.history.length) {
    const body = b.history.map((h, i) => `Q${i + 1}. ${h.question}\nA. ${h.answer}`).join('\n\n')
    must(await c.supabase.from('control_documents').insert({ org_id: c.org.id, control_id: controlId, kind: 'interview', title: `AI interview, ${new Date().toISOString().slice(0, 10)}`, body, created_by: c.user.id }))
  }
  return ok(turn)
})
