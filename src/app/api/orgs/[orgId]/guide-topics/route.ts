// PUT { key, title, short, cat, text, hidden }  the 2nd line keeps a guide: its own wording of a standard one, or a new one
// DELETE ?key=                                   put a standard guide back as Perfirma wrote it, or delete the company's own
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { GuideInput, textToBody } from '@/lib/domain/guideTopics'

type P = { params: Promise<{ orgId: string }> }
const WHY = 'GuideMate’s training is kept by the second line or an administrator.'
const SETUP = 'The training cannot be edited yet: run supabase/migrations/0032_guide_topics.sql in the Supabase SQL editor.'
const there = <T,>(r: { data: T, error: any }) => { if (r.error && ['PGRST205', '42P01'].includes(r.error.code)) throw new HttpError(503, SETUP); return must(r) }

export const PUT = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), WHY)
  const { text, ...b } = GuideInput.parse(await jsonBody(req))
  there(await c.supabase.from('guide_topics').upsert({ ...b, body: textToBody(text), org_id: c.org.id, updated_by: c.user.id }, { onConflict: 'org_id,key' }))
  return ok({ key: b.key })
})

export const DELETE = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), WHY)
  const key = GuideInput.shape.key.parse(new URL(req.url).searchParams.get('key'))
  there(await c.supabase.from('guide_topics').delete().eq('org_id', c.org.id).eq('key', key))
  return ok({ done: true })
})
