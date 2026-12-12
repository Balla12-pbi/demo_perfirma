// POST { ask?, by? }  draft the personal message that goes in the invitation, with Claude. A draft only: the
//      2nd line reads it, changes it and decides whether to send it. Runs only when the company has
//      switched AI on and the server has ANTHROPIC_API_KEY. No one's name or details are sent.
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { AI_MODEL } from '@/lib/server/aiDraft'

export const maxDuration = 60
const SYSTEM = `You write the short personal message a company's internal controls team (the 2nd line) puts in an email inviting control owners, preparers and reviewers to Perfirma, the platform that holds the company's controls.
The rest of the email is written already: it greets the person, says which controls are theirs, what to do, by when, and how to sign in. Do not repeat those, do not greet and do not sign off.
Two to four plain, warm sentences, in British English, no jargon, no markdown. Follow what the sender asks for. Do not invent facts, dates, deadlines, consequences or policies. Reply with the message only.`

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Drafting the message is for the second line.')
  const { ask, by } = z.object({ ask: z.string().trim().max(1000).default(''), by: z.string().max(60).default('') }).parse(await jsonBody(req))
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'AI is switched off for this company. An administrator can switch it on under Settings.')
  if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, 'AI is not set up on the server.')
  try {
    const r = await new Anthropic().messages.create({ model: AI_MODEL, max_tokens: 1500, system: SYSTEM,
      messages: [{ role: 'user', content: `Company: ${c.org.name}${by ? `\nThe date already in the email: ${by}` : ''}\nWhat the sender wants to say: ${ask || 'Why this matters and that their help is appreciated.'}` }] })
    if (r.stop_reason === 'refusal') throw new HttpError(422, 'The model declined to write this message.')
    return ok({ note: r.content.filter(x => x.type === 'text').map(x => (x as { text: string }).text).join('\n').trim().slice(0, 2000) })
  } catch (e) {
    if (e instanceof HttpError) throw e
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('invite note', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
})
