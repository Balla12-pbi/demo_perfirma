'use client'
// Building a control's workflow as a conversation with whoever prepares it. The steps are
// drafted from the company's documents (with AI when it is switched on), each gets its own
// time and kind, a report gets its completeness check, and a threshold that does not match
// the owner's confirmation is raised. The review shows the workflow exactly as it will read.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { effort, stepsFromAi, stepsFromText, TASK_CATEGORIES, type Content } from '@/lib/domain/controlWorkflow'
import { counts, type GAnswers, type GQ } from '@/lib/domain/guided'
import { confirmedEachPeriod, suggestLeaveOut } from '@/lib/domain/execution'
import { checkedDeps, checks, DEP_ASK, withRecord, type OnRecord, RELIES_ON, type ReliesKind, depLabel, docMatches, IPE_NOTE, isAddedIpe, PARTS, questions, suggestGuides, toContent, withIpe, type DepAnswer, type ReportAnswer, type WfData } from '@/lib/domain/workflowGuided'
import { EvidenceShot, FileDrop } from './FileDrop'
import { GuideSection } from './ControlWorkflowGuide'
import { Guided, Mark, PersonPick, type Stage } from './Guided'

type Step = Content['steps'][number]
const KIND: Record<string, string> = { video: 'Video', flowchart: 'Flowchart', narrative: 'Narrative', sop: 'SOP', transcript: 'Transcript', interview: 'Interview', other: 'Other' }

