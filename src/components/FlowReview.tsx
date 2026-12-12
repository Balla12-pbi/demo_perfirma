'use client'
// The review assistant: a flowchart checked before sign-off, as a conversation beside the chart. The
// ten checks raise questions, asked one at a time, each outlined on the chart. For each, fix it on
// the chart, say it is right as it is (with a reason the reviewer sees), or ask the owner on the
// record it concerns. Comments typed in the box go to the reviewer too. Every question is a rule;
// nothing is decided for the creator, and no AI is involved.
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/lib/ui/api'
import { flowChecks, understanding, type Ctx, type Finding } from '@/lib/domain/flowChecks'
import type { FlowGraph } from '@/lib/domain/types'

type Group = 'Understanding' | Finding['group']
type Q = { key: string, group: Group, text: string, f?: Finding }
type Done = { how: 'accepted' | 'asked' | 'confirmed' | 'fix', note?: string, at: number }
type Saved = { done: Record<string, Done>, clean: boolean, comments: { text: string, at: number }[] }
const KIND_OF: Record<string, string> = { control: 'control', report: 'report', ai_use: 'AI use', system: 'IT system', interface: 'interface', service_org: 'service organisation' }
const GROUPS: [Group, string, string][] = [['Understanding', 'Understanding', 'g-understanding'], ['Anomaly', 'Anomalies', 'g-anomaly'], ['Inventory record', 'Inventory records', 'g-inventory']]
const gcls = (g: Group) => GROUPS.find(x => x[0] === g)![2]

const Av = () => <span className="fr-av" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10.5l2.5 2.5L16 8" /></svg></span>

