// Draft workflow steps from a written procedure with Claude. Only a draft: it is
// shown to the person, who decides what to keep; nothing is saved by this, and
// nothing is attested. Runs only when the company has switched it on and the
// server has ANTHROPIC_API_KEY.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { TASK_CATEGORIES } from '@/lib/domain/controlWorkflow'

export const AI_MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5'

const Steps = z.object({
  steps: z.array(z.object({
    title: z.string(), role: z.enum(['preparer', 'reviewer']), minutes: z.number().int(),
    summary: z.string(), todo: z.array(z.string()), if_fails: z.array(z.string()),
    category: z.enum(TASK_CATEGORIES), where: z.enum(['system', 'desktop', 'unknown']),
    evidence_needed: z.string(), unclear: z.string()
  }))
})
export type DraftStep = z.infer<typeof Steps>['steps'][number]

const SYSTEM = `You turn a company's written procedure, or the transcript of a walkthrough meeting, for one SOX control into the steps a person follows to perform it.
In a transcript, take the steps from what the control owner says they do; ignore small talk and questions that were not answered.
Group the procedure into 4 to 8 steps, the way a good workflow guide does: each step is one task one person does in one sitting (for example: extract a report and check it; compare the balances; investigate the differences; attach the evidence and submit; review and approve). A narrative's headings and background (control summary, control description, objective, risk, process background, controls that rely on this one) are not steps: take the steps from the procedure itself.
Put the individual actions of each step in its "todo", 2 to 6 short lines, in order. Use only what the text says. Do not add systems, thresholds or evidence the text does not mention.
One exception: when a step uses a report produced by a system and the text says nothing about checking it, add the completeness and accuracy checks to that step's todo (check the report's parameters, agree its total or row count to the system, keep that evidence), and say in its "unclear" that they were added because the text did not mention them. Auditors test this (IPE).
When the procedure has a threshold, tolerance or condition that decides whether something must be investigated, put each condition in "if_fails" of the step that checks it, and make investigating and resolving the exceptions its own step, category "Exception investigation", right after it.
Each step is done by one role: the preparer does the work; the reviewer is a different person who checks and signs it off, normally in the last step, category "Independent review and approval".
Keep titles under 60 characters and summaries to one sentence. Estimate the minutes for each step from the text; if it gives no basis, use 10.
Use "where" to say whether the step happens in a system or on the desktop (spreadsheets, email, files); "unknown" if the text does not say.
In "unclear", say in one short sentence what the text leaves open for that step, or leave it empty.
At most 8 steps, in the order they are done.`

export class AiUnavailable extends Error {}

/** Drafts from pasted or extracted text, or from a PDF read whole (passed base64). */
export async function draftSteps (control: { ref: string, name: string, description: string | null }, source: string | { pdf: string }): Promise<{ steps: DraftStep[], model: string }> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiUnavailable('Drafting with AI is not set up on the server.')
  const client = new Anthropic()
  const head = `Control ${control.ref}: ${control.name}\n${control.description ? `Control description: ${control.description}\n` : ''}`
  const content = typeof source === 'string'
    ? `${head}\n<source>\n${source}\n</source>`
    : [{ type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: source.pdf } },
      { type: 'text' as const, text: `${head}\nThe attached PDF is the source.` }]
  const response = await client.beta.messages.parse({
    model: AI_MODEL, max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Steps) },
    system: SYSTEM,
    messages: [{ role: 'user', content }]
  })
  if (response.stop_reason === 'refusal') throw new AiUnavailable('The model declined to draft from this text.')
  if (response.stop_reason === 'max_tokens') throw new AiUnavailable('The procedure is too long to draft in one go. Split it and try again.')
  const parsed = response.parsed_output
  if (!parsed) throw new AiUnavailable('The draft could not be read. Try again.')
  return { steps: parsed.steps.slice(0, 8), model: response.model }
}
