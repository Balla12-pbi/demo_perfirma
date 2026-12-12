// The AI interview: Claude reads the control and its workflow, asks the owner
// one question at a time about what is missing, and when done proposes changes
// drawn only from the owner's answers. The owner ticks the changes to keep;
// nothing is saved by this module.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { Content } from '@/lib/domain/controlWorkflow'
import { INTERVIEW_FIELDS, MAX_QUESTIONS, type Proposal } from '@/lib/domain/interview'
import { AI_MODEL, AiUnavailable } from './aiDraft'

const Turn = z.object({
  done: z.boolean(),
  question: z.string(),
  proposals: z.array(z.object({ step: z.number().int(), field: z.enum(INTERVIEW_FIELDS), value: z.string(), reason: z.string() }))
})

const SYSTEM = `You interview the owner of one SOX control to complete the guide a person follows to perform it.
You are given the control from the risk and control matrix and its current workflow, with steps numbered from 1.
Find what the guide lacks for the person performing the control: what to do when a check fails, why a step matters, the common mistake, exactly what evidence each step needs, the report and its parameters, and what to do when a problem is found.
Ask ONE short, specific question at a time, about the most important gap first. Plain words, no jargon the owner did not use.
Use only what the owner tells you. Never invent a check, threshold, system, report or evidence.
Ask at most ${MAX_QUESTIONS} questions. Finish earlier when the main gaps are covered or the owner asks to stop.
While asking: done false, the question set, proposals empty.
When finishing: done true, question empty, and proposals: each one change, taken from the owner's answers. "step" is the step number, or 0 for the whole workflow (fields "problem" and "evidence" only). "reason" quotes or paraphrases the answer it comes from.`

export type InterviewTurn = { done: boolean, question: string, proposals: Proposal[], model: string }

export async function interviewTurn (control: { ref: string, name: string, description: string | null, risk: string | null, nature: string | null }, content: Content, history: { question: string, answer: string }[], finish: boolean): Promise<InterviewTurn> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiUnavailable('The AI interview is not set up on the server.')
  const steps = content.steps.map((s, i) => `${i + 1}. ${s.title} (${s.role})${s.summary ? `: ${s.summary}` : ''}${s.todo.length ? ` | to do: ${s.todo.join('; ')}` : ''}${s.if_fails.length ? ` | if it fails: ${s.if_fails.join('; ')}` : ''}${s.why ? ` | why: ${s.why}` : ''}${s.evidence_needed ? ` | evidence: ${s.evidence_needed}` : ''}`).join('\n')
  const brief = `Control ${control.ref}: ${control.name}\nType: ${control.nature ?? 'not stated'}\nDescription: ${control.description ?? 'none'}\nRisk: ${control.risk ?? 'none'}\n\nWorkflow steps:\n${steps || '(none yet)'}\n\nFound a problem: ${content.problem.what_to_do.join('; ') || '(nothing)'}\nEvidence to keep: ${content.evidence.map(e => e.title).join('; ') || '(nothing)'}`
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: `${brief}\n\nStart the interview.` }]
  for (const h of history) { messages.push({ role: 'assistant', content: h.question }); messages.push({ role: 'user', content: h.answer }) }
  if (finish || history.length >= MAX_QUESTIONS) messages.push({ role: 'user', content: 'Stop asking now. Finish with your proposals.' })
  const client = new Anthropic()
  const response = await client.beta.messages.parse({
    model: AI_MODEL, max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Turn) },
    system: SYSTEM, messages
  })
  if (response.stop_reason === 'refusal') throw new AiUnavailable('The model declined to continue this interview.')
  const out = response.parsed_output
  if (!out) throw new AiUnavailable('The answer could not be read. Try again.')
  const done = out.done || finish || history.length >= MAX_QUESTIONS
  return { done, question: done ? '' : out.question.trim().slice(0, 500), model: response.model,
    proposals: done ? out.proposals.filter(p => p.value.trim()).slice(0, 30).map(p => ({ ...p, value: p.value.slice(0, 1000), reason: p.reason.slice(0, 500) })) : [] }
}