export function FlowReview ({ orgId, chartId, version, g, ctx, mapped, canEdit, canSubmit, waiting, busy, onLook, onEdit, onSubmit, draft = false }: {
  orgId: string, chartId: string, version: number, g: FlowGraph, ctx: (Ctx & { owner?: { id: string, name: string | null } | null }) | null, mapped: boolean,
  canEdit: boolean, canSubmit: boolean, waiting: string[], busy: boolean,
  onLook: (nodeId: string | null) => void, onEdit: () => void, onSubmit: (note: string) => void,
  /** Reviewing a draft before it is created: a fix is noted, and made on the chart once it exists. */
  draft?: boolean
}) {
  // Kept per flowchart version on this device, so a review can be picked up where it was left.
  const store = `fc-review-${chartId}-v${version}`
  const [s, setS] = useState<Saved>({ done: {}, clean: false, comments: [] })
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(store) ?? '{}'); setS({ done: v.done ?? {}, clean: !!v.clean, comments: v.comments ?? [] }) } catch { setS({ done: {}, clean: false, comments: [] }) } }, [store])
  const save = (n: Saved) => { setS(n); try { localStorage.setItem(store, JSON.stringify(n)) } catch { /* private mode */ } }
  const { done, clean, comments } = s

  const checks = useMemo(() => ctx ? flowChecks(g, ctx, { mapped, confirmed: clean }) : [], [g, ctx, mapped, clean])
  const qs: Q[] = useMemo(() => [{ key: 'understanding', group: 'Understanding' as const, text: understanding(g) },
    ...checks.flatMap(c => c.findings.map(f => ({ key: `${f.check}:${f.nodes.join(',')}:${f.text.length}`, group: f.group, text: f.text, f })))], [checks, g])
  // A fix noted on the draft is asked again on the chart, until the chart no longer raises it.
  const isDone = (k: string) => !!done[k] && (draft || done[k].how !== 'fix')
  const open = qs.filter(q => !isDone(q.key))
  const [at, setAt] = useState(0); const [why, setWhy] = useState(''); const [mode, setMode] = useState<'' | 'accept' | 'ask'>(''); const [err, setErr] = useState(''); const [sending, setSending] = useState(false)
  const [say, setSay] = useState('')
  const q = open[Math.min(at, open.length - 1)]
  useEffect(() => { onLook(q?.f?.nodes[0] ?? null) }, [q?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onLook(null), []) // eslint-disable-line react-hooks/exhaustive-deps
  // The conversation keeps its latest message in view.
  const end = useRef<HTMLDivElement | null>(null)
  useEffect(() => { const el = end.current?.parentElement; if (el) el.scrollTop = el.scrollHeight }, [q?.key, mode, comments.length, Object.keys(done).length])

  if (!ctx) return <aside className="card fr" aria-label="Review assistant"><p className="muted small">Running the checks…</p></aside>
  const passed = checks.filter(c => c.state === 'pass').length
  const owner = ctx.owner?.name ?? null
  // Who a question goes to and on which record: the record it is about, else the control on its step,
  // else the first RCM control on the flowchart.
  const firstControl = g.nodes.filter(n => n.kind === 'control').map(n => ctx.controls[String(n.ref ?? n.label).trim().toLowerCase()]).find(Boolean)
  const target = (f?: Finding) => f?.record ? { kind: f.record.kind, id: f.record.id } : f?.control ? { kind: 'control', id: f.control } : firstControl ? { kind: 'control', id: firstControl.id } : null
  const askTo = (f?: Finding) => ctx.owner?.id ?? (f?.control ? Object.values(ctx.controls).find(c => c?.id === f.control)?.owner_id : null) ?? null
  const mark = (how: Done['how'], note?: string) => { save({ ...s, done: { ...done, [q.key]: { how, note, at: Date.now() } } }); setWhy(''); setMode(''); setErr('') }

  const ask = async () => {
    const t = target(q.f); if (!t) return
    setSending(true); setErr('')
    try {
      await api(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: t.kind, about_id: t.id, asked_person_id: askTo(q.f),
        subject: 'Flowchart review question', body: [q.text, why.trim()].filter(Boolean).join('\n\n') } })
      mark('asked', why.trim() || undefined)
    } catch (e: any) { setErr(e.message) } finally { setSending(false) }
  }
  const comment = (e: React.FormEvent) => { e.preventDefault(); const t = say.trim(); if (!t) return; save({ ...s, comments: [...comments, { text: t.slice(0, 500), at: Date.now() }] }); setSay('') }

  const accepted = qs.filter(x => done[x.key]?.how === 'accepted'); const asked = qs.filter(x => done[x.key]?.how === 'asked')
  const note = [accepted.length ? 'Accepted as they are:\n' + accepted.map(x => `- ${x.text} Reason: ${done[x.key].note}`).join('\n') : '',
    asked.length ? 'Asked of the owner, awaiting an answer:\n' + asked.map(x => `- ${x.text}`).join('\n') : '',
    comments.length ? 'Comments from the creator:\n' + comments.map(c => `- ${c.text}`).join('\n') : ''].filter(Boolean).join('\n\n').slice(0, 2000)
  const t = q ? target(q.f) : null
  const count = (gr: Group) => ({ n: qs.filter(x => x.group === gr && isDone(x.key)).length, of: qs.filter(x => x.group === gr).length })
  // What has been answered, in the order it was answered, with the comments in between.
  const history = [...qs.filter(x => isDone(x.key)).map(x => ({ at: done[x.key].at ?? 0, q: x, c: null as null | string })), ...comments.map(c => ({ at: c.at, q: null as null | Q, c: c.text }))].sort((a, b) => a.at - b.at)
  const answer = (d: Done) => d.how === 'confirmed' ? 'Yes, it matches' : d.how === 'fix' ? 'I’ll fix it on the chart' : d.how === 'accepted' ? 'It is right as it is' : `I don’t know · ask ${owner ?? 'the owner'}`
  const ack = (d: Done, x: Q) => d.how === 'confirmed' ? 'Good: on to the details.' : d.how === 'fix' ? 'Noted. Once the draft is created, I’ll ask it again beside the chart, for you to fix there.' : d.how === 'accepted' ? `Recorded. The reviewer sees your reason: “${d.note}”`
    : `Asked on the ${KIND_OF[target(x.f)?.kind ?? 'control']}. It goes to the reviewer as open until it is answered.`

  return <aside className="card fr" aria-label="Review assistant">
    <div className="fr-top"><Av /><div><b>Review assistant</b><small>{q ? `Question ${qs.length - open.length + 1} of ${qs.length} · ${q.group}` : 'Review complete'}</small></div>
      {(Object.keys(done).length > 0 || comments.length > 0) && <button type="button" className="btn sm" onClick={() => { save({ ...s, done: {}, comments: [] }); setAt(0) }}>Start again</button>}</div>
    <div className="fr-prog" aria-label="Progress">{GROUPS.map(([gr, label, cls]) => { const c = count(gr)
      return <span key={gr} className={cls + (c.n === c.of ? ' done' : '') + (q?.group === gr ? ' on' : '')}><i>{c.n}/{c.of}</i>{label}</span> })}</div>

    <div className="fr-msgs" aria-live="polite">
      <div className="fr-bot"><Av /><div className="fr-bub">I’ve checked this draft against the RCM and the inventories: {passed} of {checks.length} checks pass. I have {qs.length} {qs.length === 1 ? 'question' : 'questions'} for you, one at a time, and I’ll outline on the chart the part each one is about.</div></div>
      {history.map((h, i) => h.c != null
        ? <div key={'c' + i} className="fr-turn"><span className="fr-me">{h.c}</span><span className="fr-ack">✓ Noted as a comment for the reviewer.</span></div>
        : <div key={h.q!.key} className="fr-turn">
          <div className="fr-bot"><Av /><div className="fr-bub"><span className={'fr-grp ' + gcls(h.q!.group)}>{h.q!.group}</span>{h.q!.text}</div></div>
          <span className={'fr-me' + (done[h.q!.key].how === 'asked' ? ' park' : '')}>{answer(done[h.q!.key])}</span>
          <span className={'fr-ack' + (done[h.q!.key].how === 'asked' ? ' park' : '')}>✓ {ack(done[h.q!.key], h.q!)}</span></div>)}

      {q ? <>
        <div className="fr-bot"><Av /><div className="fr-bub"><span className={'fr-grp ' + gcls(q.group)}>{q.group}</span>{q.text}
          {q.f?.nodes.length ? <span className="fr-src"><i aria-hidden="true" />Outlined on the chart as <b>Look here</b>.</span> : null}</div></div>
        {q.group === 'Understanding'
          ? <div className="fr-opts"><button type="button" className="fr-opt pri" onClick={() => mark('confirmed')}>Yes, it matches</button>{canEdit && <button type="button" className="fr-opt" onClick={draft ? () => mark('fix') : onEdit}>{draft ? 'No, I’ll change the chart' : 'No, change the chart'}</button>}</div>
          : mode === '' ? <div className="fr-opts">
            {canEdit && <button type="button" className="fr-opt pri" onClick={draft ? () => mark('fix') : onEdit}>{draft ? 'I’ll fix it on the chart' : 'Fix it on the chart'}</button>}
            <button type="button" className="fr-opt" onClick={() => setMode('accept')}>It is right as it is</button>
            <button type="button" className="fr-opt park" disabled={!t} title={t ? undefined : 'There is no record on the chart to ask on yet'} onClick={() => setMode('ask')}>I don’t know · ask {owner ?? 'the owner'}</button>
            {open.length > 1 && <button type="button" className="fr-opt later" onClick={() => setAt((at + 1) % open.length)}>Later</button>}</div>
          : <div className="fr-why">
            <label htmlFor="fr-why" className="small"><b>{mode === 'accept' ? 'Why is it right? The reviewer sees this.' : `Anything to add for ${owner ?? 'the owner'}? The question goes on the ${KIND_OF[t?.kind ?? 'control']}.`}</b></label>
            <textarea id="fr-why" rows={2} value={why} onChange={e => setWhy(e.target.value)} autoFocus />
            {err && <span className="small" style={{ color: 'var(--bad)' }}>{err}</span>}
            <div className="fr-opts"><button type="button" className="fr-opt pri" disabled={(mode === 'accept' && !why.trim()) || sending} onClick={() => mode === 'accept' ? mark('accepted', why.trim()) : ask()}>{mode === 'accept' ? 'Record the reason' : 'Send the question'}</button>
              <button type="button" className="fr-opt" onClick={() => { setMode(''); setWhy(''); setErr('') }}>Back</button></div></div>}
      </> : <>
        <div className="fr-bot"><Av /><div className="fr-bub"><span className="fr-grp g-done">All done</span>Every question is answered. {accepted.length || asked.length || comments.length
          ? `${accepted.length} accepted with a reason, ${asked.length} asked of the owner and ${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}: they go to the reviewer with the flowchart.` : 'Nothing was left open.'}</div></div>
        <div className="fr-opts">{draft ? <button type="button" className="fr-opt pri" disabled={busy} onClick={() => onSubmit(note)}>Create the draft flowchart →</button> : canSubmit ? <button type="button" className="fr-opt pri" disabled={busy} onClick={() => onSubmit(note)}>Send for review →</button>
          : waiting.length ? <span className="small">It can go for review once {waiting.join(', ')} {waiting.length === 1 ? 'has' : 'have'} signed off {waiting.length === 1 ? 'its lane' : 'their lanes'}.</span> : null}</div>
      </>}
      <div ref={end} />
    </div>

    {draft && qs.some(x => done[x.key]?.how === 'fix') && <div className="fr-park fix"><span>To fix on the chart · {qs.filter(x => done[x.key]?.how === 'fix').length}</span>{qs.filter(x => done[x.key]?.how === 'fix').map(x => <small key={x.key}>{x.text}</small>)}</div>}
    {asked.length > 0 && <div className="fr-park"><span>Asked of the owner · {asked.length}</span>{asked.map(x => <small key={x.key}>{x.text}</small>)}</div>}
    {canEdit && <label className="fr-clean"><input type="checkbox" checked={clean} onChange={e => save({ ...s, clean: e.target.checked })} /> I have checked the sources: no personal or sensitive data</label>}
    <form className="fr-say" onSubmit={comment}><label htmlFor="fr-say" className="sr-only">Add a comment for the reviewer</label>
      <input id="fr-say" value={say} onChange={e => setSay(e.target.value)} placeholder="Add a comment for the reviewer…" maxLength={500} />
      <button type="submit" aria-label="Add the comment" disabled={!say.trim()}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button></form>
    <details className="fr-checks-d"><summary>The ten checks · {passed} of {checks.length} pass</summary>
      <ol className="fr-checks">{checks.map(c => <li key={c.id} className={c.state}>
        <span className="fr-mk" aria-hidden="true">{c.state === 'pass' ? '✓' : c.state === 'confirm' ? '?' : '!'}</span>
        <span>{c.label}{c.state === 'fail' && <small>{c.findings.length} to look at</small>}</span></li>)}</ol></details>
    <p className="fr-foot">Each question comes from a rule. Nothing is decided for you, and no AI is used.</p>
  </aside>
}
