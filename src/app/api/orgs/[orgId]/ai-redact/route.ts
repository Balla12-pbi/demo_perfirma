// POST { image, mime }  where on an evidence screenshot the sensitive details are, found by
// Claude, so the browser can blur them before anything is saved. Returns boxes only; the
// image is not stored. Runs only when the company has switched AI on.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { AI_MODEL } from '@/lib/server/aiDraft'

export const maxDuration = 120

const Boxes = z.object({ boxes: z.array(z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number(), what: z.string() })) })

const SYSTEM = `You help a company publish an example of good SOX control evidence: a screenshot from a finance system, spreadsheet or report. Before it is shared, sensitive details must be blurred.
Find every place on the image that shows:
- names of people (employees, users, approvers, customers or suppliers who are individuals) and user IDs or logins
- names and numbers of customers and suppliers, and document numbers that identify a customer or supplier transaction (invoice, credit note, order numbers)
- email addresses, phone numbers and postal addresses
- bank account numbers, IBANs, sort codes, card numbers, and tax or national ID numbers
- salaries or pay details
Leave visible what a reader needs to see how the evidence works: screen and column titles, field labels, menu names, dates, general ledger account numbers, company codes, totals, balances, differences, statuses and tick marks.
Give one box per item, tight around the text, as integers on a 0 to 1000 scale of the image's width (x, w) and height (y, h), measured from the top left. "what" says in a few words what it covers. If nothing is sensitive, return no boxes.`

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(canEdit(c), 'Readers cannot add evidence examples.')
  const b = z.object({ image: z.string().min(100).max(3_000_000), mime: z.enum(['image/jpeg', 'image/png', 'image/webp']) }).parse(await jsonBody(req, 3_200_000))
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'AI is switched off for this company. An administrator can switch it on under Settings.')
  if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, 'AI is not set up on the server.')
  try {
    const client = new Anthropic()
    const r = await client.beta.messages.parse({
      model: AI_MODEL, max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Boxes) }, system: SYSTEM,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: b.mime, data: b.image } }, { type: 'text', text: 'Find the sensitive details on this evidence screenshot.' }] }]
    })
    if (r.stop_reason === 'refusal') throw new HttpError(422, 'The model declined to read this image.')
    const clamp = (v: number) => Math.min(1000, Math.max(0, Math.round(v)))
    const boxes = (r.parsed_output?.boxes ?? []).map(x => ({ x: clamp(x.x), y: clamp(x.y), w: clamp(x.w), h: clamp(x.h), what: x.what.slice(0, 80) })).filter(x => x.w > 0 && x.h > 0).slice(0, 200)
    return ok({ boxes, model: r.model })
  } catch (e) {
    if (e instanceof HttpError) throw e
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('ai-redact', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
})