export function WorkflowGuided ({ orgId, controlId }: { orgId: string, controlId: string }) {
  const url = `/api/orgs/${orgId}/workflows/${controlId}`
  const [raw, setRaw] = useState<any>(null); const [err, setErr] = useState('')
  const [drafted, setDrafted] = useState<Step[] | null>(null)
  const [busy, setBusy] = useState(false); const [agree, setAgree] = useState(false); const [sent, setSent] = useState(false)
  const load = useCallback(() => api(url).then(setRaw).catch(e => setErr(e.message)), [url])
  useEffect(() => { load() }, [load])

  const d: WfData | null = useMemo(() => raw && ({ control: raw.control, content: raw.content, documents: raw.documents ?? [], people: raw.people ?? [], me: raw.me ?? null,
    reviewer_person_id: raw.workflow?.reviewer_person_id ?? null, reports: raw.reports ?? [], place: raw.place ?? null, dependencies: raw.dependencies ?? [],
    // GuideMate's guides for this control, as links that open from the workflow.
    guides: suggestGuides(raw.control, raw.dependencies ?? [], raw.content.steps).map(g => ({ url: `${typeof window === 'undefined' ? '' : window.location.origin}/app/${orgId}${g.path}`, title: g.title, why: g.why })) }), [raw, orgId])
  const qs = useMemo(() => d ? questions(d, drafted) : [], [d, drafted])

  if (err && !raw) return <div className="notice bad">{err}</div>
  if (!d || !raw) return <p className="muted">Loading the workflow…</p>
  const ctl = raw.control
  if (!raw.can_edit) return <div className="notice">Only people who can edit can build the workflow. <Link href={`/app/${orgId}/workflow/${controlId}`}>See the workflow</Link></div>
  const status = raw.workflow?.status as string | undefined
  const stages: Stage[] = [
    { title: 'Drafted', sub: d.documents.length ? `From ${d.documents.length} document${d.documents.length === 1 ? '' : 's'} and the RCM` : 'From the RCM', state: 'done' },
    { title: 'Owner confirmed the control', sub: ctl.confirmed_at ? `${ctl.owner ?? 'The owner'}, ${new Date(ctl.confirmed_at).toLocaleDateString('en-GB')}` : 'Not yet', state: ctl.confirmed_at ? 'done' : '' },
    { title: 'Built by you', sub: d.me?.name ?? 'The preparer', state: sent || status === 'in_review' || status === 'approved' ? 'done' : 'now' },
    { title: 'Approved', sub: status === 'approved' ? 'Live for anyone to follow' : 'By someone other than you', state: status === 'approved' ? 'done' : sent || status === 'in_review' ? 'now' : '' }
  ]

  // Part 1: which documents to draft from, adding one if needed.
  const docsPicker = (q: GQ, a: GAnswers, answer: (v: unknown) => void) => <DocsPick key={q.id} orgId={orgId} controlId={controlId} docs={d.documents} control={ctl} refs={raw.refs ?? []} ai={!!raw.ai_drafting} hasSteps={d.content.steps.length > 0 && !d.content.example}
    onAdded={load} onDrafted={(ids, steps) => { setDrafted(steps); answer(steps ? { ids, steps: steps.length } : null) }} />
  const custom = (q: GQ, a: GAnswers, answer: (v: unknown) => void) => q.id === 'docs' ? docsPicker(q, a, answer)
    : q.id === 'steps' ? <StepsEditor key={q.id} orgId={orgId} controlId={controlId} ai={!!raw.ai_drafting} initial={(a.steps?.v as Step[] | undefined) ?? (q.prefill as Step[])} onDone={answer} />
    : q.id === 'report' ? <ReportForm key={q.id} reports={d.reports ?? []} onRecord={raw.on_record ?? {}} steps={(a.steps?.v as Step[] | undefined) ?? d.content.steps} value={a.report?.v as ReportAnswer | undefined} onDone={answer} />
    : q.id.startsWith('dep:') ? (() => { const x = checkedDeps(d).find(y => y.q === q.id)!; const before = d.content.checked.find(k => k.kind === x.kind && k.target_id === x.target_id)
      return <DependencyForm key={q.id} dep={x} rec={raw.on_record?.[x.target_id] ?? null} steps={(a.steps?.v as Step[] | undefined) ?? d.content.steps} value={(a[q.id]?.v as DepAnswer | undefined) ?? (before ? { ...before } : undefined)} onDone={answer} /> })()
    : q.id === 'more' ? <ReliesOn key={q.id} orgId={orgId} controlId={controlId} value={(a.more?.v as string[] | undefined) ?? []} onAdded={load} onDone={answer} />
    : q.id === 'reviewer' ? <PersonPick key={q.id} people={d.people} suggested={q.prefill as string | undefined} value={a.reviewer?.v as string | undefined} exclude={d.me?.id} onPick={answer} /> : null

  const summary = (a: GAnswers) => {
    const row = (label: string, q: string) => ({ label, value: a[q] && !a[q].skipped ? a[q].l : '', q })
    return [
      { title: 'Why it exists', rows: [row('Why', a.whyText ? 'whyText' : 'why'), row('In plain terms', 'plain'), row('Just before it', 'before'), row('What follows it', 'after')] },
      { title: 'Before you start', rows: [row('Access', 'access'), row('Guides', 'guides'), row('Company policy', 'policy'), row('Template', a.templateLink ? 'templateLink' : 'template'), row('Good example', 'good'), row('Example link', 'goodLink')].filter(r => qs.some(q => q.id === r.q)) },
      { title: 'The steps', rows: [row('Drafted from', 'docs'), row('Steps', 'steps'), ...(qs.some(q => q.id === 'report') ? [row('Report', 'report')] : []), ...checkedDeps(d).map(x => row(depLabel(x), x.q)), row('Anything else', 'more'), ...(qs.some(q => q.id === 'clash') ? [row('Threshold', a.clashOther ? 'clashOther' : 'clash')] : []), row('Reviewer', 'reviewer')] },
      { title: 'If something’s wrong', rows: [{ label: 'What to do', value: a.problem && !a.problem.skipped ? `${a.problem.l.split('\n').filter(Boolean).length} lines` : '', q: 'problem' }] },
      { title: 'Evidence', rows: [row('To keep', 'evidence'), ...(qs.some(q => q.id === 'ipe') ? [row('Report completeness', 'ipe')] : []), row('Folder', 'folder')] }
    ]
  }

  async function send (a: GAnswers) {
    const { content, reviewer, report, records } = toContent(d!, qs, a)
    setBusy(true); setErr('')
    try {
      await api(url, { method: 'PUT', json: { content, reviewer_person_id: reviewer } })
      // The report's own record takes its parameters, key fields and extraction, so the two agree. Someone who may not change the report leaves it as it is.
      if (report) {
        // Key fields are added to the report's own list, which keeps each field's description, source and use: none is replaced.
        const values: Record<string, unknown> = { ...report.values }
        const given = (values.data_fields as { field: string, key: boolean }[] | undefined) ?? []
        if (given.length) {
          const cur = await api(`/api/orgs/${orgId}/r/reports/${report.id}`).then(r => r.row?.data_fields).catch(() => null)
          if (Array.isArray(cur)) { const same = (f: any, g: { field: string }) => String(f?.field ?? '').trim().toLowerCase() === g.field.trim().toLowerCase()
            values.data_fields = [...cur.map((f: any) => given.some(g => same(f, g)) ? { ...f, key: true } : f), ...given.filter(g => !cur.some((f: any) => same(f, g)))] }
        }
        await api(`/api/orgs/${orgId}/r/reports/${report.id}`, { method: 'PATCH', json: values }).catch(() => null)
      }
      // Each AI use, interface and BOT checked: blanks on its record are filled and key fields added; nothing is replaced.
      for (const r of records) {
        const cur = await api(`/api/orgs/${orgId}/r/${r.resource}/${r.id}`).then(x => x.row).catch(() => null)
        if (!cur) continue
        const values: Record<string, unknown> = Object.fromEntries(Object.entries(r.blanks).filter(([k]) => !String(cur[k] ?? '').trim()))
        if (r.fields.length) { const have = Array.isArray(cur.data_fields) ? cur.data_fields : []
          const add = r.fields.filter(f => !have.some((h: any) => String(h?.field ?? '').trim().toLowerCase() === f.toLowerCase()))
          if (add.length) values.data_fields = [...have, ...add.map(field => ({ field, key: true }))] }
        if (Object.keys(values).length) await api(`/api/orgs/${orgId}/r/${r.resource}/${r.id}`, { method: 'PATCH', json: values }).catch(() => null)
      }
      const fresh = await api(url)
      const wf = fresh.workflow
      if (wf && (fresh.actions ?? []).some((x: any) => x.action === 'submit')) await api(`/api/orgs/${orgId}/r/control-workflows/${wf.id}/transition`, { method: 'POST', json: { action: 'submit' } })
      setRaw(await api(url)); setSent(true)
    } catch (e: any) { setErr(e.body?.fields ? 'Some values are not valid: links start with https://.' : e.message) } finally { setBusy(false) }
  }

  const review = (a: GAnswers, goTo: (id: string) => void) => {
    const { content, reviewer } = toContent(d, qs, a)
    const preview = { ...raw, content, effort: effort(content.steps, ctl.frequency) }
    const n = counts(qs, a); const ck = checks(d, a)
    const who = d.people.find(p => p.id === reviewer)?.name ?? 'the reviewer'
    return <section className="stack" aria-label="Review">
      <ExecChoice orgId={orgId} ctl={ctl} can={!!raw.can_approve || (!!d.me && d.me.id === ctl.owner_person_id)} onSaved={load} />
      <div className="card stack">
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}><Mark /><div className="stack" style={{ gap: 4 }}><h2 style={{ margin: 0 }}>That’s the workflow. Here’s how it reads.</h2>
          <span className="muted">Read it as someone covering for you would. Change anything that isn’t right, then send it to {who} to review.</span></div></div>
        <div className="row" style={{ gap: 6 }}><span className="oc-pill confirmed">{n.confirmed} confirmed</span><span className="oc-pill changed">{n.changed} changed</span><span className="oc-pill draft">{n.draft} drafts kept</span><span className="oc-pill added">{n.added} added by you</span></div>
        {ck.length ? ck.map(x => <div key={x.title} className="notice warn small row" style={{ justifyContent: 'space-between' }}><span><b>{x.title}.</b> {x.text}</span><button type="button" className="oc-lnk" onClick={() => goTo(x.q)}>Look again</button></div>)
          : <div className="notice good small">Nothing that doesn’t add up: the steps, the owner’s answers and the evidence agree.</div>}
      </div>
      <GuideSection orgId={orgId} controlId={controlId} d={preview} part="why" onStep={() => goTo('steps')} onEdit={() => goTo('whyText' in a ? 'whyText' : 'why')} />
      <GuideSection orgId={orgId} controlId={controlId} d={preview} part="need" onStep={() => goTo('steps')} onEdit={p => goTo(p === 'evidence' ? 'evidence' : 'access' in a ? 'access' : 'template')} />
      <GuideSection orgId={orgId} controlId={controlId} d={preview} part="how" onStep={() => goTo('steps')} onEdit={p => goTo(p === 'problem' ? 'problem' : 'steps')} />
      {err && <div className="notice bad">{err}</div>}
      <section className="card row" style={{ justifyContent: 'space-between' }}>
        <label className="row" style={{ gap: 10, alignItems: 'flex-start', maxWidth: 620 }}><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} style={{ width: 'auto', marginTop: 3 }} />
          <span>I prepare this control, and these steps are how it’s really done.</span></label>
        <button type="button" className="btn primary" disabled={!agree || busy || !reviewer} onClick={() => send(a)}>{busy ? 'Sending…' : `Send to ${who} to review`}</button></section>
    </section>
  }

  const done = sent ? <section className="card stack" style={{ alignItems: 'flex-start' }}><h2 style={{ margin: 0 }}>Sent to {raw.workflow?.reviewer ?? 'the reviewer'}</h2>
    <p style={{ margin: 0 }}>The workflow for {ctl.control_ref} is with them to review. You’ll be told if anything is sent back.</p>
    <span className="row" style={{ gap: 8 }}><Link className="btn primary" href={`/app/${orgId}/workflow/${controlId}#overview`}>See the workflow</Link><Link className="btn" href={`/app/${orgId}/workflow/${controlId}#build`}>Draft a flowchart from it</Link></span></section> : undefined

  return <Guided storeKey={`perfirma:workflow-guided:${controlId}`} eyebrow={`Control workflow · ${ctl.control_ref}${ctl.key_control ? ' · Key control' : ''}`} title={ctl.name}
    back={<Link href={`/app/${orgId}/workflow/${controlId}#build`}>← Build and sign off</Link>} stages={stages} parts={[...PARTS]} qs={qs}
    intro={<>
      <div className="oc-bot"><Mark /><div className="oc-bubble">{d.me ? `Hi ${d.me.name.split(' ')[0]}. ` : ''}You’re writing down how {ctl.control_ref} is really done. Perfirma has drafted what it could from the documents, the RCM{ctl.confirmed_at ? ` and ${ctl.owner ?? 'the owner'}’s confirmation` : ''}.</div></div>
      <div className="oc-bot"><Mark /><div className="oc-bubble">Most answers are one tap, and you’ll see the whole workflow before it goes for review.</div></div>
      <div className="oc-card"><span className="oc-eyebrow">{[ctl.control_ref, ctl.process, ctl.frequency?.replace(/_/g, ' ')].filter(Boolean).join(' · ')}</span><b>{ctl.name}</b>{ctl.description && <p>{ctl.description}</p>}</div></>}
    custom={custom} summary={summary} review={review} done={done}
    know={<><b>Good to know</b><span>Your answers are kept on this device as you go, so you can stop and come back.</span><span>Each answer says where it came from. The reviewer sees which drafts you kept.</span></>} />
}

