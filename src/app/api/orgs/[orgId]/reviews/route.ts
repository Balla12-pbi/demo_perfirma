// GET  what is waiting on whom: controls to confirm, each IT dependency's stage, open questions.
import { orgContext, canEdit, require_ } from '@/lib/api/context'
import { ok, route } from '@/lib/api/http'
import { loadQueue } from '@/lib/api/reviews'

export const GET = route(async (_req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'The queue is for those who prepare and review.')
  return ok(await loadQueue(c))
})
