// POST { document_id, markdown? }  the text of an uploaded document, to draft steps from it by
//                       simple rules. A PDF has no text here: it is drafted with AI. With markdown, a
//                       Word file keeps its headings, lists and tables, to fill the workflow from it.
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { documentSource } from '@/lib/server/docText'

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string, controlId: string }> }) => {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'control_workflows')
  require_(canEdit(c), 'Readers cannot draft workflows.')
  param(controlId, 'control')
  const { document_id, markdown } = z.object({ document_id: z.string().uuid(), markdown: z.boolean().optional() }).parse(await jsonBody(req))
  const doc = must(await c.supabase.from('control_documents').select('body, file_path, file_name').eq('org_id', c.org.id).eq('control_id', controlId).eq('id', document_id).maybeSingle()) as any
  if (!doc) throw new HttpError(404, 'No such document.')
  if (doc.body?.trim()) return ok({ text: doc.body })
  if (!doc.file_path) throw new HttpError(400, 'A link only: paste its text under “Link or text” to draft from it.')
  const s = await documentSource(c.supabase, doc.file_path, doc.file_name, !!markdown)
  if ('none' in s) throw new HttpError(400, s.none)
  if ('pdf' in s) throw new HttpError(400, 'A PDF is drafted with AI: use “Draft with AI”.')
  return ok({ text: s.text })
})