// Part 1: the documents to draft from. A new one is checked for sensitive data as it goes up.
function DocsPick ({ orgId, controlId, docs, control, refs, ai, hasSteps, onAdded, onDrafted }: { orgId: string, controlId: string, docs: WfData['documents'], control: { control_ref: string, name: string, description: string | null }, refs: string[], ai: boolean, hasSteps: boolean,
  onAdded: () => void, onDrafted: (ids: string[], steps: Step[] | null) => void }) {
  // A document that looks like it is about another control, found before any question is asked from it.
  const [wrong, setWrong] = useState<{ id: string, title: string, why: string }[] | null>(null)
  const [sel, setSel] = useState<string[]>(docs.map(x => x.id)); const [adding, setAdding] = useState(!docs.length); const [busy, setBusy] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { setSel(s => [...new Set([...s, ...docs.map(x => x.id).filter(id => !s.includes(id))])]) }, [docs])
  const base = `/api/orgs/${orgId}/workflows/${controlId}`
  async function draft (anyway = false) {
    setErr(''); setBusy(anyway ? 'Drafting…' : 'Checking the documents are about this control…')
    try {
      if (!anyway) {
        const off: { id: string, title: string, why: string }[] = []
        for (const id of sel) { let text = ''; try { text = (await api(`${base}/documents/text`, { method: 'POST', json: { document_id: id } })).text ?? '' } catch { /* a link or a scan: nothing to check */ }
          const m = text.trim().length > 80 ? docMatches(text, control, refs) : { ok: true as const }; if (!m.ok) off.push({ id, title: docs.find(x => x.id === id)?.title ?? 'A document', why: m.why }) }
        if (off.length) { setWrong(off); return }
        setBusy('Drafting…')
      }
      setWrong(null)
      let steps: Step[] = []
      if (ai) {
        // Each document drafted with AI; the fullest draft is kept, as documents usually describe the same steps.
        for (const id of sel) { const r = await api(`${base}/ai-draft`, { method: 'POST', json: { document_id: id } }); const s = stepsFromAi(r.steps); if (s.length > steps.length) steps = s }
      } else {
        const texts: string[] = []
        for (const id of sel) { try { texts.push((await api(`${base}/documents/text`, { method: 'POST', json: { document_id: id } })).text) } catch { /* a link or a PDF without AI */ } }
        steps = stepsFromText(texts.join('\n'))
      }
      if (!steps.length) { setErr('No steps could be drafted from those documents. Add a procedure with numbered steps, or keep the current steps.'); return }
      onDrafted(sel, withIpe(steps))
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }
  async function add (file: { path: string, name: string, size: number, mime: string, cleared: true }) {
    setErr('')
    try { await api(`${base}/documents`, { method: 'POST', json: { kind: 'sop', title: file.name.replace(/\.[^.]+$/, ''), url: null, body: null, file } }); setAdding(false); onAdded() } catch (e: any) { setErr(e.message) }
  }
  return <div className="stack" style={{ gap: 10 }}>
    {docs.length > 0 && <div role="group" aria-label="Documents" className="oc-opts">{docs.map(x => { const on = sel.includes(x.id)
      return <button key={x.id} type="button" aria-pressed={on} className={'oc-opt' + (on ? ' on' : '')} onClick={() => setSel(on ? sel.filter(y => y !== x.id) : [...sel, x.id])}>
        <span className={'oc-box' + (on ? ' on' : '')}>{on ? '✓' : ''}</span><span className="oc-ol"><span className="oc-oll">{x.title}</span><span className="oc-os">{KIND[x.kind] ?? 'Document'} · checked for sensitive data when it was added</span></span></button> })}</div>}
    {adding ? <div className="card stack" style={{ padding: 12 }}><FileDrop orgId={orgId} folder={`documents/${controlId}`} label="Add a procedure, narrative or walkthrough notes (checked for sensitive data before it is kept)" onUploaded={add} />
      {docs.length > 0 && <div><button type="button" className="btn sm" onClick={() => setAdding(false)}>Cancel</button></div>}</div>
      : <div><button type="button" className="btn sm" onClick={() => setAdding(true)}>+ Add another document</button></div>}
    {err && <div className="notice bad small">{err}</div>}
    {wrong && <div className="notice warn small stack" style={{ gap: 6 }} role="alert"><b>{wrong.length === 1 ? 'This document' : 'These documents'} may not be about {control.control_ref}, {control.name}</b>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{wrong.map(w => <li key={w.id}><b>{w.title}</b>: {w.why}</li>)}</ul>
      <span>Check you uploaded the right narrative before any question is asked from it.</span>
      <span className="row" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => { setSel(s => s.filter(id => !wrong.some(w => w.id === id))); setWrong(null) }}>Leave {wrong.length === 1 ? 'it' : 'them'} out</button>
        <button type="button" className="btn sm" onClick={() => setAdding(true)}>Add the right one</button><button type="button" className="btn sm" onClick={() => draft(true)}>It is the right one: draft from it</button></span></div>}
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="small muted">{ai ? 'Drafted with AI from the text only. You check every step next.' : 'Drafted from numbered or bulleted steps in the text. You check every step next.'}</span>
      <span className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" disabled={!!busy} onClick={() => onDrafted([], null)}>{hasSteps ? 'Keep the current steps' : 'Start from the RCM'}</button>
        <button type="button" className="btn primary" disabled={!sel.length || !!busy} onClick={() => draft()}>{busy || `Draft the steps from ${sel.length === 1 ? 'it' : `these ${sel.length}`}`}</button></span></div>
  </div>
}

