// GET ?path=  a short-lived link to a stored file of this company, after checking it
//             belongs to a document or a run's evidence the person can see.
//     &inline=1  shown in the page (an evidence example on a workflow) rather than downloaded
import { NextResponse } from 'next/server'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, route } from '@/lib/api/http'

export const GET = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Files are for those who prepare and review.')
  const path = new URL(req.url).searchParams.get('path') ?? ''
  if (!path.startsWith(`${c.org.id}/`) || path.includes('..')) throw new HttpError(404, 'No such file.')
  const [doc, ev] = await Promise.all([c.supabase.from('control_documents').select('file_name').eq('org_id', c.org.id).eq('file_path', path).maybeSingle(),
    c.supabase.from('run_evidence').select('file_name').eq('org_id', c.org.id).eq('file_path', path).maybeSingle()])
  // A file attached to a consultation is kept in its own folder; its name follows the id it was stored under.
  const attached = path.startsWith(`${c.org.id}/consultations/`) ? decodeURIComponent(path.split('/').pop() ?? '').replace(/^[0-9a-f-]{36}-/, '') || 'file' : null
  const name = (doc.data as any)?.file_name ?? (ev.data as any)?.file_name ?? attached
  if (!name) throw new HttpError(404, 'No such file.')
  const inline = new URL(req.url).searchParams.get('inline') === '1'
  const { data, error } = await c.supabase.storage.from('evidence').createSignedUrl(path, inline ? 300 : 60, inline ? undefined : { download: name })
  if (error || !data) throw new HttpError(404, 'That file is not in storage.')
  return NextResponse.redirect(data.signedUrl, 302)
})
