'use client'
// The AI interview: one question at a time about what the workflow lacks, then
// the changes it proposes from the owner's answers. The owner keeps what is right.
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import type { Content } from '@/lib/domain/controlWorkflow'
import { applyProposals, FIELD_LABEL, MAX_QUESTIONS, type Proposal } from '@/lib/domain/interview'

export function Interview ({ orgId, controlId, content, busy, onSave, onClose }: { orgId: string, controlId: string, content: Content, busy: boolean, onSave: (c: Content) => Promise<boolean>, onClose: () => void }) {
  const url = `/api/orgs/${orgId}/workflows/${controlId}/interview`
  const [history, setHistory] = useState<{ question: string, answer: string }[]>([]); const [question, setQuestion] = useState(''); const [answer, setAnswer] = useState('')
  const [proposals, setProposals] = useState<(Proposal & { keep: boolean })[] | null>(null); const [model, setModel] = useState(''); const [err, setErr] = useState(''); const [waiting, setWaiting] = useState(false)

  async function next (h: { question: string, answer: string }[], finish = false) {
    setWaiting(true); setErr('')
    try {
      const r = await api(url, { method: 'POST', json: { history: h, finish } }); setModel(r.model)
      if (r.done) { setQuestion(''); setProposals(r.proposals.map((p: Proposal) => ({ ...p, keep: true }))) } else setQuestion(r.question)
    } catch (e: any) { setErr(e.message) } finally { setWaiting(false) }
  }
  async function send () { const h = [...history, { question, answer: answer.trim() }]; setHistory(h); setAnswer(''); await next(h) }
  const where = (p: Proposal) => p.step === 0 ? 'Whole workflow' : `Step ${p.step}${content.steps[p.step - 1] ? `: ${content.steps[p.step - 1].title}` : ' (not found)'}`

  return (
    <section className="card stack ai-draft" aria-label="AI interview">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Interview with AI</h2><button className="btn sm" onClick={onClose}>Close</button></div>
      <p className="small muted" style={{ margin: 0 }}>It asks what the workflow is missing, one question at a time, up to {MAX_QUESTIONS}. Answer in your own words; it uses only what you say. At the end you choose which changes to keep. The questions and answers are kept with this control's documents.</p>
      {!history.length && !question && !proposals && <div><button className="btn primary" disabled={waiting} onClick={() => next([])}>{waiting ? 'Reading the workflow…' : 'Start'}</button></div>}
      {history.map((h, i) => <div key={i} className="stack" style={{ gap: 4 }}><div className="small"><b>Q{i + 1}.</b> {h.question}</div><div className="post small">{h.answer}</div></div>)}
      {question && <div className="stack" style={{ gap: 6 }}>
        <div><b>Q{history.length + 1}.</b> {question}</div>
        <textarea id="interview-answer" aria-label="Your answer" rows={3} value={answer} onChange={e => setAnswer(e.target.value)} disabled={waiting} />
        <div className="row"><button className="btn primary" disabled={waiting || !answer.trim()} onClick={send}>{waiting ? 'Thinking…' : 'Answer'}</button>
          {history.length > 0 && <button className="btn" disabled={waiting} onClick={() => next(history, true)}>Finish now</button>}</div></div>}
      {proposals && (proposals.length ? <div className="stack" style={{ gap: 8 }}>
        <b>Changes proposed from your answers{model ? ` (by ${model})` : ''}</b>
        {proposals.map((p, i) => <label key={i} className="row small" style={{ alignItems: 'flex-start', gap: 8 }}>
          <input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={p.keep} onChange={e => setProposals(proposals.map((x, j) => j === i ? { ...x, keep: e.target.checked } : x))} />
          <span><span className="muted">{where(p)} · {FIELD_LABEL[p.field]}</span><br />{p.value}{p.reason && <><br /><span className="muted">From: “{p.reason}”</span></>}</span></label>)}
        <div className="row"><button className="btn primary" disabled={busy || !proposals.some(p => p.keep)} onClick={async () => { if (await onSave(applyProposals(content, proposals.filter(p => p.keep)))) onClose() }}>Apply the ticked changes</button>
          <span className="small muted">The workflow still goes through review.</span></div></div>
        : <p className="small muted" style={{ margin: 0 }}>No changes came out of this interview.</p>)}
      {err && <div className="notice bad small">{err}</div>}
    </section>)
}