// Part 4: each step on its own row, with who, how long and what kind. Numbers follow the order.
function StepsEditor ({ orgId, controlId, ai, initial, onDone }: { orgId: string, controlId: string, ai: boolean, initial: Step[], onDone: (s: Step[]) => void }) {
  const [s, setS] = useState<Step[]>(() => initial.map(x => ({ ...x })))
  const [open, setOpen] = useState<number | null>(null)
  const lines = (t: string) => t.split('\n').map(x => x.trim()).filter(Boolean)
  const set = (i: number, patch: Partial<Step>) => setS(xs => xs.map((x, j) => j === i ? { ...x, ...patch } : x))
  const move = (i: number, by: number) => setS(xs => { const y = [...xs]; const [x] = y.splice(i, 1); y.splice(i + by, 0, x); return y })
  const blank = (): Step => ({ ...initial[0], title: '', summary: '', details: '', todo: [], if_fails: [], report: null, report_id: null, role: 'preparer', minutes: 5, category: '', kind: '', where: null, evidence_needed: '', annotation: '', estimate_note: '', actual_minutes: null, why: '', mistake: '', example: { caption: '', link: null } })
  const total = (r: boolean) => s.filter(x => (x.role === 'reviewer') === r).reduce((n, x) => n + (Number(x.minutes) || 0), 0)
  const kept = s.filter(x => x.title.trim())
  return <div className="stack" style={{ gap: 8 }}>
    <ol className="stack" style={{ gap: 8, margin: 0, padding: 0, listStyle: 'none', maxHeight: '48vh', overflow: 'auto' }}>{s.map((x, i) => <li key={i} className="card stack" style={{ padding: 10, gap: 6, ...(isAddedIpe(x) ? { borderColor: 'var(--steel-2)', background: 'var(--steel-bg)' } : {}) }}>
      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><b style={{ width: 22 }}>{i + 1}.</b>
        <input aria-label={`Step ${i + 1}`} value={x.title} placeholder="What is done in this step" onChange={e => set(i, { title: e.target.value.slice(0, 120) })} style={{ flex: 1 }} />
        <button type="button" className="btn sm" disabled={!i} aria-label={`Move step ${i + 1} up`} onClick={() => move(i, -1)}>↑</button>
        <button type="button" className="btn sm" disabled={i === s.length - 1} aria-label={`Move step ${i + 1} down`} onClick={() => move(i, 1)}>↓</button>
        <button type="button" className="btn sm" aria-label={`Remove step ${i + 1}`} onClick={() => setS(xs => xs.filter((_, j) => j !== i))}>×</button></div>
      {isAddedIpe(x) && <span className="small" style={{ color: 'var(--steel-ink)' }}>{IPE_NOTE} Remove it only if another step does this.</span>}
      <div className="row small" style={{ gap: 6, paddingLeft: 28 }}>
        <select aria-label={`Who does step ${i + 1}`} value={x.role} onChange={e => set(i, { role: e.target.value as Step['role'] })} style={{ width: 120 }}><option value="preparer">Preparer</option><option value="reviewer">Reviewer</option></select>
        <label className="row" style={{ gap: 4 }}><input type="number" min={0} max={1440} aria-label={`Minutes for step ${i + 1}`} value={x.minutes} onChange={e => set(i, { minutes: Math.max(0, Math.min(1440, Math.round(Number(e.target.value) || 0))) })} style={{ width: 70 }} /> min</label>
        <select aria-label={`Kind of step ${i + 1}`} value={x.category} onChange={e => set(i, { category: e.target.value })} style={{ maxWidth: 260 }}><option value="">Kind of step…</option>{TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
      <div className="row" style={{ paddingLeft: 28, gap: 14 }}><button type="button" className="oc-lnk" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'Hide the details' : `What to do, warnings and a screenshot${x.todo.length ? ` (${x.todo.length} sub-steps)` : ''}`}</button>
        <button type="button" className="oc-lnk" onClick={() => setS(xs => [...xs.slice(0, i + 1), blank(), ...xs.slice(i + 1)])}>+ Insert a step below</button></div>
      {open === i && <div className="stack" style={{ paddingLeft: 28, gap: 8 }}>
        <label className="field small">What to do<span className="muted small">The sub-steps, one per line, as the preparer reads them in How to perform it</span>
          <textarea rows={4} value={x.todo.join('\n')} onChange={e => set(i, { todo: e.target.value.split('\n').slice(0, 20) })} onBlur={e => set(i, { todo: lines(e.target.value) })} /></label>
        <label className="field small">Watch out<span className="muted small">The warning shown on the step: the mistake people make</span>
          <textarea rows={2} value={x.mistake} maxLength={400} onChange={e => set(i, { mistake: e.target.value })} /></label>
        <label className="field small">If a check fails<span className="muted small">One per line; leave empty if the step has no check</span>
          <textarea rows={2} value={x.if_fails.join('\n')} onChange={e => set(i, { if_fails: e.target.value.split('\n').slice(0, 20) })} onBlur={e => set(i, { if_fails: lines(e.target.value) })} /></label>
        <label className="field small">Evidence this step needs<input value={x.evidence_needed} maxLength={400} onChange={e => set(i, { evidence_needed: e.target.value })} placeholder="For example, the report with its parameters showing" /></label>
        <div className="small"><b>What good evidence looks like</b>{x.example.link?.url ? <span className="muted"> · a screenshot is attached. <a href={x.example.link.url} target="_blank" rel="noopener noreferrer">See it ↗</a></span> : <span className="muted"> · add a screenshot: sensitive details can be blurred before it is kept</span>}</div>
        <EvidenceShot orgId={orgId} controlId={controlId} stepNo={i + 1} ai={ai} onSaved={async url => set(i, { example: { ...x.example, link: { label: 'Evidence example', url } } })} />
      </div>}
    </li>)}</ol>
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <button type="button" className="btn" onClick={() => setS(xs => [...xs, blank()])}>+ Add a step</button>
      <span className="small muted">{kept.length} steps · preparer {total(false)} min · reviewer {total(true)} min</span>
      <button type="button" className="btn primary" disabled={!kept.length} onClick={() => onDone(kept.map(x => ({ ...x, todo: lines(x.todo.join('\n')), if_fails: lines(x.if_fails.join('\n')) })))}>These are the steps</button></div>
  </div>
}

