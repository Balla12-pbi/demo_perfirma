// POST    { kind, title, url?, body?, file? }  add what the company already has: a video, flowchart, narrative or SOP
//         a file is uploaded to storage by the browser first; this records it, once someone has cleared it
// DELETE  ?id=                                  remove one, and its stored file
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { ACCEPT, inFolder, MAX_FILE } from '@/lib/domain/files'

type P = { params: Promise<{ orgId: string, controlId: string }> }

async function load (p: P) {
  const { orgId, controlId } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'control_workflows')
  require_(canEdit(c), 'Readers cannot change documents.')
  param(controlId, 'control')
  return { c, controlId }
}

const File = z.object({ path: z.string().max(500), name: z.string().trim().min(1).max(255), size: z.number().int().min(1).max(MAX_FILE), mime: z.string().refine(m => !!ACCEPT[m], 'That type of file is not accepted.'), cleared: z.literal(true, { message: 'Confirm the file holds no sensitive data, or hide it first.' }) })

export const POST = route(async (req: Request, p: P) => {
  const { c, controlId } = await load(p)
  const b = z.object({ kind: z.enum(['video', 'flowchart', 'narrative', 'sop', 'transcript', 'other']), title: z.string().trim().min(1).max(200),
    url: z.string().trim().max(2000).regex(/^https?:\/\//i, 'Links start with https://').nullable().optional(), body: z.string().trim().max(200000).nullable().optional(), file: File.nullable().optional() }).parse(await jsonBody(req, 600 * 1024))
  if (!b.url && !b.body && !b.file) throw new HttpError(400, 'Add a file or a link, or paste the text.')
  if (b.file && !inFolder(b.file.path, c.org.id, `documents/${controlId}`)) throw new HttpError(400, 'That file was not uploaded for this control.')
  const control = must(await c.supabase.from('rcm_controls').select('id').eq('org_id', c.org.id).eq('id', controlId).maybeSingle())
  if (!control) throw new HttpError(404, 'No such control.')
  const row = must(await c.supabase.from('control_documents').insert({ org_id: c.org.id, control_id: controlId, kind: b.kind, title: b.title, url: b.url || null, body: b.body || null, created_by: c.user.id,
    ...(b.file ? { file_path: b.file.path, file_name: b.file.name, file_size: b.file.size, mime: b.file.mime, cleared: true } : {}) }).select('id, kind, title, url, body, file_path, file_name, created_at').single())
  return ok({ document: row }, 201)
})

export const DELETE = route(async (req: Request, p: P) => {
  const { c, controlId } = await load(p)
  const id = param(new URL(req.url).searchParams.get('id') ?? '', 'document')
  const gone = must(await c.supabase.from('control_documents').delete().eq('org_id', c.org.id).eq('control_id', controlId).eq('id', id).select('file_path').maybeSingle()) as any
  if (gone?.file_path) await c.supabase.storage.from('evidence').remove([gone.file_path])
  return ok({ removed: true })
})
