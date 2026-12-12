// POST { question }  a what-if question about the RCM, answered by Claude from this
// company's records and the trace Perfirma has already worked out. Analysis to help the
// second line think it through: it decides nothing and changes nothing. Runs only when
// the company has switched AI on and the server has ANTHROPIC_API_KEY.
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { scenarioData } from '@/lib/api/scenarioData'
import { subjectOf, trace } from '@/lib/domain/scenario'
import { AI_MODEL } from '@/lib/server/aiDraft'

export const maxDuration = 120

const SYSTEM = `You help a company's second line (internal controls / SOX team) think through what-if scenarios about its risk and control matrix (RCM).
You are given the company's records: controls (with key flag, owner, risk and process), IT systems, reports, AI agents, BOTs, automated controls, interfaces, service organisations, CUECs and which controls rely on what. When Perfirma has already traced the scenario, the trace is included: use it, do not contradict it.
Answer only from these records and general SOX practice. Name controls, systems and reports by their references. If the records do not say something, say so rather than guessing.
Structure the answer: a one-sentence summary; what is affected (controls, key or not, and through which dependency); the risks exposed; what to do, in order; what to check with the auditor. Keep it under 300 words, plain English, short bullet lists.
You give analysis, not decisions: never state that a control is effective, that a deficiency is or is not significant, or that anything is approved. Say what the second line should assess.`

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(canEdit(c), 'Scenario analysis is for the second line.')
  const { question } = z.object({ question: z.string().trim().min(3).max(1000) }).parse(await jsonBody(req))
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  if (!org.ai_drafting) throw new HttpError(403, 'AI is switched off for this company. An administrator can switch it on under Settings.')
  if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, 'AI is not set up on the server.')

  const d = await scenarioData(c)
  const hit = subjectOf(d, question); const t = hit ? trace(d, hit.kind, hit.id) : null
  const S = new Map(d.systems.map(s => [s.id, s.ref]))
  const rely = (id: string) => d.deps.filter(x => x.control_id === id).map(x => {
    const all = [...d.systems, ...d.reports, ...d.ai, ...d.bots, ...d.serviceOrgs, ...d.interfaces]
    return all.find(y => y.id === x.target_id)?.ref }).filter(Boolean).join(', ')
  const records = [
    'CONTROLS', ...d.controls.slice(0, 400).map(x => `${x.ref} | ${x.name} | ${x.key ? 'key' : 'non-key'} | owner ${x.owner ?? 'none'} | risk ${x.risk ?? '-'} | ${x.process ?? '-'} | relies on ${rely(x.id) || '-'}`),
    'SYSTEMS', ...d.systems.map(x => `${x.ref} | ${x.name} | ITGC ${x.itgc ? 'in scope' : 'out of scope'}${x.serviceOrgId ? ' | run by a service organisation' : ''}`),
    'REPORTS', ...d.reports.slice(0, 300).map(x => `${x.ref} | ${x.name} | on ${x.systemId ? S.get(x.systemId) : '-'}`),
    'AI AGENTS', ...d.ai.map(x => `${x.ref} | ${x.name} | on ${x.systemId ? S.get(x.systemId) : '-'}`),
    'BOTS', ...d.bots.map(x => `${x.ref} | ${x.name}`),
    'SERVICE ORGANISATIONS', ...d.serviceOrgs.map(x => `${x.ref} | ${x.name} | SOC ${x.soc ?? 'none'} to ${x.socEnd ?? '-'}`)
  ].join('\n')
  const traced = t ? `\n\nPERFIRMA'S TRACE of ${t.subject.name}: ${t.headline}\nDirectly: ${t.direct.map(x => x.ref).join(', ') || 'none'}\nThrough dependencies: ${t.indirect.map(x => `${x.control.ref} via ${x.via}`).join(', ') || 'none'}\nRisks: ${t.risks.join(', ') || 'none'}` : ''
  try {
    const client = new Anthropic()
    const r = await client.messages.create({ model: AI_MODEL, max_tokens: 2000, system: SYSTEM,
      messages: [{ role: 'user', content: `<records>\n${records}${traced}\n</records>\n\nQuestion: ${question}` }] })
    if (r.stop_reason === 'refusal') throw new HttpError(422, 'The model declined to answer this question.')
    const text = r.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('\n').trim()
    return ok({ answer: text, model: r.model })
  } catch (e) {
    if (e instanceof HttpError) throw e
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI service is busy. Try again in a minute.')
    if (e instanceof Anthropic.APIError) { console.error('scenario', e.status, e.message); throw new HttpError(502, 'The AI service did not answer. Try again later.') }
    throw e
  }
})
