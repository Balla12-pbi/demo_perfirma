// Propose how data moves between a company's systems, with Claude, from what its records
// already say: the systems, what the controls describe, which systems reports, BOTs and AI
// agents run on. Only a proposal: a person picks which interfaces to create.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { FREQUENCIES } from '@/lib/domain/lists'
import { AI_MODEL, AiUnavailable } from './aiDraft'

export const NATURES = ['automated_batch', 'automated_real_time', 'semi_manual', 'manual'] as const
const Out = z.object({
  interfaces: z.array(z.object({ from: z.string(), to: z.string(), name: z.string(), frequency: z.enum(FREQUENCIES), nature: z.enum(NATURES), controls: z.array(z.string()), why: z.string() })),
  notes: z.array(z.string())
})
export type Proposed = z.infer<typeof Out>['interfaces'][number]

const SYSTEM = `You draw a company's system landscape for SOX: the interfaces through which data moves between its IT systems, left to right from where data comes from, through the core finance system, to the tools and reporting that use it.
You are given the company's IT systems, its controls (what each does, in its own words), and which system each report, BOT and AI agent sits on.
Propose each interface the records show or clearly imply:
- "from" and "to" are system references from the list. A party outside the list that data comes from or goes to (a bank's statement feed, an FX rate provider, a customer portal) is written "EXTERNAL: <name>", only when the controls mention it.
- "name" says what moves, briefly (for example "Bank statement feed (MT940)", "Approved price changes", "AR sub-ledger and GL balances").
- "frequency" is how often; "nature" is manual when a person keys or uploads it, semi_manual when a person starts an automated transfer, automated otherwise.
- "controls" lists the control references that rely on the data arriving complete and accurate; "why" says how, in one sentence.
- A report run inside one system, or an AI agent reading data, is an interface only when data actually moves from one system to another. An AI agent that only reads is still an interface (read-only) from the system it reads.
- Do not invent systems, and do not repeat interfaces already recorded.
In "notes", say in short sentences what the records leave open (for example whether a feed is automated or an upload). At most 30 interfaces.`

export async function proposeLandscape (records: string): Promise<{ interfaces: Proposed[], notes: string[], model: string }> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiUnavailable('AI is not set up on the server.')
  const client = new Anthropic()
  const r = await client.beta.messages.parse({
    model: AI_MODEL, max_tokens: 12000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Out) }, system: SYSTEM,
    messages: [{ role: 'user', content: `<records>\n${records}\n</records>\n\nPropose the interfaces between these systems.` }]
  })
  if (r.stop_reason === 'refusal') throw new AiUnavailable('The model declined to draw this landscape.')
  if (!r.parsed_output) throw new AiUnavailable('The proposal could not be read. Try again.')
  return { ...r.parsed_output, model: r.model }
}