// One AI use, interface or BOT the control relies on: which step uses it, how, its key fields, and for AI
// the version relied on and how it was validated. Approving the workflow confirms it for the owner.
function DependencyForm ({ dep, rec, steps, value, onDone }: { dep: { kind: string, ref: string, name: string, label: string, how_used: string | null }, rec: OnRecord | null, steps: Step[], value?: DepAnswer, onDone: (v: DepAnswer) => void }) {
  // What its record already holds (from the upload or IT) is shown to confirm or correct, not asked again.
  const [r, setR] = useState<DepAnswer>(() => value ?? { step: null, how_used: dep.how_used ?? '', fields: rec?.fields ?? [], check: '', version: rec?.version ?? '', validation: rec?.validation ?? '' })
  const [fieldsT, setFieldsT] = useState(r.fields.join(', '))
  const ask = DEP_ASK[dep.kind]
  return <div className="stack" style={{ gap: 10 }}>
    <span className="small muted">{depLabel(dep)}</span>
    {!value && rec && <div className="notice small">Filled in from its record in the inventory: confirm it or correct it.</div>}
    <label className="field small">Which step uses it?<select value={r.step ?? ''} onChange={e => setR({ ...r, step: e.target.value === '' ? null : +e.target.value })}>
      <option value="">More than one, or none in particular</option>{steps.map((s, i) => <option key={i} value={i}>Step {i + 1}: {s.title}</option>)}</select></label>
    <label className="field small">How the control uses it<textarea rows={2} maxLength={2000} value={r.how_used} placeholder="For example: it posts the bank statement lines that the step matches to open invoices" onChange={e => setR({ ...r, how_used: e.target.value })} /></label>
    {dep.kind !== 'bot' && <label className="field small">The key fields the control relies on<span className="muted small">Comma separated</span><input value={fieldsT} placeholder="For example: customer, amount, value date" onChange={e => setFieldsT(e.target.value)} /></label>}
    {dep.kind === 'ai_use' && <>
      <label className="field small">The version relied on (model, prompt or configuration)<input value={r.version} maxLength={200} placeholder="For example: v2.3, approved prompt of 1 October" onChange={e => setR({ ...r, version: e.target.value })} /></label>
      <label className="field small">How it was validated<textarea rows={2} maxLength={2000} value={r.validation} placeholder="For example: tested on three months of credit notes against the reviewer's own decisions" onChange={e => setR({ ...r, validation: e.target.value })} /></label></>}
    <label className="field small">{ask.check}<textarea rows={2} maxLength={1000} value={r.check} placeholder={ask.checkHint} onChange={e => setR({ ...r, check: e.target.value })} /></label>
    <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn primary" onClick={() => onDone({ ...r, how_used: r.how_used.trim(), check: r.check.trim(), version: r.version.trim(), validation: r.validation.trim(), fields: fieldsT.split(',').map(x => x.trim()).filter(Boolean).slice(0, 30) })}>That’s right</button></div>
  </div>
}

