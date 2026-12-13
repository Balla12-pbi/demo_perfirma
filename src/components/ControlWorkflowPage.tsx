'use client'
// One control's workflow: why it exists, what to have before starting, the
// steps (who, how long), what to do on a problem, and the evidence to keep.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { LABEL, type Action } from '@/lib/domain/workflow'
import { recordPath } from '@/lib/domain/navigation'
import { graphFromSteps } from '@/lib/domain/flowchart'
import { nextFlowRef } from './FlowchartsPanel'
import { EvidenceShot, FileDrop, type Uploaded } from './FileDrop'
import { Interview } from './Interview'
import { ControlWorkflowGuide, GuideSection, PARTS, type GuidePart } from './ControlWorkflowGuide'
import { MAX_TRANSCRIPT, parseTranscript, TRANSCRIPT_FILE, transcriptText } from '@/lib/domain/transcript'
import { ACCESS_LEVELS, ACCESS_WHO, accessFromLine, accessLine, libraryFor, SKILLSETS, stepsFromAi, stepsFromText, suggestReviewerSkillset, suggestSkillset, suggestWhy, TASK_CATEGORIES, type AccessNeed, type Content } from '@/lib/domain/controlWorkflow'
import { GUIDE_STEPS, groupingOffer } from '@/lib/domain/workflowGroup'
import { applyFound, readProcedure, type Found } from '@/lib/domain/procedureFill'
import { confirmedEachPeriod, suggestLeaveOut, workingDay } from '@/lib/domain/execution'

const I: Record<string, string> = {
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  book: '<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  xcircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'
}
const Icon = ({ n, s = 18 }: { n: string, s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[n] }} />
const STEP_ICON = ['download', 'search', 'folder', 'eye']
type LinkT = { label: string, url: string | null }
type EditPart = 'people' | 'why' | 'before' | 'steps' | 'problem' | 'evidence'
type Modal = null | { kind: 'how' | 'access' | 'guides' | 'good' | 'templates' | 'problem' } | { kind: 'edit', part: EditPart } | { kind: 'step', i: number }

