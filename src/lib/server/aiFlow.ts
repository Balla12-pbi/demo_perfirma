// Read a process narrative with Claude and return the flowchart it describes: the steps and
// who does them, the decisions, and on each step the controls, risks, systems, reports and AI
// it involves. Only a draft: the person sees it and decides whether to keep it.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { AI_MODEL, AiUnavailable } from './aiDraft'
import type { Draft, Known } from '@/lib/domain/flowDraft'

const Read = z.object({
  title: z.string(),
  lanes: z.array(z.string()),
  steps: z.array(z.object({ key: z.string(), kind: z.enum(['start', 'step', 'decision', 'end']), text: z.string(), lane: z.string(),
    controls: z.array(z.string()), risks: z.array(z.string()), systems: z.array(z.string()), reports: z.array(z.string()), ai: z.array(z.string()) })),
  arrows: z.array(z.object({ from: z.string(), to: z.string(), label: z.string() })),
  unclear: z.array(z.string())
})

const SYSTEM = `You read a company's process narrative and draw it as an audit flowchart.
- One lane per team or function that performs steps (for example "Commercial Finance", "Credit Control", "Accounts Receivable", "Warehouse"). Use the team, not the person; when the narrative names only a person and their role, use the team their role belongs to. Every step's "lane" is one of "lanes".
- Steps are what happens in the process, in order: one start, the activities, decisions (a question with labelled exits, usually "Yes" and "No"), and one or more ends. Keep each step's text short (under 12 words), as a reader would see on a flowchart.
- A control is not a step: put it in "controls" on the step it operates at, by its reference from the RCM list given (for example "CON-06"). Put the risk it answers in "risks", by the RCM's risk reference.
- Put the IT systems, reports (IPE) and AI agents a step uses in "systems", "reports" and "ai", using the reference from the lists given when there is one, otherwise the name as the narrative says it.
- "arrows" join steps by their "key", in the direction the process flows; a decision has one arrow per exit, labelled.
- Use only what the narrative says. In "unclear", list in short sentences what the narrative leaves open (a missing owner, a decision with no exit, a control it names that is not in the RCM).
- At most 40 steps.`

export async function readNarrative (source: string | { pdf: string }, known: Known): Promise<{ draft: Draft, model: string }> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiUnavailable('Drafting with AI is not set up on the server.')
  const lists = [
    ...(known.teams?.length ? ['COMPANY TEAMS (use these exact names for the lanes when the narrative’s team is one of them)', ...known.teams.slice(0, 100)] : []),
    'RCM CONTROLS (reference | name | risk reference)', ...known.controls.slice(0, 400).map(c => `${c.ref} | ${c.name} | ${c.risk_ref ?? '-'}`),
    'IT SYSTEMS', ...known.systems.slice(0, 200).map(x => `${x.ref} | ${x.name}`),
    'REPORTS', ...known.reports.slice(0, 300).map(x => `${x.ref} | ${x.name}`),
    'AI AGENTS', ...known.ai.slice(0, 100).map(x => `${x.ref} | ${x.name}`)
  ].join('\n')
  const content = typeof source === 'string'
    ? `<records>\n${lists}\n</records>\n\n<narrative>\n${source.slice(0, 120000)}\n</narrative>`
    : [{ type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: source.pdf } },
      { type: 'text' as const, text: `<records>\n${lists}\n</records>\n\nThe attached PDF is the narrative.` }]
  const client = new Anthropic()
  const r = await client.beta.messages.parse({
    model: AI_MODEL, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Read) }, system: SYSTEM,
    messages: [{ role: 'user', content }]
  })
  if (r.stop_reason === 'refusal') throw new AiUnavailable('The model declined to read this narrative.')
  if (r.stop_reason === 'max_tokens') throw new AiUnavailable('The narrative is too long to draw in one go. Split it by sub-process and draft each.')
  if (!r.parsed_output) throw new AiUnavailable('The drawing could not be read. Try again.')
  return { draft: r.parsed_output as Draft, model: r.model }
}