// The report the steps run: which one it is, how it is run and how it is extracted. It updates the report's record too.
function ReportForm ({ reports, onRecord, steps, value, onDone }: { reports: { id: string, ref: string, name: string }[], onRecord: Record<string, OnRecord>, steps: Step[], value?: ReportAnswer, onDone: (v: ReportAnswer) => void }) {
  const st = steps.find(x => x.category === 'Report extraction' || !!x.report || !!x.report_id) ?? steps.find(x => /report/i.test(x.title))
  const tri = (t: string) => /not extracted to pdf|no total|no row count/i.test(t) ? false : null
  // The report's record (from the upload or IT) fills what the steps leave blank, to confirm or correct.
  const fromRec = (a: ReportAnswer) => withRecord(a, a.report_id ? onRecord[a.report_id] : null)
  const [r, setR] = useState<ReportAnswer>(() => value ?? fromRec({ report_id: st?.report_id ?? null, technical_name: st?.report?.technical_name ?? '', parameters: st?.report?.parameters ?? st?.report?.date_range ?? '', fields: st?.report?.fields ?? [],
    pdf: /extracted to pdf/i.test(st?.report?.extract ?? '') && !/not extracted/i.test(st?.report?.extract ?? '') ? true : tri(st?.report?.extract ?? ''), total: /total amount visible/i.test(st?.report?.extract ?? '') ? true : null, count: /row count visible/i.test(st?.report?.extract ?? '') ? true : null }))
  const [fieldsT, setFieldsT] = useState(r.fields.join(', '))
  const yn = (k: 'pdf' | 'total' | 'count', label: string) => <div className="row small" style={{ gap: 8 }} role="group" aria-label={label}><span style={{ minWidth: 260 }}>{label}</span>
    {([[true, 'Yes'], [false, 'No'], [null, 'Not sure']] as const).map(([v, l]) => <button key={l} type="button" className={'btn sm' + (r[k] === v ? ' primary' : '')} aria-pressed={r[k] === v} onClick={() => setR({ ...r, [k]: v })}>{l}</button>)}</div>
  return <div className="stack" style={{ gap: 10 }}>
    {st && <span className="small muted">For step {steps.indexOf(st) + 1}: {st.title}</span>}
    {r.report_id && onRecord[r.report_id] && <div className="notice small">What its record in the inventory holds is filled in: confirm it or correct it.</div>}
    <label className="field small">Which report is it?<select value={r.report_id ?? ''} onChange={e => { const n = fromRec({ ...r, report_id: e.target.value || null, fields: fieldsT.split(',').map(x => x.trim()).filter(Boolean) }); setR(n); setFieldsT(n.fields.join(', ')) }}><option value="">Not in the inventory yet</option>{reports.map(x => <option key={x.id} value={x.id}>{x.ref} · {x.name}</option>)}</select></label>
    <label className="field small">Its technical name in the system<input value={r.technical_name} maxLength={120} placeholder="For example, FBL5N or a saved layout name" onChange={e => setR({ ...r, technical_name: e.target.value })} /></label>
    <label className="field small">The parameters you run it with<textarea rows={2} maxLength={400} value={r.parameters} placeholder="For example: company code 1000, posting date to the period end, all customer accounts, open items only" onChange={e => setR({ ...r, parameters: e.target.value })} /></label>
    <label className="field small">The key fields the control relies on<span className="muted small">Comma separated</span><input value={fieldsT} placeholder="For example: customer, document date, amount, due date" onChange={e => setFieldsT(e.target.value)} /></label>
    {yn('pdf', 'Can it be extracted to PDF?')}{yn('total', 'Is the total amount visible on screen?')}{yn('count', 'Is the row count visible on screen?')}
    <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn primary" onClick={() => onDone({ ...r, technical_name: r.technical_name.trim(), parameters: r.parameters.trim(), fields: fieldsT.split(',').map(x => x.trim()).filter(Boolean).slice(0, 30) })}>That’s the report</button></div>
  </div>
}