export function ControlWorkflowPage ({ orgId, controlId }: { orgId: string, controlId: string }) {
  const url = `/api/orgs/${orgId}/workflows/${controlId}`
  const [d, setD] = useState<any>(null); const [modal, setModal] = useState<Modal>(null)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [aiDraft, setAiDraft] = useState<{ steps: Content['steps'], model: string } | null>(null); const [grouped, setGrouped] = useState<Content['steps'] | null>(null); const [interview, setInterview] = useState(false)
  const [fill, setFill] = useState<{ title: string, found: Found[] } | null>(null)
  async function draftWithAi (documentId: string) {
    setBusy(true); setErr(''); setAiDraft(null)
    try { const r = await api(`/api/orgs/${orgId}/workflows/${controlId}/ai-draft`, { method: 'POST', json: { document_id: documentId } }); const steps = stepsFromAi(r.steps); if (!steps.length) setErr('No steps could be drafted from that text.'); else setAiDraft({ steps, model: r.model }) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const load = useCallback(() => api(url).then(setD).catch(e => setErr(e.message)), [url])
  useEffect(() => { load() }, [load])
  // Which view: one part of the guide, or building it. Kept in the address (#how) so a part can be linked to.
  const [view, setViewState] = useState<GuidePart | 'build' | null>(null)
  const setView = (v: GuidePart | 'build') => { setViewState(v); try { history.replaceState(null, '', `#${v}`) } catch {} ; window.scrollTo({ top: 0 }) }
  useEffect(() => {
    if (!d || view) return
    const h = location.hash.slice(1)
    const valid = h === 'build' || h === 'overview' || PARTS.some(p => p.key === h)
    setViewState(valid ? h as GuidePart | 'build' : (!d.workflow && !(d.documents ?? []).length) ? 'build' : 'overview')
  }, [d, view])

  async function save (content: Content, reviewer?: string | null) {
    setBusy(true); setErr('')
    try { await api(url, { method: 'PUT', json: { content, ...(reviewer !== undefined ? { reviewer_person_id: reviewer } : {}) } }); await load(); return true }
    catch (e: any) { setErr(e.body?.fields ? 'Some values are not valid: check the links start with https://.' : e.message); return false } finally { setBusy(false) }
  }
  async function act (action: Action) {
    setBusy(true); setErr('')
    const note = action === 'reject' ? window.prompt('Why is it being sent back?') ?? undefined : undefined
    try { await api(`/api/orgs/${orgId}/r/control-workflows/${d.workflow.id}/transition`, { method: 'POST', json: { action, note } }); await load() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  // A flowchart drafted from the steps: preparer and reviewer in their own lanes. It opens in the flowchart editor.
  async function flowchart () {
    setBusy(true); setErr('')
    try {
      const taken = (await api(`/api/orgs/${orgId}/r/flowcharts?limit=500`)).rows.map((r: any) => r.ref)
      const r = await api(`/api/orgs/${orgId}/r/flowcharts`, { method: 'POST', json: { ref: nextFlowRef(taken), title: `${d.control.control_ref} ${d.control.name}`.slice(0, 200),
        graph: graphFromSteps({ ref: d.control.control_ref, name: d.control.name }, d.content.steps, { preparer: d.content.skillset, reviewer: d.content.reviewer_skillset }) } })
      location.assign(`/app/${orgId}/chart/${r.row.id}`)
    } catch (e: any) { setErr(e.message); setBusy(false) }
  }
  if (!d) return <p className="muted">{err || 'Loading…'}</p>
  const c: Content = d.content; const ctl = d.control; const can = d.can_edit
  const docs: any[] = d.documents ?? []
  // Systems to offer when saying which access is needed: the control's own, then those linked to it.
  const systemNames: string[] = [...new Set([c.system, ctl.system, ...(d.dependencies ?? []).filter((x: any) => x.kind === 'system').map((x: any) => x.name), 'Evidence folder'].filter(Boolean))] as string[]
  const fresh = !d.workflow && !docs.length
  const st = d.workflow?.status as string | undefined
  const progress = [
    { title: 'Upload documents', done: docs.length > 0 },
    { title: 'Check for sensitive data', done: docs.length > 0 },
    { title: 'Draft the workflow', done: c.steps.length > 0 && !c.example },
    { title: 'Fill the gaps and confirm', done: st === 'in_review' || st === 'approved' },
    { title: 'Review and sign off', done: st === 'approved' }
  ]
  // Set the link at a path in the content (e.g. ['guides', 1]) and save.
  const setLink = async (path: (string | number)[], value: string) => {
    const next = structuredClone(c) as any; let o = next
    for (const k of path.slice(0, -1)) o = o[k]
    const last = path.at(-1)!
    if (last === 'evidence_folder') o[last] = value || null; else o[last] = { ...o[last], url: value || null }
    await save(next)
  }

  return (
    <div className="cwp stack">
      <div className="small"><Link href={`/app/${orgId}/controls/inventory?show=workflow`}>← Control inventory</Link> · <Link href={`/app/${orgId}/control/${controlId}`}>Control in the RCM</Link></div>
      <header className="stack" style={{ gap: 10 }}>
        <div className="cwp-eyebrow"><Icon n="shield" s={16} /> SOX control workflow · {ctl.control_ref}{ctl.key_control ? ' · Key control' : ''}</div>
        <h1 style={{ fontSize: 30 }}>{ctl.name}</h1>
        <div className="row">
          <Chip i="calendar" k="Frequency" v={c.frequency_note || '–'} /><Chip i="db" k="System" v={c.system || ctl.system || '–'} />
          <Chip i="user" k="Owner" v={ctl.owner ?? '–'} /><Chip i="eye" k="Reviewer" v={d.workflow?.reviewer ?? 'Not named yet'} />
          <Chip i="clock" k="About" v={d.effort.label + (d.effort.actual != null ? ` · actual ${d.effort.actual} min` : '')} />
        </div>
        <div className="row">
          {c.example && <span className="badge in_review"><Icon n="alert" s={13} /> Illustrative example: drafted from the RCM, make it this control’s own</span>}
          {d.workflow && <span className={'badge ' + d.workflow.status}>{LABEL[d.workflow.status as keyof typeof LABEL]}</span>}
          {d.workflow?.sod_waived && <span className="badge warning">SoD waived</span>}
          {d.missing_links.length > 0 && <span className="badge draft">{d.missing_links.length} links to add</span>}
          <span style={{ flex: 1 }} />
          {d.actions.map((a: any) => <button key={a.action} className={'btn' + (a.action === 'approve' ? ' primary' : '')} disabled={busy} onClick={() => act(a.action)}>
            {{ submit: 'Send for review', approve: 'Approve', reject: 'Send back', reopen: 'Reopen', archive: 'Retire (no longer in use)' }[a.action as Action]}</button>)}
        </div>
        {d.workflow?.review_note && <div className="notice warn small">Sent back: {d.workflow.review_note}</div>}
        {err && <div className="notice bad">{err}</div>}
      </header>

      {(can || d.actions.length > 0) && <div className="cwg-tabs" role="tablist" aria-label="View">
        <button role="tab" aria-selected={view !== 'build'} onClick={() => setView('overview')}><Icon n="book" s={16} />The workflow</button>
        <button role="tab" aria-selected={view === 'build'} onClick={() => setView('build')}><Icon n="pen" s={16} />Build and sign off
          <span className="small muted">{progress.filter(x => x.done).length} of 5 done</span></button>
      </div>}

      {view && view !== 'build' && <ControlWorkflowGuide orgId={orgId} controlId={controlId} d={d} part={view} onPart={setView}
        onStep={i => setModal({ kind: 'step', i })} onEdit={can ? part => setModal({ kind: 'edit', part }) : undefined} />}

      {view === 'build' && <>
      <Stepper steps={progress} />
      {can && <ConfirmEachPeriod orgId={orgId} ctl={ctl} onSaved={load} />}
      {can && st !== 'approved' && st !== 'in_review' && d.approach !== 'automated' && <div className="card row" style={{ justifyContent: 'space-between' }}>
        <span><b>Build it as a conversation</b> <span className="small muted">One question at a time, pre-filled from the documents, the RCM and the owner’s confirmation, with each step timed on its own.</span></span>
        <Link className="btn primary" href={`/app/${orgId}/workflow/${controlId}/guided`}>Start ›</Link></div>}

      <details className="card cwp-about">
        <summary><b>About this control</b><span className="small muted">From the RCM (read only) and its IT dependencies</span></summary>
      <div className="stack">
        <div className="table-wrap"><table className="small"><tbody>
          {([['Workflow ID', d.workflow?.id ? `WF-${ctl.control_ref}` : 'Created when first saved'], ['Control', `${ctl.control_ref} · ${ctl.name}`], ['Description', ctl.description], ['Process', [ctl.process, ctl.sub_process].filter(Boolean).join(' · ')], ['Segment', ctl.segment],
            ['Owner', ctl.owner], ['Preparer', d.preparers?.join(', ')], ['Reviewer', d.reviewers?.join(', ')], ['Entities', d.scope?.entities?.join(', ')], ['FSLIs', d.scope?.fslis?.join(', ')], ['GL accounts', d.scope?.accounts?.join(', ')]] as [string, string | null | undefined][])
            .map(([k, v]) => <tr key={k}><th style={{ width: 150 }}>{k}</th><td>{v || <span className="muted">–</span>}</td></tr>)}
        </tbody></table></div>
      <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>IT dependencies</h3><Link className="btn sm" href={`/app/${orgId}/control/${controlId}`}>Change on the control ›</Link></div>
        {d.dependencies?.length ? <div className="row">{d.dependencies.map((x: any) => <Link key={x.kind + x.target_id} className="cwp-chip" href={`/app/${orgId}${recordPath(x.resource, x.target_id)}`}>{x.label} <b>{x.ref}</b>{(d.content?.checked ?? []).some((k: any) => k.kind === x.kind && k.target_id === x.target_id) && <span className="small muted"> · checked in this workflow</span>}</Link>)}</div>
          : <p className="muted small" style={{ margin: 0 }}>None linked to this control.</p>}
      </div>
      </details>

      <StepHead n={1} title="Upload what you already have" done={progress[0].done} sub="SOPs, narratives, flowcharts, videos, or the transcript of a walkthrough call." />
      <Documents orgId={orgId} controlId={controlId} docs={d.documents ?? []} can={can} busy={busy} onChanged={() => load()} />

      <StepHead n={2} title="Check the documents hold no sensitive data" done={progress[1].done} sub="Nothing personal or confidential goes into a workflow." />
      <Checked docs={d.documents ?? []} />

      <StepHead n={3} title="Draft the workflow" done={progress[2].done} sub="Draft the steps from a document, and say who should perform it. A person then makes it right." />
      <section className="card stack">
        <DraftFrom orgId={orgId} controlId={controlId} docs={d.documents ?? []} can={can} busy={busy} ai={!!d.ai_drafting} onAi={draftWithAi} onFill={(title, text) => { const found = readProcedure(text, c, ctl); if (!found.length) { setErr('Nothing in that document could be matched to the workflow. Fill the workflow reads a procedure laid out under headings such as Why we do it, The steps and Evidence to keep.'); return } setFill({ title, found }) }} onDraft={body => { const steps = stepsFromText(body); if (!steps.length) { setErr('No steps could be found in that text.'); return } if (!c.steps.length || window.confirm(`Replace the current steps with ${steps.length} drafted from this text?`)) save({ ...c, steps }) }} />
        {can && d.ai_drafting && !interview && <div><button className="btn" onClick={() => setInterview(true)}>Interview the owner with AI: what is this workflow missing?</button></div>}
        {d.approach !== 'automated' && <Skillset c={c} ctl={ctl} can={can} busy={busy} onSave={v => save({ ...c, ...v })} />}
      </section>
      {d.approach === 'automated' && <AutomatedDetails orgId={orgId} records={d.automated ?? []} value={c.automated} />}
      {fill && <FillReview title={fill.title} found={fill.found} busy={busy} onDiscard={() => setFill(null)} onUse={async chosen => { if (await save(applyFound(c, chosen))) setFill(null) }} />}
      {aiDraft && <AiDraft draft={aiDraft} busy={busy} onDiscard={() => setAiDraft(null)} onUse={async () => { if (await save({ ...c, steps: aiDraft.steps })) setAiDraft(null) }} />}
      {can && !grouped && (() => { const o = groupingOffer(c.steps); return o && <section className="card cwp-group" aria-label="Group the steps">
        <div><b>This workflow has {o.from} steps. A workflow guide reads best with {GUIDE_STEPS.min} to {GUIDE_STEPS.max}.</b>
          <span>Group them into the guide’s steps: get the data and check it, perform the check, investigate the exceptions, submit, review. Every action is kept, as its step’s to-do list.</span></div>
        <button className="btn primary" disabled={busy} onClick={() => setGrouped(o.steps)}>Group into {o.to} steps</button></section> })()}
      {grouped && <GroupedDraft steps={grouped} from={c.steps.length} busy={busy} onDiscard={() => setGrouped(null)} onUse={async () => { if (await save({ ...c, steps: grouped })) setGrouped(null) }} />}
      {interview && <Interview orgId={orgId} controlId={controlId} content={c} busy={busy} onSave={save} onClose={() => { setInterview(false); load() }} />}

      <StepHead n={4} title="Fill the gaps and confirm the draft" done={progress[3].done} sub={d.missing_links.length ? `${d.missing_links.length} links still to add. Open each part, correct it and add what is missing.` : 'Check each part below, correct it and add what is missing.'} />
      {fresh && <div className="cwp-placeholder"><b>Nothing to fill in yet</b><span>Upload a document and draft the steps first. The parts of the workflow then appear here.</span></div>}
      {!fresh && <>
      <p className="small muted" style={{ margin: 0 }}>Each part below reads exactly as it will once approved. Use Edit on a part to change it.</p>
      <GuideSection orgId={orgId} controlId={controlId} d={d} part="why" onStep={i => setModal({ kind: 'step', i })} onEdit={can ? part => setModal({ kind: 'edit', part }) : undefined} />
      {d.approach !== 'automated' && <>
        <GuideSection orgId={orgId} controlId={controlId} d={d} part="need" onStep={i => setModal({ kind: 'step', i })} onEdit={can ? part => setModal({ kind: 'edit', part }) : undefined} />
        <GuideSection orgId={orgId} controlId={controlId} d={d} part="how" onStep={i => setModal({ kind: 'step', i })} onEdit={can ? part => setModal({ kind: 'edit', part }) : undefined}
          onRemoveStep={can ? i => { if (window.confirm(`Remove step ${i + 1}, “${c.steps[i].title}”? The steps after it are renumbered.`)) save({ ...c, steps: c.steps.filter((_, j) => j !== i) }) } : undefined} />
      </>}
      {can && c.steps.length > 0 && <div className="row"><button className="btn" disabled={busy} onClick={flowchart}>Draft a flowchart from these steps</button><span className="small muted">The preparer’s and reviewer’s steps in their own lanes, opened in the flowchart editor to finish.</span></div>}
      </>}

      <StepHead n={5} title="Review and sign off" done={progress[4].done} sub="The preparer sends it for review; someone else approves it." />
      <section className="card stack cwp-signoff">
        <div className="row">
          <span>Status: {d.workflow ? <span className={'badge ' + d.workflow.status}>{LABEL[d.workflow.status as keyof typeof LABEL]}</span> : <span className="badge draft">Not saved yet</span>}</span>
          <span className="small muted">Reviewer: {d.workflow?.reviewer ?? 'not named yet'}</span>
          <span style={{ flex: 1 }} />
          {d.actions.map((a: any) => <button key={a.action} className={'btn' + (a.action === 'approve' || a.action === 'submit' ? ' primary' : '')} disabled={busy} onClick={() => act(a.action)}>
            {{ submit: 'Send for review', approve: 'Approve', reject: 'Send back', reopen: 'Reopen', archive: 'Retire (no longer in use)' }[a.action as Action]}</button>)}
        </div>
        {d.workflow?.status === 'approved' && <p className="small muted" style={{ margin: 0 }}>Approved{d.workflow.approved_at ? ` on ${new Date(d.workflow.approved_at).toLocaleDateString('en-GB')}` : ''}. A change reopens it for review.</p>}
      </section>
      </>}

      {modal && <div className="scrim" onClick={() => setModal(null)} />}
      {modal?.kind === 'how' && <Dialog icon="shield" title="How it works" onClose={() => setModal(null)}>
        <p>{ctl.objective ?? c.control}</p>
        <ul className="cwp-ticks">
          <li>Runs {c.frequency_note ? c.frequency_note.toLowerCase() : 'as the RCM says'}{c.system || ctl.system ? ` in ${c.system || ctl.system}` : ''}.</li>
          <li>The preparer does {c.steps.filter(s => s.role === 'preparer').length} steps ({d.effort.preparer} min); the reviewer {c.steps.filter(s => s.role === 'reviewer').length} ({d.effort.reviewer} min).</li>
          <li>The reviewer is never the person who prepared it. A problem is raised the same day.</li>
          <li>The evidence listed below is kept for the auditors.</li>
        </ul>
      </Dialog>}
      {modal?.kind === 'access' && <Dialog icon="lock" title="Access you need" onClose={() => setModal(null)}>
        <ul className="cwp-ticks">{c.access.items.map((x, i) => <li key={i}>{x}</li>)}</ul>
        <h4 className="cwp-sub"><Icon n="ext" s={14} /> Request access</h4>
        {c.access.request && <LinkRow l={c.access.request} can={can} onSet={v => setLink(['access', 'request'], v)} />}
      </Dialog>}
      {modal?.kind === 'guides' && <Dialog icon="book" title="Guides" onClose={() => setModal(null)}>
        {c.guides.map((g, i) => <LinkRow key={i} l={g} can={can} onSet={v => setLink(['guides', i], v)} />)}
      </Dialog>}
      {modal?.kind === 'good' && <Dialog icon="star" title="What good looks like" onClose={() => setModal(null)}>
        <p>A completed period contains:</p>
        <ul className="cwp-ticks">{c.good.items.map((x, i) => <li key={i}>{x}</li>)}</ul>
        <h4 className="cwp-sub"><Icon n="folder" s={14} /> Examples</h4>
        {c.good.examples.map((g, i) => <LinkRow key={i} l={g} can={can} onSet={v => setLink(['good', 'examples', i], v)} />)}
      </Dialog>}
      {modal?.kind === 'templates' && <Dialog icon="layout" title="Templates" onClose={() => setModal(null)}>
        {c.templates.map((g, i) => <LinkRow key={i} l={g} can={can} onSet={v => setLink(['templates', i], v)} />)}
      </Dialog>}
      {modal?.kind === 'step' && <StepDialog key={modal.i} i={modal.i} s={c.steps[modal.i]} reports={d.reports ?? []} illustrative={c.example} can={can} busy={busy} onClose={() => setModal(null)} onEdit={() => setModal({ kind: 'edit', part: 'steps' })}
        onActual={async v => { const next = structuredClone(c); next.steps[modal.i].actual_minutes = v; await save(next) }}
        onExample={v => setLink(['steps', modal.i, 'example', 'link'], v)} orgId={orgId} controlId={controlId} ai={!!d.ai_drafting}
        onExampleImage={async url => { const next = structuredClone(c); next.steps[modal.i].example = { ...next.steps[modal.i].example, link: { label: 'Evidence example', url } }; await save(next) }} />}
      {modal?.kind === 'problem' && <Dialog icon="alert" title="Found a problem: what to do" onClose={() => setModal(null)}>
        <ol style={{ paddingLeft: 20, margin: 0 }} className="stack">{c.problem.what_to_do.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </Dialog>}
      {modal?.kind === 'edit' && <Editor part={modal.part} why={suggestWhy(ctl)} lib={libraryFor(ctl, c.system || systemNames[0] || null)} reports={d.reports ?? []} systems={systemNames} showCriteria={!!d.can_approve} content={c} people={d.people} reviewer={d.workflow?.reviewer_person_id ?? null} ownerId={ctl.owner_person_id} busy={busy}
        onClose={() => setModal(null)} onSave={async (content, reviewer) => { if (await save(content, reviewer)) setModal(null) }} />}
    </div>
  )
}

// An automated control is not a workflow: how it works, what goes in and what comes out are recorded on its
// own page in IT dependencies. What was recorded here before is shown, read only, to copy across.
const AUTO_LABEL: [keyof Content['automated'], string][] = [['how_it_works', 'How it works'], ['inputs', 'Inputs used'], ['automation_type', 'Type of automation'], ['outputs', 'What it produces'], ['exceptions', 'What happens to exceptions']]
function AutomatedDetails ({ orgId, records, value }: { orgId: string, records: { id: string, ref: string, status: string }[], value: Content['automated'] }) {
  const before = AUTO_LABEL.filter(([k]) => value?.[k]?.trim())
  return <section className="card stack" aria-label="How the automation works"><h2 style={{ margin: 0 }}>How the automation works</h2>
    <p className="small muted" style={{ margin: 0 }}>An automated control is documented on its own page in IT dependencies: how it works, what goes in, what it produces and what happens to exceptions, with its IT owner's review.</p>
    {records.length ? <div className="row">{records.map(r => <Link key={r.id} className="btn primary" href={`/app/${orgId}${recordPath('automated-controls', r.id)}`}>Open {r.ref} in IT dependencies ›</Link>)}</div>
      : <div className="notice warn small">This control has no automated control in IT dependencies yet. <Link href={`/app/${orgId}${recordPath('automated-controls')}`}>Add it to the automated controls inventory ›</Link></div>}
    {before.length > 0 && <details><summary className="small">Recorded here before (read only)</summary>
      <dl className="small" style={{ margin: '8px 0 0' }}>{before.map(([k, l]) => <div key={k} style={{ marginBottom: 6 }}><dt className="muted">{l}</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{value[k]}</dd></div>)}</dl></details>}
  </section>
}

// What the company already has about the control: files (images marked up first), links, pasted text.
// Text can be drafted into steps, by simple rules or, when the company has switched it on, with AI.
function Documents ({ orgId, controlId, docs, can, busy, onChanged }: { orgId: string, controlId: string, docs: any[], can: boolean, busy: boolean, onChanged: () => void }) {
  const url = `/api/orgs/${orgId}/workflows/${controlId}/documents`
  const EMPTY = { kind: 'sop', title: '', url: '', body: '' }
  const [f, setF] = useState(EMPTY); const [err, setErr] = useState(''); const [mode, setMode] = useState<'file' | 'link' | 'transcript'>('file')
  async function add (file?: Uploaded) { setErr(''); try { await api(url, { method: 'POST', json: { kind: f.kind, title: f.title || file?.name || 'Document', url: file ? null : f.url || null, body: file ? null : f.body || null, file: file ?? null } }); setF(EMPTY); onChanged() } catch (e: any) { setErr(e.body?.fields ? 'Links start with https://.' : e.message) } }
  async function drop (id: string) { setErr(''); try { await api(`${url}?id=${id}`, { method: 'DELETE' }); onChanged() } catch (e: any) { setErr(e.message) } }
  const KIND: Record<string, string> = { video: 'Video', flowchart: 'Flowchart', narrative: 'Narrative', sop: 'SOP', transcript: 'Transcript', interview: 'Interview', other: 'Other' }
  async function transcript (file: File | undefined) {
    if (!file) return; setErr('')
    if (!TRANSCRIPT_FILE.test(file.name)) { setErr('Use the transcript file Teams, Zoom or Meet exports: .vtt, .srt or .txt.'); return }
    const text = transcriptText(parseTranscript(await file.text()))
    if (!text) { setErr('No words were found in that file.'); return }
    if (text.length > MAX_TRANSCRIPT) { setErr('That transcript is too long. Keep the part about this control and try again.'); return }
    try { await api(url, { method: 'POST', json: { kind: 'transcript', title: f.title || file.name.replace(/\.[^.]+$/, ''), body: text } }); setF(EMPTY); onChanged() } catch (e: any) { setErr(e.message) }
  }
  return <section className="card stack">
    <p className="small muted" style={{ margin: 0 }}>Upload a file, add a meeting transcript, or paste a link or text. Before a file goes up you cover anything sensitive in an image, or confirm there is nothing to hide.</p>
    {docs.length > 0 && <div className="table-wrap"><table className="small"><tbody>{docs.map(x => <tr key={x.id}><td style={{ width: 90 }}>{KIND[x.kind]}</td>
      <td>{x.file_path ? <a href={`/api/orgs/${orgId}/files?path=${encodeURIComponent(x.file_path)}`}>{x.title} ↓</a> : x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer">{x.title} ↗</a> : x.title}</td>
      <td style={{ textAlign: 'right' }}>{can && <button className="btn sm danger" disabled={busy} onClick={() => drop(x.id)}>Remove</button>}</td></tr>)}</tbody></table></div>}
    {can && <div className="stack" style={{ gap: 6 }}>
      <div className="row"><select id="doc-kind" aria-label="Type of document" value={f.kind} style={{ width: 130 }} onChange={e => setF(x => ({ ...x, kind: e.target.value }))}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input id="doc-title" aria-label="Title" placeholder="Title" value={f.title} style={{ flex: 1, minWidth: 160 }} onChange={e => setF(x => ({ ...x, title: e.target.value }))} />
        <span className="row small" role="group" aria-label="How to add it"><button type="button" className={'btn sm' + (mode === 'file' ? ' primary' : '')} onClick={() => setMode('file')}>Upload a file</button><button type="button" className={'btn sm' + (mode === 'transcript' ? ' primary' : '')} onClick={() => setMode('transcript')}>Meeting transcript</button><button type="button" className={'btn sm' + (mode === 'link' ? ' primary' : '')} onClick={() => setMode('link')}>Link or text</button></span></div>
      {mode === 'transcript' && <label className="field small">Transcript of a walkthrough call: the .vtt, .srt or .txt file Teams, Zoom or Meet produces. Timings are removed; speakers are kept.<input type="file" accept=".vtt,.srt,.txt,text/vtt,text/plain" disabled={busy} onChange={e => { transcript(e.target.files?.[0]); e.target.value = '' }} /></label>}
      {mode === 'transcript' ? null : mode === 'file' ? <FileDrop orgId={orgId} folder={`documents/${controlId}`} label="File (up to 50 MB)" onUploaded={file => add(file)} /> : <>
        <input id="doc-url" aria-label="Link" placeholder="https://… (where it is kept)" value={f.url} onChange={e => setF(x => ({ ...x, url: e.target.value }))} />
        {f.kind !== 'video' && f.kind !== 'flowchart' && <textarea id="doc-body" aria-label="Text" rows={3} placeholder="Or paste the text" value={f.body} onChange={e => setF(x => ({ ...x, body: e.target.value }))} />}
        <div><button className="btn sm" disabled={busy || !f.title.trim() || (!f.url.trim() && !f.body.trim())} onClick={() => add()}>Add</button></div></>}
    </div>}
    {err && <div className="notice bad small">{err}</div>}</section>
}

const TEXT_FILE = /\.(txt|md|csv|vtt|srt)$/i
const KIND_NAME: Record<string, string> = { video: 'Video', flowchart: 'Flowchart', narrative: 'Narrative', sop: 'SOP', transcript: 'Transcript', interview: 'Interview', other: 'Other' }

// Where the work stands: the five steps, done or not.
function Stepper ({ steps }: { steps: { title: string, done: boolean }[] }) {
  const now = steps.findIndex(x => !x.done)
  return <ol className="wf-stepper">{steps.map((x, i) => <li key={x.title} className={x.done ? 'done' : i === now ? 'now' : ''}>
    <a href={`#wf-${i + 1}`}><span className="wf-n" aria-hidden="true">{x.done ? '✓' : i + 1}</span><span>{x.title}</span></a></li>)}</ol>
}
const StepHead = ({ n, title, sub, done }: { n: number, title: string, sub: string, done: boolean }) => (
  <div id={`wf-${n}`} className={'wf-head' + (done ? ' done' : '')}><span className="wf-n" aria-hidden="true">{done ? '✓' : n}</span><div><h2>{title}</h2><p>{sub}</p></div></div>)

// Step 2: what was checked, and how.
function Checked ({ docs }: { docs: any[] }) {
  if (!docs.length) return <section className="card"><p className="small muted" style={{ margin: 0 }}>Nothing uploaded yet. Each file is checked as it goes up.</p></section>
  return <section className="card stack" style={{ gap: 8 }}>{docs.map(x => <div key={x.id} className="wf-check">
    <span className={'wf-tick' + (x.file_path ? '' : ' warn')} aria-hidden="true">{x.file_path ? '✓' : '!'}</span>
    <div><b>{x.title}</b><small>{x.file_path ? 'Checked when it was uploaded: a Word or text file is scanned automatically for personal and bank details, an image is marked up, and the person adding it confirms nothing sensitive is left.' : x.kind === 'transcript' ? 'A transcript: names of speakers are kept. Make sure nothing personal or confidential was said.' : 'Pasted text or a link: make sure it holds nothing personal or confidential.'}</small></div>
    <span className="small muted">{KIND_NAME[x.kind] ?? 'Document'}</span></div>)}</section>
}

// Step 3: draft the steps from any document with text, including an uploaded text file.
// Pasted text, text and Word files draft by simple rules or with AI; a PDF only with AI, which reads it whole.
function DraftFrom ({ orgId, controlId, docs, can, busy, ai, onDraft, onAi, onFill }: { orgId: string, controlId: string, docs: any[], can: boolean, busy: boolean, ai: boolean, onDraft: (body: string) => void, onAi: (id: string) => void, onFill: (title: string, text: string) => void }) {
  const [err, setErr] = useState(''); const [reading, setReading] = useState('')
  if (!can) return null
  if (!docs.length) return <p className="small muted" style={{ margin: 0 }}>Upload a document in step 1, then draft the steps from it here.</p>
  const fromFile = async (id: string) => {
    setErr(''); setReading(id)
    try { const r = await api(`/api/orgs/${orgId}/workflows/${controlId}/documents/text`, { method: 'POST', json: { document_id: id } }); onDraft(r.text) } catch (e: any) { setErr(e.message) } finally { setReading('') }
  }
  const fillFrom = async (x: any) => {
    setErr(''); setReading('fill-' + x.id)
    try { const text = x.body || (await api(`/api/orgs/${orgId}/workflows/${controlId}/documents/text`, { method: 'POST', json: { document_id: x.id, markdown: true } })).text; onFill(x.title, text) } catch (e: any) { setErr(e.message) } finally { setReading('') }
  }
  return <div className="stack" style={{ gap: 6 }}><b className="small">Draft the steps from</b>
    {docs.map(x => { const name = (x.file_name || x.file_path || '').toLowerCase()
      const readable = !!x.body || (x.file_path && (TEXT_FILE.test(name) || name.endsWith('.docx')))
      const pdf = !!x.file_path && !x.body && name.endsWith('.pdf')
      const off = busy || !!reading
      return <div key={x.id} className="wf-draft"><span><b>{x.title}</b><small>{KIND_NAME[x.kind] ?? 'Document'}{pdf ? ' · PDF' : name.endsWith('.docx') ? ' · Word' : ''}</small></span>
        {readable || (pdf && ai) ? <span className="row" style={{ gap: 6 }}>
          {readable && <button className={'btn sm' + (ai ? '' : ' primary')} disabled={off} onClick={() => x.body ? onDraft(x.body) : fromFile(x.id)}>{reading === x.id ? 'Reading…' : 'Draft steps'}</button>}
          {readable && <button className="btn sm" disabled={off} title="Read the whole procedure: why it exists, the risk, access, each step’s details, evidence and policies" onClick={() => fillFrom(x)}>{reading === 'fill-' + x.id ? 'Reading…' : 'Fill the workflow from it'}</button>}
          {ai && <button className="btn sm primary" disabled={off} onClick={() => onAi(x.id)}>{busy ? 'Drafting…' : 'Draft with AI'}</button>}</span>
          : <span className="small muted">{pdf ? 'A PDF is drafted with AI, which an administrator can switch on under Settings. Or paste its text under “Link or text” in step 1.'
            : x.file_path ? 'Steps are drafted from a PDF, Word or text file. For this one, paste its text under “Link or text” in step 1.' : 'A link only: paste its text under “Link or text” to draft from it.'}</span>}</div> })}
    {err && <div className="notice bad small">{err}</div>}</div>
}

// Who is best placed to prepare the control, and to review it: chosen from one list, with Perfirma's suggestion to accept or change.
// The list is Perfirma's own set of finance and IT skillsets, so controls can be compared and staffed across the company.
function Skillset ({ c, ctl, can, busy, onSave }: { c: Content, ctl: any, can: boolean, busy: boolean, onSave: (v: { skillset?: string, reviewer_skillset?: string }) => void }) {
  const rows = [
    { key: 'skillset' as const, label: 'Preparer', value: c.skillset, sug: suggestSkillset(ctl, c.steps) },
    { key: 'reviewer_skillset' as const, label: 'Reviewer', value: c.reviewer_skillset, sug: suggestReviewerSkillset(ctl) }]
  return <div className="wf-skill">
    <div><b>Who should perform it</b><span className="small muted">The skillset best placed to prepare the control, and to review it. The reviewer is often the more important: they need the judgement to challenge the work.
      The list is Perfirma’s standard set of finance and IT skillsets, so controls can be compared and staffed across the company. Perfirma suggests one from the control’s process and name; a person confirms it.</span></div>
    {rows.map(r => { const other = r.value && !(SKILLSETS as readonly string[]).includes(r.value) ? r.value : null
      return <div key={r.key} className="row" style={{ gap: 8 }}>
        <span style={{ width: 80 }} className="small"><b>{r.label}</b></span>
        <select id={'wf-' + r.key} aria-label={`${r.label} skillset`} value={r.value} disabled={!can || busy} onChange={e => onSave({ [r.key]: e.target.value })} style={{ maxWidth: 320 }}>
          <option value="">Not chosen yet</option>{other && <option value={other}>{other} (written before the list)</option>}
          {SKILLSETS.map(s => <option key={s} value={s}>{s}{s === r.sug.skill ? ' · suggested' : ''}</option>)}</select>
        {r.value !== r.sug.skill && <span className="badge in_review" title={r.sug.why}>Suggested: {r.sug.skill}</span>}
        {can && r.value !== r.sug.skill && <button type="button" className="btn sm" disabled={busy} onClick={() => onSave({ [r.key]: r.sug.skill })}>Use the suggestion</button>}
        {r.value === r.sug.skill && <span className="small muted">{r.sug.why}</span>}
      </div> })}
  </div>
}

// What AI drafted, for a person to keep or discard. Nothing is saved until they choose.
// What a procedure holds, part by part, to choose from before anything is saved. Parts the workflow
// already has start unticked, so nothing written by hand is replaced without choosing to.
export function FillReview ({ title, found, busy, onUse, onDiscard }: { title: string, found: Found[], busy: boolean, onUse: (chosen: Found[]) => void, onDiscard: () => void }) {
  const [on, setOn] = useState(() => new Set(found.filter(f => !f.filled).map(f => f.part)))
  const flip = (p: Found['part']) => setOn(s => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n })
  return <section className="card stack ai-draft" aria-label="Fill the workflow from a document">
    <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Found in “{title}”: choose what to use</h2><span className="badge in_review">Not saved</span></div>
    <p className="small muted" style={{ margin: 0 }}>Read from the document’s headings, lists and tables by simple rules, not AI. Each ticked part replaces that part of the workflow. Parts the workflow already has are left unticked. Check the result in each part below, then it goes through review as usual.</p>
    <div className="stack" style={{ gap: 8 }}>{found.map(f => <label key={f.part} className="wf-fill">
      <input type="checkbox" checked={on.has(f.part)} onChange={() => flip(f.part)} />
      <span><b>{f.label}</b>{f.filled && <span className="badge draft" style={{ marginLeft: 6 }}>Replaces what is there</span>}{f.from === 'library' && <span className="badge" style={{ marginLeft: 6 }}>Not in the document</span>}
        <ul className="small">{f.lines.slice(0, 8).map((l, i) => <li key={i}>{l}</li>)}{f.lines.length > 8 && <li className="muted">and {f.lines.length - 8} more</li>}</ul></span></label>)}</div>
    <div className="row"><button className="btn primary" disabled={busy || !on.size} onClick={() => onUse(found.filter(f => on.has(f.part)))}>{`Fill ${on.size} part${on.size === 1 ? '' : 's'}`}</button><button className="btn" disabled={busy} onClick={onDiscard}>Discard</button></div>
  </section>
}

function AiDraft ({ draft, busy, onUse, onDiscard }: { draft: { steps: Content['steps'], model: string }, busy: boolean, onUse: () => void, onDiscard: () => void }) {
  return <section className="card stack ai-draft" aria-label="Steps drafted with AI">
    <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Drafted with AI: check every step</h2><span className="badge in_review">Not saved</span></div>
    <p className="small muted" style={{ margin: 0 }}>Drafted by {draft.model} from the text only. It can miss or misread steps. Open questions are noted on the step. Using these steps replaces the current ones, and the workflow still goes through review.</p>
    <ol className="stack" style={{ margin: 0, paddingLeft: 20, gap: 6 }}>{draft.steps.map((s, i) => <li key={i}><b>{s.title}</b> <span className="small muted">{s.role === 'reviewer' ? 'Reviewer' : 'Preparer'} · {s.minutes} min{s.where ? ` · ${s.where === 'system' ? 'in the system' : 'on the desktop'}` : ''}</span>
      {s.summary && <div className="small">{s.summary}</div>}{s.details && <div className="small" style={{ color: 'var(--warn)' }}>{s.details}</div>}</li>)}</ol>
    <div className="row"><button className="btn primary" disabled={busy} onClick={onUse}>Use these steps</button><button className="btn" disabled={busy} onClick={onDiscard}>Discard</button></div>
  </section>
}

function GroupedDraft ({ steps, from, busy, onUse, onDiscard }: { steps: Content['steps'], from: number, busy: boolean, onUse: () => void, onDiscard: () => void }) {
  return <section className="card stack ai-draft" aria-label="Grouped steps">
    <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{from} steps grouped into {steps.length}: check them</h2><span className="badge in_review">Not saved</span></div>
    <p className="small muted" style={{ margin: 0 }}>Each step below lists the steps it replaces as its to-do list, with their times added up. Using these replaces the current steps; the workflow still goes through review.</p>
    <ol className="stack" style={{ margin: 0, paddingLeft: 20, gap: 8 }}>{steps.map((s, i) => <li key={i}><b>{s.title}</b> <span className="small muted">{s.role === 'reviewer' ? 'Reviewer' : 'Preparer'} · {s.minutes} min{s.if_fails.length ? ` · ${s.if_fails.length} condition${s.if_fails.length > 1 ? 's' : ''} to check` : ''}</span>
      {s.todo.length > 0 && <ul className="small" style={{ margin: '2px 0 0', paddingLeft: 18 }}>{s.todo.map((t, j) => <li key={j}>{t}</li>)}</ul>}</li>)}</ol>
    <div className="row"><button className="btn primary" disabled={busy} onClick={onUse}>Use these steps</button><button className="btn" disabled={busy} onClick={onDiscard}>Discard</button></div>
  </section>
}

const Chip = ({ i, k, v }: { i: string, k: string, v: string }) => <span className="cwp-chip"><Icon n={i} s={16} /> {k} <b>{v}</b></span>
function Dialog ({ icon, title, onClose, children }: { icon: string, title: string, onClose: () => void, children: React.ReactNode }) {
  return (
    <div className="cwp-dialog" role="dialog" aria-label={title}>
      <div className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
        <h2 className="row" style={{ margin: 0 }}><span className="cwp-card-ico a"><Icon n={icon} s={20} /></span>{title}</h2>
        <button className="btn sm" onClick={onClose} aria-label="Close"><Icon n="x" s={14} /></button></div>
      <div className="stack" style={{ paddingTop: 14 }}>{children}</div>
    </div>)
}
function LinkRow ({ l, can, onSet, bare }: { l: LinkT, can: boolean, onSet: (v: string) => Promise<void>, bare?: boolean }) {
  const [editing, setEditing] = useState(false); const [v, setV] = useState(l.url ?? '')
  if (editing) return <form className="row" onSubmit={async e => { e.preventDefault(); await onSet(v.trim()); setEditing(false) }}>
    <input id={'link-' + l.label} autoFocus type="url" placeholder="https://…" value={v} onChange={e => setV(e.target.value)} style={{ flex: 1 }} />
    <button className="btn sm primary">Save</button><button type="button" className="btn sm" onClick={() => setEditing(false)}>Cancel</button></form>
  return (
    <div className={bare ? 'row small' : 'cwp-link'}>
      {!bare && <Icon n="file" s={16} />}
      {l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer" style={{ flex: 1 }}>{l.label} ↗</a> : <span style={{ flex: 1 }}>{bare ? '' : l.label}</span>}
      {!l.url && <span className="badge in_review">Link to add</span>}
      {can && <button className="btn sm" onClick={() => setEditing(true)} aria-label={`Set the link for ${l.label}`}><Icon n="pen" s={14} /></button>}
    </div>)
}

// One step, opened from its card: what to do, what to do if a check fails,
// the report it runs, the time (estimate, and the owner's actual), what it
// looks like, why it matters and the usual mistake.
type Step = Content['steps'][number]
function StepDialog ({ i, s, reports, illustrative, can, busy, onClose, onEdit, onActual, onExample, orgId, controlId, ai, onExampleImage }: { i: number, s: Step, reports: { id: string, ref: string, name: string }[], illustrative: boolean, can: boolean, busy: boolean,
  onClose: () => void, onEdit?: () => void, onActual: (v: number | null) => Promise<void>, onExample: (v: string) => Promise<void>, orgId: string, controlId: string, ai: boolean, onExampleImage: (url: string) => Promise<void> }) {
  const [actual, setActual] = useState(s.actual_minutes == null ? '' : String(s.actual_minutes))
  const isImage = !!s.example.link?.url && /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(s.example.link.url)
  const r = s.report
  const linked = reports.find(x => x.id === s.report_id)
  const code = (v: string) => <code className="cwp-code">{v}</code>
  const reportRows: [string, React.ReactNode][] = r ? [
    ['Technical name', r.technical_name ? code(r.technical_name) : <span className="muted">To add</span>],
    ['Source system', r.source || <span className="muted">To add</span>],
    ['Parameters', r.parameters || <span className="muted">To add</span>],
    ['Date field', r.date_field ? code(r.date_field) : <span className="muted">To add</span>],
    ['Date range', r.date_range || <span className="muted">To add</span>],
    ['Fields', r.fields.length ? <span className="row" style={{ gap: 6 }}>{r.fields.map(f => <span key={f}>{code(f)}</span>)}</span> : <span className="muted">To add</span>],
    ['Entities', r.entities.length ? <span className="row" style={{ gap: 6 }}>{r.entities.map(e => <span key={e}>{code(e)}</span>)}</span> : <span className="muted">All in scope</span>],
    ['Extraction', r.extract || <span className="muted">To add</span>],
    ['Save as', r.save_as ? code(r.save_as) : <span className="muted">To add</span>]
  ] : []
  return (
    <div className="cwp-dialog wide" role="dialog" aria-label={`Step ${i + 1}: ${s.title}`}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--line)', paddingBottom: 14 }}>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <span className={'cwp-card-ico ' + (s.role === 'reviewer' ? 'b' : 'a')}><Icon n={s.role === 'reviewer' ? 'eye' : STEP_ICON[i % 3]} s={22} /></span>
          <div className="stack" style={{ gap: 6 }}>
            <h2 style={{ margin: 0 }}>Step {i + 1}: {s.title}</h2>
            <div className="row" style={{ gap: 6 }}><span className={'cwp-role ' + s.role}><Icon n={s.role === 'reviewer' ? 'eye' : 'user'} s={13} /> {s.role === 'reviewer' ? 'Reviewer' : 'Preparer'}</span>
              {(s.category || s.kind) && <span className="cwp-role">{s.category || s.kind}</span>}</div>
          </div>
        </div>
        <span className="row" style={{ gap: 6 }}>{can && onEdit && <button className="btn sm" onClick={onEdit}><Icon n="pen" s={14} /> Edit the steps</button>}<button className="btn sm" onClick={onClose} aria-label="Close"><Icon n="x" s={14} /></button></span>
      </div>
      <div className="stack" style={{ paddingTop: 14, gap: 18 }}>
        {(s.todo.length > 0 || s.details) && <div className="stack" style={{ gap: 8 }}>
          <h4 className="cwp-sub"><Icon n="check" s={14} /> What to do</h4>
          {s.todo.length ? <ul className="cwp-ticks">{s.todo.map((t, k) => <li key={k}>{t}</li>)}</ul> : null}
          {s.details && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{s.details}</p>}
        </div>}
        {s.if_fails.length > 0 && <div className="stack" style={{ gap: 8 }}>
          <h4 className="cwp-sub"><Icon n="alert" s={14} /> If a check fails <span className="badge in_review" style={{ textTransform: 'none', letterSpacing: 0 }}>This is an exception</span></h4>
          <ul className="cwp-fails">{s.if_fails.map((t, k) => <li key={k}><Icon n="xcircle" s={16} /> {t}</li>)}</ul>
        </div>}
        {linked && <div className="notice small">Report in the inventory: <b>{linked.ref}</b> {linked.name}</div>}
        {r && <div className="stack" style={{ gap: 8 }}>
          <h4 className="cwp-sub"><Icon n="db" s={14} /> Report to use {illustrative && <span className="badge in_review" style={{ textTransform: 'none', letterSpacing: 0 }}>Illustrative</span>}</h4>
          <div className="table-wrap"><table><tbody>{reportRows.map(([k, v]) => <tr key={k}><th style={{ width: 170 }}>{k}</th><td>{v}</td></tr>)}</tbody></table></div>
        </div>}
        <div className="stack" style={{ gap: 8 }}>
          <h4 className="cwp-sub"><Icon n="clock" s={14} /> Time</h4>
          <div className="row">
            <span className="cwp-role">Estimate {s.minutes} min{s.estimate_note ? ` · ${s.estimate_note}` : ''}</span>
            <label className="row small" style={{ gap: 8 }}>Actual (control owner)
              <input id={`actual-${i}`} type="number" min={0} max={1440} value={actual} placeholder="–" disabled={!can || busy} style={{ width: 90, textAlign: 'center' }}
                onChange={e => setActual(e.target.value)}
                onBlur={() => { const v = actual === '' ? null : Math.max(0, Math.round(Number(actual))); if (v !== s.actual_minutes) onActual(v) }} /> min</label>
          </div>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <h4 className="cwp-sub"><Icon n="image" s={14} /> What this looks like</h4>
          {isImage
            ? <img src={s.example.link!.url!} alt={s.example.caption || `Example for step ${i + 1}`} style={{ maxWidth: '100%', borderRadius: 12, border: '1px solid var(--line)' }} />
            : <div className="cwp-placeholder"><Icon n="image" s={30} /><span>Example to be added</span>{s.example.caption && <b>{s.example.caption}</b>}</div>}
          <LinkRow l={s.example.link ?? { label: 'See example', url: null }} can={can} onSet={onExample} />
          {can && <EvidenceShot orgId={orgId} controlId={controlId} stepNo={i + 1} ai={ai} onSaved={onExampleImage} />}
        </div>
        {(s.why || s.mistake) && <div className="grid cols-2">
          {s.why && <div className="cwp-note why"><Icon n="shield" s={20} /><div><b>Why it matters</b><p>{s.why}</p></div></div>}
          {s.mistake && <div className="cwp-note mistake"><Icon n="alert" s={20} /><div><b>Common mistake</b><p>{s.mistake}</p></div></div>}
        </div>}
      </div>
    </div>)
}

const move = <T,>(a: T[], from: number, to: number) => { const b = [...a]; const [x] = b.splice(from, 1); b.splice(to, 0, x); return b }
// A step as the editor holds it: lists as text, the report always present (with a switch).
const EMPTY_REPORT = { technical_name: '', source: '', date_field: '', date_range: '', fields: [] as string[], entities: [] as string[], save_as: '', parameters: '', extract: '' }
const NEW_STEP: Step = { where: null, annotation: '', evidence_needed: '', title: '', role: 'preparer', minutes: 5, summary: '', details: '', kind: '', category: '', report_id: null, criteria: { rules: null, data: null, source: null, stable: null, judgement: null }, todo: [], if_fails: [], estimate_note: '', actual_minutes: null,
  report: null, example: { caption: '', link: { label: 'See example', url: null } }, why: '', mistake: '' }
const stepForm = (s: Step) => ({ ...s, todoT: s.todo.join('\n'), failsT: s.if_fails.join('\n'), hasReport: !!s.report, rep: s.report ?? EMPTY_REPORT,
  fieldsT: (s.report?.fields ?? []).join(', '), entitiesT: (s.report?.entities ?? []).join(', '), caption: s.example.caption })

// The plain-terms picture's four boxes: what each is, in words people would use, and the arrow into it.
const PLAIN_SLOTS = [['Where it starts, e.g. Sales happen', 'e.g. Invoices, payments and credit notes', '', ''],
  ['First record, e.g. Customer list', 'e.g. Keeps track of what each customer owes', 'e.g. AR sub-ledger', 'e.g. recorded'],
  ['Second record, e.g. Main accounts', 'e.g. Holds the company’s overall totals', 'e.g. General ledger', 'e.g. sent automatically'],
  ['Where it ends, e.g. Financial statements', 'e.g. What investors and auditors see', '', 'e.g. reported']] as const

// Editing one section at a time: plain fields, one item per line, "Label | https://link" for links.
function Editor ({ part, why, lib, reports, systems, showCriteria, content, people, reviewer, ownerId, busy, onClose, onSave }: { part: EditPart, why: ReturnType<typeof suggestWhy>, lib: ReturnType<typeof libraryFor>, reports: { id: string, ref: string, name: string }[], systems: string[], showCriteria: boolean, content: Content, people: { id: string, name: string }[], reviewer: string | null, ownerId: string | null,
  busy: boolean, onClose: () => void, onSave: (c: Content, reviewer: string | null) => void }) {
  const lines = (a: string[]) => a.join('\n')
  const parseLines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean)
  const [f, setF] = useState({ frequency_note: content.frequency_note, system: content.system, objective: content.objective, control: content.control, risk: content.risk, relied: content.relied_on_by,
    needs: (content.access.needs?.length ? content.access.needs : content.access.items.map(accessFromLine)) as AccessNeed[],
    request: content.access.request ?? { label: 'Access request form', url: null }, guides: content.guides,
    good: content.good.items, examples: content.good.examples, templates: content.templates,
    steps: content.steps.map(stepForm), problem: content.problem.summary, todo: lines(content.problem.what_to_do),
    evidence: content.evidence, folder: content.evidence_folder ?? '', reviewer: reviewer ?? '', before: content.before ?? '', after: content.after ?? '', policies: content.policies ?? [],
    timing: content.timing ?? { start: '', start_what: '', start_note: '', submit: '', approve: '' },
    plain: PLAIN_SLOTS.map((_, k) => content.plain?.flow?.[k] ?? { title: '', sub: '', tag: '', via: '' }), adjust: content.plain?.adjust ?? '', check: content.plain?.check ?? '' })
  const set = (k: string, v: unknown) => setF(s => ({ ...s, [k]: v }))
  const setStep = (i: number, k: string, v: unknown) => setF(s => ({ ...s, steps: s.steps.map((x, j) => j === i ? { ...x, [k]: v } : x) }))
  const T = (k: keyof typeof f, label: string, rows = 3, hint?: string) => <label className="field">{label}{hint && <span className="muted small">{hint}</span>}
    <textarea id={'wf-' + k} rows={rows} value={f[k] as string} onChange={e => set(k, e.target.value)} /></label>
  function submit () {
    const cleanLinks = (a: LinkT[]) => a.map(l => ({ label: l.label.trim(), url: l.url?.trim() || null })).filter(l => l.label)
    const needs = f.needs.map(n => ({ ...n, system: n.system.trim() })).filter(n => n.system)
    onSave({ ...content, example: false, before: f.before.trim(), after: f.after.trim(), policies: cleanLinks(f.policies), frequency_note: f.frequency_note, system: f.system,
      timing: { start: f.timing.start.trim(), start_what: f.timing.start_what.trim(), start_note: f.timing.start_note.trim(), submit: f.timing.submit.trim(), approve: f.timing.approve.trim() },
      // The plain-terms picture is drawn only with all four boxes named; otherwise it is left empty.
      plain: f.plain.every(b => b.title.trim()) ? { flow: f.plain.map((b, k) => ({ title: b.title.trim(), sub: b.sub.trim(), tag: b.tag.trim(), via: k ? b.via.trim() : '' })), adjust: f.adjust.trim(), check: f.check.trim() } : { flow: [], adjust: '', check: '' }, objective: f.objective, control: f.control, risk: f.risk,
      relied_on_by: f.relied.map(x => ({ name: x.name.trim(), why: x.why.trim() })).filter(x => x.name),
      access: { needs, items: needs.map(accessLine), request: cleanLinks([f.request])[0] ?? null }, guides: cleanLinks(f.guides),
      good: { items: f.good.map(x => x.trim()).filter(Boolean), examples: cleanLinks(f.examples) }, templates: cleanLinks(f.templates),
      steps: f.steps.filter(s => s.title.trim()).map(s => {
        const { todoT, failsT, fieldsT, entitiesT, hasReport, rep, caption, ...rest } = s
        const list = (v: string) => v.split(',').map(x => x.trim()).filter(Boolean)
        return { ...rest, criteria: s.criteria, minutes: Number(s.minutes) || 0, todo: parseLines(todoT), if_fails: parseLines(failsT),
          report: hasReport ? { ...rep, fields: list(fieldsT), entities: list(entitiesT) } : null,
          example: { caption, link: rest.example.link ?? { label: 'See example', url: null } } }
      }),
      problem: { summary: f.problem, what_to_do: parseLines(f.todo) },
      evidence: f.evidence.map(e => ({ title: e.title.trim(), note: e.note.trim() })).filter(e => e.title),
      evidence_folder: f.folder.trim() || null }, f.reviewer || null)
  }
  return (
    <aside className="drawer" aria-label="Edit workflow" style={{ width: 'min(720px, 100vw)' }}>
      <div className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Edit: {{ people: 'people and timing', why: 'why this control exists', before: 'before you start', steps: 'steps', problem: 'if there is a problem', evidence: 'evidence' }[part]}</h2><button className="btn sm" onClick={onClose}>Close</button></div>
        {part === 'why' && <>
          <p className="small muted" style={{ margin: 0 }}>How the people who perform the control read it, in plain words. The RCM’s own wording stays in the RCM: change that in the GRC.</p>
          {why && <div className="notice small row" style={{ justifyContent: 'space-between' }}><span>Perfirma’s library has plain words for a <b>{why.type.toLowerCase()}</b>. Start from them, then make them this control’s own.</span>
            <button type="button" className="btn sm" onClick={() => setF(s => ({ ...s, objective: why.objective, control: why.control, risk: s.risk || why.risk, relied: s.relied.length ? s.relied : why.relied_on_by,
              ...(why.plain && !s.plain.some(b => b.title.trim()) ? { plain: why.plain.flow.map(b => ({ ...b })), adjust: why.plain.adjust, check: why.plain.check } : {}) }))}>Use Perfirma’s wording</button></div>}
          {T('objective', 'Why it exists', 2, 'What the control makes sure of, in one sentence. Not how it is done.')}
          {T('control', 'What the control does', 3, 'In a sentence or two. The detail goes in the steps.')}
          {T('before', 'Just before it in the process', 2, 'What happens before the control: where its data comes from')}
          {T('after', 'What follows it, or relies on it', 2, 'The next step in the process, or what uses its result')}
          {T('risk', 'The risk', 3, 'What could go wrong if the control did not work')}
          <fieldset className="ed-group"><legend>What relies on this control</legend><span className="muted small">Other controls, estimates or reports that are at risk if it fails.</span>
            {f.relied.map((x, i) => <div key={i} className="ed-row two"><input aria-label={`Relies on it ${i + 1}`} placeholder="For example, Balance sheet reviews" value={x.name} onChange={e => set('relied', f.relied.map((y, j) => j === i ? { ...y, name: e.target.value } : y))} />
              <input aria-label={`Why ${i + 1}`} placeholder="Why, e.g. they start from a GL balance that may be wrong" value={x.why} onChange={e => set('relied', f.relied.map((y, j) => j === i ? { ...y, why: e.target.value } : y))} />
              <button type="button" className="btn sm" aria-label={`Remove ${i + 1}`} onClick={() => set('relied', f.relied.filter((_, j) => j !== i))}>×</button></div>)}
            <div><button type="button" className="btn sm" onClick={() => set('relied', [...f.relied, { name: '', why: '' }])}>+ Add</button></div></fieldset>
          <fieldset className="ed-group"><legend>How it works, in plain terms</legend><span className="muted small">Four boxes, from where the transactions start to the financial statements. The middle two are what the control compares. Name all four to show this picture; otherwise it is drawn from the control’s systems and accounts.</span>
            {f.plain.map((b, k) => <div key={k} className="ed-row" style={{ display: 'grid', gridTemplateColumns: k ? '1fr 1.4fr 1fr 1fr' : '1fr 1.4fr 1fr', gap: 6 }}>
              <input aria-label={`Box ${k + 1}`} placeholder={PLAIN_SLOTS[k][0]} value={b.title} onChange={e => set('plain', f.plain.map((x, j) => j === k ? { ...x, title: e.target.value } : x))} />
              <input aria-label={`Box ${k + 1}, in a few words`} placeholder={PLAIN_SLOTS[k][1]} value={b.sub} onChange={e => set('plain', f.plain.map((x, j) => j === k ? { ...x, sub: e.target.value } : x))} />
              <input aria-label={`Box ${k + 1}, its usual name`} placeholder={PLAIN_SLOTS[k][2] || 'Its usual name (optional)'} value={b.tag} onChange={e => set('plain', f.plain.map((x, j) => j === k ? { ...x, tag: e.target.value } : x))} />
              {k > 0 && <input aria-label={`Arrow into box ${k + 1}`} placeholder={PLAIN_SLOTS[k][3]} value={b.via} onChange={e => set('plain', f.plain.map((x, j) => j === k ? { ...x, via: e.target.value } : x))} />}
            </div>)}
            <input aria-label="What can also go straight into box 3" placeholder="What can also go straight into box 3, e.g. Manual adjustments can also go straight in here" value={f.adjust} onChange={e => set('adjust', e.target.value)} />
            <input aria-label="This control, in a sentence" placeholder="This control: e.g. each month, check the two agree. If they don’t, find out why and fix it." value={f.check} onChange={e => set('check', e.target.value)} /></fieldset></>}
        {part === 'people' && <><div className="grid cols-2"><label className="field">Frequency<input id="wf-freq" value={f.frequency_note} onChange={e => set('frequency_note', e.target.value)} placeholder="Monthly, working day 3" /></label>
          <label className="field">System<input id="wf-system" value={f.system} onChange={e => set('system', e.target.value)} /></label></div>
        <fieldset className="ed-group"><legend>Timing in the period</legend><span className="muted small">Optional. Shown along the top of How to perform it.</span>
          <div className="grid cols-3">
            <label className="field">Can start on<input value={f.timing.start} placeholder="Working day 2" onChange={e => set('timing', { ...f.timing, start: e.target.value })} /></label>
            <label className="field">Because<input value={f.timing.start_what} placeholder="Ledgers closed" onChange={e => set('timing', { ...f.timing, start_what: e.target.value })} /></label>
            <label className="field">So that<input value={f.timing.start_note} placeholder="Reports can be run" onChange={e => set('timing', { ...f.timing, start_note: e.target.value })} /></label>
            <label className="field">Preparer submits by<input value={f.timing.submit} placeholder="Working day 4" onChange={e => set('timing', { ...f.timing, submit: e.target.value })} /></label>
            <label className="field">Reviewer approves by<input value={f.timing.approve} placeholder="Working day 5" onChange={e => set('timing', { ...f.timing, approve: e.target.value })} /></label>
          </div></fieldset>
        <label className="field">Reviewer<select id="wf-reviewer" value={f.reviewer} onChange={e => set('reviewer', e.target.value)}>
          <option value="">Not named yet</option>{people.filter(p => p.id !== ownerId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <p className="small muted" style={{ margin: 0 }}>Who should perform it is chosen under Build and sign off, step 3.</p></>}
        {part === 'before' && <>
        <fieldset className="ed-group"><legend>Access needed</legend>
          <datalist id="ed-systems">{systems.map(s => <option key={s} value={s} />)}</datalist>
          {f.needs.map((n, i) => <div key={i} className="ed-row access">
            <input aria-label={`System or folder ${i + 1}`} list="ed-systems" placeholder="System or folder" value={n.system} onChange={e => set('needs', f.needs.map((x, j) => j === i ? { ...x, system: e.target.value } : x))} />
            <select aria-label={`Access level ${i + 1}`} value={n.level} onChange={e => set('needs', f.needs.map((x, j) => j === i ? { ...x, level: e.target.value as AccessNeed['level'] } : x))}>{Object.entries(ACCESS_LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <select aria-label={`Who needs it ${i + 1}`} value={n.who} onChange={e => set('needs', f.needs.map((x, j) => j === i ? { ...x, who: e.target.value as AccessNeed['who'] } : x))}>{Object.entries(ACCESS_WHO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button type="button" className="btn sm" aria-label={`Remove access ${i + 1}`} onClick={() => set('needs', f.needs.filter((_, j) => j !== i))}>×</button></div>)}
          <div><button type="button" className="btn sm" onClick={() => set('needs', [...f.needs, { system: systems[0] ?? '', level: 'view', who: 'both' }])}>+ Add access</button></div>
          <LinkRows label="Access request form" value={[f.request]} onChange={v => set('request', v[0] ?? { label: 'Access request form', url: null })} single /></fieldset>
        <LinkRows label="Guides" value={f.guides} onChange={v => set('guides', v)} add="+ Add a guide" />
        <LinkRows label="Company policies (on the intranet)" value={f.policies} onChange={v => set('policies', v)} add="+ Add a policy" />
        <fieldset className="ed-group"><legend>What a completed period contains</legend>
          {f.good.map((x, i) => <div key={i} className="ed-row one"><input aria-label={`Item ${i + 1}`} value={x} placeholder="For example, a dated report with its IPE check" onChange={e => set('good', f.good.map((y, j) => j === i ? e.target.value : y))} />
            <button type="button" className="btn sm" aria-label={`Remove item ${i + 1}`} onClick={() => set('good', f.good.filter((_, j) => j !== i))}>×</button></div>)}
          <div><button type="button" className="btn sm" onClick={() => set('good', [...f.good, ''])}>+ Add an item</button></div></fieldset>
        <LinkRows label="Examples of a completed period" value={f.examples} onChange={v => set('examples', v)} add="+ Add an example" />
        <LinkRows label="Templates" value={f.templates} onChange={v => set('templates', v)} add="+ Add a template" /></>}
        {part === 'steps' && <>
        {lib && <div className="notice small row" style={{ justifyContent: 'space-between' }}><span>Perfirma’s library has a complete workflow for a <b>{lib.type.toLowerCase()}</b>: {lib.steps.length} steps, each with what to do, the checks, the warnings and the evidence. Start from it, then make it this control’s own (thresholds, systems, names).</span>
          <button type="button" className="btn sm" onClick={() => { if (!f.steps.some(s => s.title.trim()) || window.confirm('Replace the steps below with Perfirma’s library workflow? Nothing is saved until you press Save.')) setF(s => ({ ...s, steps: lib.steps.map(stepForm), good: s.good.length ? s.good : lib.good, todo: s.todo || lib.problem.what_to_do.join('\n'), problem: s.problem || lib.problem.summary })) }}>Use the library’s steps</button></div>}
        {f.steps.map((s, i) => <div key={i} className="card stack" style={{ padding: 12 }}>
          <div className="row"><b>{i + 1}.</b><input id={`wf-step-${i}`} value={s.title} onChange={e => setStep(i, 'title', e.target.value)} placeholder="Title" style={{ flex: 1 }} />
            <select id={`wf-role-${i}`} value={s.role} onChange={e => setStep(i, 'role', e.target.value)} style={{ width: 130 }}><option value="preparer">Preparer</option><option value="reviewer">Reviewer</option></select>
            <input id={`wf-min-${i}`} type="number" min={0} value={s.minutes} onChange={e => setStep(i, 'minutes', e.target.value)} style={{ width: 80 }} aria-label="Minutes" /> min
            <button type="button" className="btn sm" disabled={i === 0} aria-label={`Move step ${i + 1} up`} onClick={() => set('steps', move(f.steps, i, i - 1))}>↑</button><button type="button" className="btn sm" disabled={i === f.steps.length - 1} aria-label={`Move step ${i + 1} down`} onClick={() => set('steps', move(f.steps, i, i + 1))}>↓</button><button type="button" className="btn sm danger" onClick={() => set('steps', f.steps.filter((_, j) => j !== i))}>Remove</button></div>
          <div className="grid cols-2"><select id={`wf-where-${i}`} aria-label="Where it happens" value={s.where ?? ''} onChange={e => setStep(i, 'where', e.target.value || null)}><option value="">Where it happens…</option><option value="system">In the system</option><option value="desktop">On the desktop</option></select>
            <input id={`wf-needed-${i}`} value={s.evidence_needed} onChange={e => setStep(i, 'evidence_needed', e.target.value)} placeholder="Evidence this step needs" /></div>
          {s.where === 'desktop' && <input id={`wf-annot-${i}`} value={s.annotation} onChange={e => setStep(i, 'annotation', e.target.value)} placeholder="What to mark up on the evidence" />}
          <input id={`wf-sum-${i}`} value={s.summary} onChange={e => setStep(i, 'summary', e.target.value)} placeholder="What to do, in a sentence" />
          <div className="grid cols-2"><select id={`wf-cat-${i}`} aria-label="Task category" value={s.category} onChange={e => setStep(i, 'category', e.target.value)}><option value="">Task category…</option>{TASK_CATEGORIES.map(x => <option key={x} value={x}>{x}</option>)}</select>
            <input id={`wf-est-${i}`} value={s.estimate_note} onChange={e => setStep(i, 'estimate_note', e.target.value)} placeholder="Estimate note, e.g. ~1–2 min per item" /></div>
          <label className="field small">What to do<span className="muted small">One per line</span>
            <textarea id={`wf-todo-${i}`} rows={3} value={s.todoT} onChange={e => setStep(i, 'todoT', e.target.value)} /></label>
          <label className="field small">If a check fails<span className="muted small">One per line; leave empty if the step has no check</span>
            <textarea id={`wf-fails-${i}`} rows={2} value={s.failsT} onChange={e => setStep(i, 'failsT', e.target.value)} /></label>
          <textarea id={`wf-det-${i}`} rows={2} value={s.details} onChange={e => setStep(i, 'details', e.target.value)} placeholder="Anything else to know (optional)" />
          <label className="field small">Report from the inventory<select id={`wf-rep-id-${i}`} value={s.report_id ?? ''} onChange={e => setStep(i, 'report_id', e.target.value || null)}><option value="">None</option>{reports.map(x => <option key={x.id} value={x.id}>{x.ref} · {x.name}</option>)}</select></label>
          <label className="row small"><input type="checkbox" checked={s.hasReport} onChange={e => setStep(i, 'hasReport', e.target.checked)} /> This step runs a report</label>
          {s.hasReport && <div className="grid cols-2">
            {([['technical_name', 'Technical name'], ['source', 'Source system'], ['parameters', 'Parameters it is run with'], ['date_field', 'Date field'], ['date_range', 'Date range'], ['extract', 'Extraction, e.g. PDF · total visible'], ['save_as', 'Save as']] as const).map(([k, l]) =>
              <input key={k} id={`wf-rep-${k}-${i}`} value={s.rep[k]} onChange={e => setStep(i, 'rep', { ...s.rep, [k]: e.target.value })} placeholder={l} aria-label={l} />)}
            <input id={`wf-rep-fields-${i}`} value={s.fieldsT} onChange={e => setStep(i, 'fieldsT', e.target.value)} placeholder="Fields, comma separated" />
            <input id={`wf-rep-ent-${i}`} value={s.entitiesT} onChange={e => setStep(i, 'entitiesT', e.target.value)} placeholder="Entities, comma separated (empty: all in scope)" />
          </div>}
          <input id={`wf-cap-${i}`} value={s.caption} onChange={e => setStep(i, 'caption', e.target.value)} placeholder="What the example shows, e.g. Report and parameters" />
          <div className="grid cols-2"><textarea id={`wf-why-${i}`} rows={2} value={s.why} onChange={e => setStep(i, 'why', e.target.value)} placeholder="Why it matters" />
            <textarea id={`wf-mis-${i}`} rows={2} value={s.mistake} onChange={e => setStep(i, 'mistake', e.target.value)} placeholder="Common mistake" /></div>
          {showCriteria && <div className="row small"><b>Automation criteria (second line only):</b>
            {(['rules', 'data', 'source', 'stable'] as const).map(k => <label key={k} className="row" style={{ gap: 4 }}>{{ rules: 'Clear rules', data: 'Digital data', source: 'Source reachable', stable: 'Stable' }[k]}
              <select aria-label={k} value={s.criteria?.[k] ?? ''} onChange={e => setStep(i, 'criteria', { ...s.criteria, [k]: e.target.value ? Number(e.target.value) : null })} style={{ width: 60 }}><option value="">–</option><option>1</option><option>2</option><option>3</option></select></label>)}
            <label className="row" style={{ gap: 4 }}>Judgement<select aria-label="judgement" value={s.criteria?.judgement ?? ''} onChange={e => setStep(i, 'criteria', { ...s.criteria, judgement: e.target.value || null })} style={{ width: 90 }}><option value="">–</option><option value="low">Low</option><option value="high">High</option></select></label></div>}
          <div><button type="button" className="btn sm" onClick={() => set('steps', [...f.steps.slice(0, i + 1), stepForm(NEW_STEP), ...f.steps.slice(i + 1)])}>+ Insert a step below</button></div>
        </div>)}
        <p className="small muted" style={{ margin: 0 }}>Steps are numbered in order; moving, inserting or removing one renumbers the rest. Give each its own time: the total is added up from them.</p>
        <div><button className="btn sm" onClick={() => set('steps', [...f.steps, stepForm(NEW_STEP)])}>Add a step at the end</button></div></>}
        {part === 'problem' && <>{T('problem', 'Found a problem? (one sentence)', 2)}{T('todo', 'What to do', 3, 'One step per line')}</>}
        {part === 'evidence' && <><fieldset className="ed-group"><legend>Evidence to keep</legend>
          {f.evidence.map((e, i) => <div key={i} className="ed-row two"><input aria-label={`Evidence ${i + 1}`} placeholder="What is kept, e.g. Review log" value={e.title} onChange={x => set('evidence', f.evidence.map((y, j) => j === i ? { ...y, title: x.target.value } : y))} />
            <input aria-label={`Note on evidence ${i + 1}`} placeholder="Note, e.g. each item checked" value={e.note} onChange={x => set('evidence', f.evidence.map((y, j) => j === i ? { ...y, note: x.target.value } : y))} />
            <button type="button" className="btn sm" aria-label={`Remove evidence ${i + 1}`} onClick={() => set('evidence', f.evidence.filter((_, j) => j !== i))}>×</button></div>)}
          <div><button type="button" className="btn sm" onClick={() => set('evidence', [...f.evidence, { title: '', note: '' }])}>+ Add evidence</button></div></fieldset>
        <label className="field">Evidence folder<input id="wf-folder" type="url" value={f.folder} onChange={e => set('folder', e.target.value)} placeholder="https://…" /></label></>}
        <div className="row"><button className="btn primary" disabled={busy} onClick={submit}>Save</button><span className="small muted">Saving an approved workflow sends it back to draft, and the second line is told.</span></div>
      </div>
    </aside>)
}

// Links as rows: a name and, when there is one, where it is. No "Label | link" to type.
function LinkRows ({ label, value, onChange, add, single }: { label: string, value: LinkT[], onChange: (v: LinkT[]) => void, add?: string, single?: boolean }) {
  const upd = (i: number, k: keyof LinkT, v: string) => onChange(value.map((x, j) => j === i ? { ...x, [k]: k === 'url' ? (v || null) : v } : x))
  const body = <>{value.map((l, i) => <div key={i} className="ed-row two">
      <input aria-label={`${label}: name ${i + 1}`} placeholder="Name" value={l.label} onChange={e => upd(i, 'label', e.target.value)} />
      <input aria-label={`${label}: link ${i + 1}`} type="url" placeholder="https://… (leave empty if you do not have it yet)" value={l.url ?? ''} onChange={e => upd(i, 'url', e.target.value)} />
      {!single && <button type="button" className="btn sm" aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button>}</div>)}
    {!single && <div><button type="button" className="btn sm" onClick={() => onChange([...value, { label: '', url: null }])}>{add ?? '+ Add'}</button></div>}</>
  return single ? <div className="stack" style={{ gap: 4 }}><span className="small">{label}</span>{body}</div> : <fieldset className="ed-group"><legend>{label}</legend>{body}</fieldset>
}

/** Whether this control is confirmed each period in Control Execution: the owner chooses while writing the workflow. */
function ConfirmEachPeriod ({ orgId, ctl, onSaved }: { orgId: string, ctl: any, onSaved: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const on = confirmedEachPeriod(ctl); const hint = suggestLeaveOut(ctl)
  const set = async (confirm: boolean) => { setBusy(true); setErr(''); try { await api(`/api/orgs/${orgId}/execution`, { method: 'POST', json: { control_id: ctl.id, confirm, working_day: ctl.due_working_day ?? null } }); onSaved() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  return <div className="card row" style={{ justifyContent: 'space-between', gap: 12 }}>
    <span><b>Confirmed each period in the Control Execution Centre?</b> <span className="small muted">{on ? `Yes: the preparer confirms it every period, due working day ${workingDay(ctl) ?? '—'} after the period ends.` : 'No: it is not confirmed each period.'}{hint ? ` Perfirma suggests leaving it out: ${hint}` : ''}</span>
      {err && <span className="small" style={{ display: 'block', color: 'var(--bad)' }}>{err}</span>}</span>
    <span className="row" style={{ gap: 6 }}><button type="button" className={'btn sm' + (on ? ' primary' : '')} aria-pressed={on} disabled={busy} onClick={() => set(true)}>Yes</button><button type="button" className={'btn sm' + (!on ? ' primary' : '')} aria-pressed={!on} disabled={busy} onClick={() => set(false)}>No</button></span>
  </div>
}
