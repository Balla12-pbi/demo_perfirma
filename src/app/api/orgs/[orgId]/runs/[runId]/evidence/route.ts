// POST    { file: { path, name, size, mime, cleared }, note? }  record evidence the browser uploaded for this run
// DELETE  ?id=                                                  remove it while the run is open
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { ACCEPT, inFolder, MAX_FILE } from '@/lib/domain/files'

type P = { params: Promise<{ orgId: string, runId: string }> }

async function load (p: P) {
  const { orgId, runId } = await p.params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Readers cannot add evidence.')
  param(runId, 'run')
  return { c, runId }
}

export const POST = route(async (req: Request, p: P) => {
  const { c, runId } = await load(p)
  const b = z.object({ file: z.object({ path: z.string().max(500), name: z.string().trim().min(1).max(255), size: z.number().int().min(1).max(MAX_FILE),
    mime: z.string().refine(m => !!ACCEPT[m], 'That type of file is not accepted.'), cleared: z.literal(true, { message: 'Confirm the file holds no sensitive data, or hide it first.' }) }),
  note: z.string().trim().max(1000).nullable().optional() }).parse(await jsonBody(req))
  if (!inFolder(b.file.path, c.org.id, `runs/${runId}`)) throw new HttpError(400, 'That file was not uploaded for this run.')
  const row = must(await c.supabase.from('run_evidence').insert({ org_id: c.org.id, run_id: runId, file_path: b.file.path, file_name: b.file.name, file_size: b.file.size, mime: b.file.mime, note: b.note ?? null, cleared: true, uploaded_by: c.user.id })
    .select('id').single())
  return ok({ evidence: row }, 201)
})

export const DELETE = route(async (req: Request, p: P) => {
  const { c, runId } = await load(p)
  const id = param(new URL(req.url).searchParams.get('id') ?? '', 'evidence')
  const gone = must(await c.supabase.from('run_evidence').delete().eq('org_id', c.org.id).eq('run_id', runId).eq('id', id).select('file_path').maybeSingle()) as any
  if (!gone) throw new HttpError(403, 'Evidence can be removed only while the run is open, by whoever added it or by compliance.')
  await c.supabase.storage.from('evidence').remove([gone.file_path])
  return ok({ removed: true })
})