// Something the control relies on that is not listed: found by its ID or added as a draft, and linked as
// suggested. An AI use, interface or BOT then gets its own question above, once the workflow reloads.
function ReliesOn ({ orgId, controlId, value, onAdded, onDone }: { orgId: string, controlId: string, value: string[], onAdded: () => void, onDone: (v: string[]) => void }) {
  const [kind, setKind] = useState<ReliesKind>('ai_use'); const [ref, setRef] = useState(''); const [name, setName] = useState(''); const [how, setHow] = useState('')
  const [added, setAdded] = useState<string[]>(value); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  async function add () {
    setBusy(true); setErr('')
    try { const r = await api(`/api/orgs/${orgId}/workflows/${controlId}/relies-on`, { method: 'POST', json: { kind, ref, name, how_used: how || undefined } })
      setAdded(x => [...x, `${RELIES_ON[kind].label}: ${r.record.ref} ${r.record.name}${r.added ? ' (added as a draft)' : ''}`]); setRef(''); setName(''); setHow(''); onAdded()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <div className="stack" style={{ gap: 8 }}>
    {added.length > 0 && <ul className="small" style={{ margin: 0 }}>{added.map(x => <li key={x}>{x}</li>)}</ul>}
    <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
      <label className="field small">What<select value={kind} onChange={e => setKind(e.target.value as ReliesKind)}>{(Object.keys(RELIES_ON) as ReliesKind[]).map(k => <option key={k} value={k}>{RELIES_ON[k].label}</option>)}</select></label>
      <label className="field small">Its ID<input value={ref} maxLength={50} onChange={e => setRef(e.target.value)} placeholder="For example, AI-07" /></label>
      <label className="field small" style={{ flex: 1 }}>Its name<input value={name} onChange={e => setName(e.target.value)} /></label></div>
    <label className="field small">How the control uses it (optional)<textarea rows={2} value={how} onChange={e => setHow(e.target.value)} /></label>
    {err && <div className="notice bad small">{err}</div>}
    <div className="row" style={{ gap: 8 }}><button type="button" className="btn sm" disabled={busy || !ref.trim() || !name.trim()} onClick={add}>{busy ? 'Adding…' : 'Add it'}</button>
      <button type="button" className="btn sm primary" disabled={busy} onClick={() => onDone(added)}>{added.length ? 'Done' : 'Nothing else'}</button></div>
  </div>
}

// While the workflow is built: whether the control is confirmed each period in Control Execution. The control's
// owner or the 2nd line chooses (the database allows only them); Perfirma suggests leaving out an automated
// control or one performed by many people. Anyone else sees the choice.
function ExecChoice ({ orgId, ctl, can, onSaved }: { orgId: string, ctl: any, can: boolean, onSaved: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const on = confirmedEachPeriod(ctl); const why = suggestLeaveOut(ctl)
  async function set (confirm: boolean | null) {
    setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/execution`, { method: 'POST', json: { control_id: ctl.id, confirm, working_day: ctl.due_working_day ?? null } }); onSaved() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <div className="card stack" style={{ gap: 8 }}>
    <div className="row" style={{ justifyContent: 'space-between' }}><b>In the Control Execution Centre</b><span className={'oc-pill ' + (on ? 'confirmed' : 'draft')}>{on ? 'Confirmed each period' : 'Left out'}{ctl.confirm_each_period === null || ctl.confirm_each_period === undefined ? ' (default)' : ''}</span></div>
    <span className="small muted">{why ? `Perfirma suggests leaving it out. ${why}` : 'A manual control the preparer confirms each period, with its reviewer.'}</span>
    {can ? <div className="row" style={{ gap: 6 }}>
      <button type="button" className={'btn sm' + (ctl.confirm_each_period === true ? ' primary' : '')} disabled={busy} onClick={() => set(true)}>Confirm it each period</button>
      <button type="button" className={'btn sm' + (ctl.confirm_each_period === false ? ' primary' : '')} disabled={busy} onClick={() => set(false)}>Leave it out</button>
      {ctl.confirm_each_period !== null && ctl.confirm_each_period !== undefined && <button type="button" className="btn sm" disabled={busy} onClick={() => set(null)}>Back to the default</button>}</div>
      : <span className="small muted">The control owner{ctl.owner ? `, ${ctl.owner},` : ''} or the 2nd line chooses this.</span>}
    {err && <div className="notice bad small">{err}</div>}
  </div>
}
