// POST (form: file or text)  draft a flowchart from a process narrative with AI. Returns the
// drawing and what was found; nothing is saved until the person creates the flowchart.
import Anthropic from '@anthropic-ai/sdk'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { draftToGraph } from '@/lib/domain/flowDraft'
import { AiUnavailable } from '@/lib/server/aiDraft'
import { readNarrative } from '@/lib/server/aiFlow'
import { docxText } from '@/lib/server/docText'

export const maxDuration = 300
export const runtime = 'nodejs'
const MAX = 20 * 1024 * 1024

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'flowcharts')
  require_(canEdit(c), 'Readers cannot draft flowcharts.')
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'Drafting with AI is switched off for this company. An administrator can switch it on under Settings.')
  if (Number(req.headers.get('content-length') ?? 0) > MAX + 64 * 1024) throw new HttpError(413, 'The narrative is over 20 MB.')

  const form = await req.formData()
  const text = String(form.get('text') ?? '').trim()
  const file = form.get('file')
  let source: string | { pdf: string }
  if (file instanceof File && file.size) {
    const buf = Buffer.from(await file.arrayBuffer()); const name = file.name.toLowerCase()
    if (name.endsWith('.docx')) { try { source = docxText(buf) } catch { throw new HttpError(400, 'That Word file could not be opened.') } }
    else if (name.endsWith('.pdf')) source = { pdf: buf.toString('base64') }
    else if (/\.(txt|md)$/.test(name)) source = buf.toString('utf8')
    else throw new HttpError(400, 'Upload the narrative as a Word file, a PDF or a text file, or paste its text.')
    if (typeof source === 'string' && !source.trim()) throw new HttpError(400, 'No text was found in that file.')
  } else if (text.length >= 40) source = text
  else throw new HttpError(400, 'Upload the narrative, or paste its text.')

  const [controls, systems, reports, ai, people] = await Promise.all([
    allRows<any>(c, 'rcm_controls', 'control_ref, name, risk_ref, risk_description', q => q.eq('status', 'active')),
    allRows<any>(c, 'it_systems', 'ref, name', q => q.neq('status', 'archived')), allRows<any>(c, 'reports', 'ref, name', q => q.neq('status', 'archived')),
    allRows<any>(c, 'ai_uses', 'ref, name', q => q.neq('status', 'archived')), allRows<any>(c, 'people', 'team')])
  const teams = [...new Set(people.map(x => String(x.team ?? '').trim()).filter(Boolean))].sort()
  const known = { teams, controls: controls.map(x => ({ ref: x.control_ref, name: x.name, risk_ref: x.risk_ref, risk_description: x.risk_description })), systems, reports, ai }
  try {
    const { draft, model } = await readNarrative(source, known)
    const { graph, summary } = draftToGraph(draft, known)
    return ok({ title: draft.title.slice(0, 200), graph, summary, model })
  } catch (e) {
    if (e instanceof AiUnavailable) throw new HttpError(503, e.message)
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('flow draft', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    if ((e as any)?.name === 'ZodError') throw new HttpError(502, 'The drawing that came back could not be used. Try again.')
    throw e
  }
})
