'use client'
// A control's workflow as the person who performs it reads it: an overview of
// five parts (why it exists, what you need, how to perform it, where to go if
// unsure, peace of mind), one part open at a time, and a way to report a change.
import Link from 'next/link'
import { createContext, Fragment, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { recordPath } from '@/lib/domain/navigation'
import type { Content } from '@/lib/domain/controlWorkflow'
import { decisionLabel, decisionNote, workflowFlow } from '@/lib/domain/workflowFlow'
import { ChangeDialog } from './FirstLineHome'
import { SampleWindow } from './ExampleRun'
import type { Sample } from '@/lib/domain/example'

/** A completed example: nothing is saved or sent, nothing links away, and each step shows a sample of its evidence. */
const Ex = createContext<{ samples: Sample[] } | null>(null)

export type GuidePart = 'overview' | 'why' | 'need' | 'how' | 'unsure' | 'support'
export const PARTS: { key: Exclude<GuidePart, 'overview'>, verb: string, title: string, long: string, icon: string }[] = [
  { key: 'why', verb: 'Understand', title: 'Why it exists', long: 'Why this control exists', icon: 'flag' },
  { key: 'need', verb: 'Prepare', title: 'What you need', long: 'What you need to start', icon: 'list' },
  { key: 'how', verb: 'Perform', title: 'How to perform it', long: 'How to perform the control', icon: 'checkc' },
  { key: 'unsure', verb: 'Ask', title: 'If you’re unsure', long: 'Where to go if you’re unsure', icon: 'help' },
  { key: 'support', verb: 'Get help', title: 'Peace of mind', long: 'Peace of mind', icon: 'spark' }
]
type EditPart = 'people' | 'why' | 'before' | 'steps' | 'problem' | 'evidence'

const P: Record<string, string> = {
  chevl: '<path d="m15 18-6-6 6-6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  list: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  checkc: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="M22 4L12 14l-3-3"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.7-4 3-9 3s-9-1.3-9-3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/>',
  bank: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-7 10 7"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  pointer: '<path d="M3 3l7.1 17 2.5-7.4 7.4-2.5z"/>',
  chev: '<path d="M9 18l6-6-6-6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
}
const I = ({ n, s = 18 }: { n: string, s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[n] }} />
const firstSentence = (v: string | null | undefined) => { const t = (v ?? '').trim(); const m = t.match(/^.+?[.!?](\s|$)/); return (m ? m[0] : t).trim() }
/** The control in one short sentence: its first sentence, without what is in brackets (report codes and the like). */
export const shortSummary = (v: string) => firstSentence(v).replace(/\s*\([^)]*\)/g, '').replace(/\s+([,.])/g, '$1').trim()
const mins = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
const initials = (s: string) => s.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const store = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch {} } }

export function ControlWorkflowGuide ({ orgId, controlId, d, part, onPart, onStep, onEdit, example }: {
  orgId: string, controlId: string, d: any, part: GuidePart, onPart: (p: GuidePart) => void, onStep: (i: number) => void, onEdit?: (p: EditPart) => void, example?: { samples: Sample[] }
}) {
  const c: Content = d.content; const ctl = d.control
  const [seen, setSeen] = useState<string[]>([])
  const [change, setChange] = useState(false)
  const seenKey = `pf-guide-seen-${controlId}`
  useEffect(() => { try { setSeen(JSON.parse(store.get(seenKey) ?? '[]')) } catch { setSeen([]) } }, [seenKey])
  useEffect(() => { if (part !== 'overview' && !seen.includes(part)) { const next = [...seen, part]; setSeen(next); store.set(seenKey, JSON.stringify(next)) } }, [part, seen, seenKey])
  const i = PARTS.findIndex(p => p.key === part)
  const prep = c.steps.filter(s => s.role !== 'reviewer'); const rev = c.steps.filter(s => s.role === 'reviewer')
  const total = c.steps.reduce((a, s) => a + (Number(s.minutes) || 0), 0)
  const sub: Record<string, string> = {
    why: 'The risk and where it fits', need: 'Access, guides and templates',
    how: c.steps.length ? `${c.steps.length} step${c.steps.length === 1 ? '' : 's'} · about ${mins(total)}` : 'Steps still to be written',
    unsure: 'Contacts and common questions', support: 'Checklist and reminders'
  }

  const [said, setSaid] = useState(false)
  return <Ex.Provider value={example ?? null}><div className="cwg">
    <nav className="cwg-nav" aria-label="Parts of the workflow"><ol>
      <li><a href="#overview" aria-current={part === 'overview' ? 'page' : undefined} onClick={e => { e.preventDefault(); onPart('overview') }}><span className="cwg-n"><I n="layout" s={13} /></span>Overview</a></li>
      {PARTS.map((p, k) => <li key={p.key}><a href={`#${p.key}`} aria-current={part === p.key ? 'page' : undefined} onClick={e => { e.preventDefault(); onPart(p.key) }}>
        <span className={'cwg-n' + (seen.includes(p.key) ? ' seen' : '')}>{k + 1}</span>{p.title}</a></li>)}
    </ol></nav>

    {part === 'overview' && <section className="cwg-ov" aria-label="Overview">
      <div className="cwg-ovtop"><p>Five parts, in order. Select any part to open it.</p>
        <span className="small muted">{seen.length} of 5 opened</span><span className="cwg-bar" aria-hidden="true"><i style={{ width: `${seen.length / 5 * 100}%` }} /></span></div>
      <ol className="cwg-road">{PARTS.map((p, k) => <li key={p.key} className={[seen.includes(p.key) ? 'seen' : '', k === 2 ? 'mid' : '', k > 0 && seen.includes(PARTS[k - 1].key) ? 'lit' : ''].join(' ').trim()}>
        <button type="button" className="cwg-oc" onClick={() => onPart(p.key)}>
          <span className="cwg-ph">{p.verb}</span>
          <span className="cwg-dot"><I n={p.icon} s={k === 2 ? 34 : 28} /><span>{k + 1}</span></span>
          <b>{p.title}</b><span className="cwg-ds">{sub[p.key]}</span>
          {k === 0 && !seen.length && <span className="cwg-start">Start here</span>}
          <span className="cwg-go">{seen.includes(p.key) ? 'Open again' : 'Open'}<I n="arrow" s={14} /></span>
        </button></li>)}</ol>
      <div className="cwg-chg">
        <span className="cwg-ic warn"><I n="flag" s={22} /></span>
        <div><b>Has something changed in this control?</b><span>A new system or report, different steps, people, deadlines or thresholds. Tell the compliance team so the workflow stays accurate.</span></div>
        <button type="button" className="btn primary" onClick={() => example ? setSaid(true) : setChange(true)}><I n="pen" s={14} />Report a change</button>
        {said && <p className="small" style={{ flexBasis: '100%', margin: 0 }} aria-live="polite">In a real workflow this opens a short form that goes to the compliance team. Nothing is sent from the example.</p>}
      </div>
    </section>}

    {part === 'why' && <Why orgId={orgId} controlId={controlId} d={d} onEdit={onEdit} />}
    {part === 'need' && <Need c={c} onEdit={onEdit} />}
    {part === 'how' && <How c={c} deps={d.dependencies ?? []} prep={prep.length} rev={rev.length} effort={d.effort} onStep={onStep} onEdit={onEdit} />}
    {part === 'unsure' && <Unsure orgId={orgId} controlId={controlId} d={d} />}
    {part === 'support' && <Support controlId={controlId} c={c} />}

    {part !== 'overview' && <nav className="cwg-pager" aria-label="Previous and next part">
      <button type="button" className="btn" onClick={() => onPart(i > 0 ? PARTS[i - 1].key : 'overview')}>← {i > 0 ? PARTS[i - 1].title : 'Overview'}</button>
      <span className="small muted">Part {i + 1} of 5</span>
      <button type="button" className="btn primary" onClick={() => onPart(i < 4 ? PARTS[i + 1].key : 'overview')}>{i < 4 ? PARTS[i + 1].title : 'Back to the overview'} →</button>
    </nav>}

    {change && <ChangeDialog orgId={orgId} control={{ id: controlId, ref: ctl.control_ref, name: ctl.name }} onClose={() => setChange(false)} onSent={() => {}} />}
  </div></Ex.Provider>
}

/** One part of the guide on its own, as it will read: used while building, so the two views are the same. */
export function GuideSection ({ orgId, controlId, d, part, onStep, onEdit, onRemoveStep }: { orgId: string, controlId: string, d: any, part: 'why' | 'need' | 'how', onStep: (i: number) => void, onEdit?: (p: EditPart) => void, onRemoveStep?: (i: number) => void }) {
  const c: Content = d.content
  if (part === 'why') return <Why orgId={orgId} controlId={controlId} d={d} onEdit={onEdit} />
  if (part === 'need') return <Need c={c} onEdit={onEdit} />
  return <How c={c} deps={d.dependencies ?? []} prep={c.steps.filter(s => s.role !== 'reviewer').length} rev={c.steps.filter(s => s.role === 'reviewer').length} effort={d.effort} onStep={onStep} onEdit={onEdit} onRemove={onRemoveStep} />
}

const Head = ({ n, title, aside }: { n: number, title: string, aside?: React.ReactNode }) =>
  <div className="cwg-sh"><h2><span className="cwg-n big">{n}</span>{title}</h2>{aside}</div>

// 1. The objective, where the control sits between the business and the accounts, and the risk.
function Why ({ orgId, controlId, d, onEdit }: { orgId: string, controlId: string, d: any, onEdit?: (p: EditPart) => void }) {
  const c: Content = d.content; const ctl = d.control; const ex = useContext(Ex)
  const systems: { label: string, href?: string }[] = (d.dependencies ?? []).filter((x: any) => x.kind === 'system').map((x: any) => ({ label: x.ref ? `${x.ref}` : x.label, href: `/app/${orgId}${recordPath(x.resource, x.target_id)}` }))
  if (!systems.length && (c.system || ctl.system)) systems.push({ label: c.system || ctl.system })
  const reports = (d.dependencies ?? []).filter((x: any) => x.kind === 'report')
  const fslis: string[] = d.scope?.fslis ?? []; const accounts: string[] = d.scope?.accounts ?? []
  // Plain words first: the workflow's own objective, then the RCM's. The RCM description is how it is done, not why.
  const objective = c.objective || ctl.objective
  const full = (c.control || ctl.description || '').trim()
  const summary = shortSummary(full)
  // The owner's plain-terms picture, when it has all four boxes.
  const plain = c.plain?.flow?.length === 4 ? c.plain : null
  const [more, setMore] = useState(false)
  return <section className="card cwg-sec">
    <Head n={1} title="Why this control exists" aside={<div className="row" style={{ gap: 6 }}>{onEdit && <button className="btn sm" onClick={() => onEdit('why')}>Edit</button>}{!ex && <Link className="btn sm" href={`/app/${orgId}/control/${controlId}`}>Change in the RCM ›</Link>}</div>} />
    <div className="cwg-obj"><I n="flag" s={22} /><div><b>Control objective</b><p>{objective || <span className="muted">Not written yet: say in a sentence what this control makes sure of.</span>}</p></div></div>
    <h3 className="cwg-subh"><I n="arrow" s={14} />How it works, in plain terms</h3>
    {plain ? <div className="cwg-df plain" role="img" aria-label={plain.flow.map((b, k) => (k && b.via ? b.via + ' to ' : '') + b.title).join(', ') + '. ' + (plain.check || full)}>
      {plain.flow.map((b, k) => <Fragment key={k}>
        {k > 0 && <div className="cwg-dfa"><I n="arrow" /><small>{b.via}</small></div>}
        {k === 2 && plain.adjust && <div className="cwg-dfadj"><I n="pen" s={14} /><span>{plain.adjust}</span></div>}
        <div className={'cwg-dfb' + (k === 1 || k === 2 ? ' hl' : '')}><span className="cwg-dfi"><I n={['file', 'users', 'db', 'bank'][k]} s={15} /></span><b>{b.title}</b>{b.sub && <p>{b.sub}</p>}{b.tag && <span className="cwg-dftag">{b.tag}</span>}</div>
      </Fragment>)}
      <div className="cwg-dfc"><I n="shield" s={18} /><span><b>This control:</b> {plain.check || summary || 'checks the two agree.'}</span></div>
    </div> : <>
    <div className="cwg-df" role="img" aria-label={`The business activity is recorded in ${systems.map(s => s.label).join(' and ') || 'the system'}, which feeds ${fslis.join(', ') || 'the accounts'} and then the financial statements. This control checks the step in between.`}>
      <div className="cwg-dfb"><span className="cwg-dfi"><I n="file" s={15} /></span><b>{ctl.sub_process || ctl.process || 'The business activity'}</b><p>{c.before ? `Before it: ${c.before}` : ctl.process && ctl.sub_process ? ctl.process : 'Where the transactions start'}</p></div>
      <div className="cwg-dfa"><I n="arrow" /><small>recorded in</small></div>
      <div className="cwg-dfb hl"><span className="cwg-dfi"><I n="db" s={15} /></span><b>{systems.length ? systems.map(s => s.label).join(' · ') : 'The system'}</b><p>{reports.length ? `Reports used: ${reports.map((r: any) => r.ref).join(', ')}` : 'Where the records are kept'}</p></div>
      <div className="cwg-dfa"><I n="arrow" /><small>posted to</small></div>
      <div className="cwg-dfb hl"><span className="cwg-dfi"><I n="users" s={15} /></span><b>{fslis.length ? fslis.slice(0, 3).join(' · ') : 'The accounts'}</b><p>{accounts.length ? `GL ${accounts.slice(0, 4).join(', ')}${accounts.length > 4 ? '…' : ''}` : 'The balances in the general ledger'}</p>{c.after && <p><b>After it:</b> {c.after}</p>}</div>
      <div className="cwg-dfa"><I n="arrow" /><small>reported in</small></div>
      <div className="cwg-dfb"><span className="cwg-dfi"><I n="bank" s={15} /></span><b>Financial statements</b><p>What investors and auditors see</p></div>
      <div className="cwg-dfc"><I n="shield" s={18} /><span><b>This control:</b> {more ? full : summary || 'checks the records and the accounts agree.'}{summary !== full && <> <button type="button" className="cwg-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show less' : 'Read the full description'}</button></>}</span></div>
    </div>
    </>}
    <div className="cwg-risk">
      <div className="cwg-rh"><I n="alert" s={22} /><div><b>Risk covered</b><p>{c.risk || ctl.risk_description || 'No risk in the RCM yet.'}</p></div></div>
      {(fslis.length > 0 || (d.scope?.entities ?? []).length > 0) && <div className="cwg-imp">
        <div className="cwg-imt">If it fails, it can affect</div>
        {fslis.length > 0 && <div className="cwg-im"><I n="bank" /><div><b>{fslis.join(', ')}</b><span>The balances this control protects in the financial statements.</span></div></div>}
        {(d.scope?.entities ?? []).length > 0 && <div className="cwg-im"><I n="users" /><div><b>{d.scope.entities.join(', ')}</b><span>The entities whose accounts are in scope.</span></div></div>}
      </div>}
      {c.relied_on_by.length > 0 && <div className="cwg-also">
        <div className="cwg-imt">It can also affect other controls</div>
        <ul>{c.relied_on_by.map((x, k) => <li key={k}><I n="shield" s={16} /><div><b>{x.name}</b>{x.why && <span>{x.why}</span>}</div></li>)}</ul>
      </div>}
    </div>
  </section>
}

// 2. Access, guides, templates, a good example, and where the evidence goes.
function Need ({ c, onEdit }: { c: Content, onEdit?: (p: EditPart) => void }) {
  const ex = useContext(Ex)
  const L = ({ l }: { l: { label: string, url: string | null } }) => ex ? <span className="cwg-lk"><I n="file" s={14} /><span>{l.label}</span></span> : l.url
    ? <a className="cwg-lk" href={l.url} target="_blank" rel="noopener noreferrer"><I n="file" s={14} /><span>{l.label}</span><I n="ext" s={12} /></a>
    : <span className="cwg-lk off"><I n="file" s={14} /><span>{l.label}</span><span className="badge in_review">Link to add</span></span>
  const box = (icon: string, tone: string, title: string, body: React.ReactNode, sum?: string) =>
    <div className="cwg-nb"><div className="cwg-nh"><span className={'cwg-ic ' + tone}><I n={icon} s={15} /></span>{title}{sum && <span className="cwg-sum">{sum}</span>}</div><div className="cwg-nbody">{body}</div></div>
  const none = <span className="small muted">None yet</span>
  return <section className="card cwg-sec">
    <Head n={2} title="What you need to start" aside={onEdit && <div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => onEdit('before')}>Edit</button><button className="btn sm" onClick={() => onEdit('evidence')}>Edit evidence</button></div>} />
    <div className="cwg-need">
      {box('lock', 'steel', 'Access', <>{c.access.items.length ? <ul className="cwg-acc">{c.access.items.map((x, k) => <li key={k}>{x}</li>)}</ul> : none}{c.access.request && <L l={c.access.request} />}</>, c.access.items.length ? `${c.access.items.length} needed` : undefined)}
      {box('book', 'slate', 'Guides', c.guides.length ? c.guides.map((g, k) => <L key={k} l={g} />) : none)}
      {box('shield', 'steel', 'Company policies', (c.policies ?? []).length ? c.policies.map((g, k) => <L key={k} l={g} />) : <span className="small muted">None linked yet: the company’s own policy this control follows, on the intranet</span>)}
      {box('layout', 'brand', 'Templates', c.templates.length ? c.templates.map((g, k) => <L key={k} l={g} />) : none)}
      {box('star', 'good', 'Good example', <>{c.good.items.length > 0 && <ul className="cwg-acc">{c.good.items.slice(0, 3).map((x, k) => <li key={k}>{x}</li>)}</ul>}{c.good.examples.map((g, k) => <L key={k} l={g} />)}{!c.good.items.length && !c.good.examples.length && none}</>)}
      {box('folder', 'brand', 'Evidence location', <><L l={{ label: ex ? 'AR-REC-01 folder, a subfolder for each month' : 'Evidence folder', url: c.evidence_folder }} />
        {c.evidence.length > 0 && <ul className="cwg-acc">{c.evidence.map((e, k) => <li key={k}>{e.title}</li>)}</ul>}</>)}
    </div>
  </section>
}

// 3. Timing, then the steps as a vertical flow in bands (preparer, reviewer) beside the
// selected step's full procedure, as in a printed SOP: what to do, checks, report, evidence.
function How ({ c, deps, prep, rev, effort, onStep, onEdit, onRemove }: { c: Content, deps: { kind: string, target_id: string, ref: string, name: string }[], prep: number, rev: number, effort: any, onStep: (i: number) => void, onEdit?: (p: EditPart) => void, onRemove?: (i: number) => void }) {
  const steps = c.steps
  const lastPrep = steps.map(s => s.role).lastIndexOf('preparer')
  const f = useMemo(() => workflowFlow(steps), [steps])
  // What can be selected, in the order drawn: each step, and each decision.
  const order = f.boxes.filter(b => b.kind !== 'end').map(b => b.key)
  const [sel, setSel] = useState(order[0] ?? '')
  const cur = order.includes(sel) ? sel : order[0]
  // The systems the control relies on: the workflow's own words, then the IT dependencies recorded for it.
  const systems = [...new Set([...(c.system || '').split(/,|;| and /i), ...deps.filter(x => x.kind === 'system').map(x => x.name)].map(x => x.trim()).filter(x => x && x !== 'Not in the inventory'))]
  const reps = deps.filter(x => x.kind === 'report' && x.ref !== '?')
  // The reports a step uses, as the guide tags them: its report's technical name, the inventory report it is linked to, and any report it names.
  const repOf = (st: Content['steps'][number]) => {
    const text = [st.title, st.summary, ...st.todo].join(' ').toLowerCase()
    const named = reps.filter(r => r.target_id === st.report_id || text.includes(r.ref.toLowerCase()) || (r.name.length > 6 && text.includes(r.name.toLowerCase()))).map(r => r.ref)
    const refs = [...text.matchAll(/\b(rpt|rep|ipe)[-_ ]?\d+[a-z0-9-]*/gi)].map(m => m[0].toUpperCase())
    return [...new Set([st.report?.technical_name, ...named, ...refs].filter(Boolean) as string[])]
  }
  // The systems a step names, as the guide tags them; the report's own system first.
  const sysOf = (st: Content['steps'][number]) => {
    const text = [st.title, st.summary, ...st.todo].join(' ').toLowerCase()
    const named = systems.filter(x => text.includes(x.split(/\s+/)[0].toLowerCase()))
    const all = [...new Set([st.report?.source, ...named].filter(Boolean) as string[])]
    // "SAP" and "SAP S/4HANA" are one system: the fuller name is kept.
    const one = all.filter(x => !all.some(y => y !== x && y.toLowerCase().startsWith(x.toLowerCase())))
    return one.length ? one : st.where === 'system' && systems[0] ? [systems[0]] : []
  }
  const t = c.timing
  return <section className="card cwg-sec hw">
    <Head n={3} title="How to perform the control" aside={<div className="hw-legend">
      <span className="hw-tag sys"><I n="db" s={12} />IT system</span><span className="hw-tag rep"><I n="file" s={12} />Report / file</span>
      {onEdit && <button className="btn sm" onClick={() => onEdit('steps')}>Edit steps</button>}</div>} />
    <div className="hw-timing" aria-label="Timing">
      <span className="hw-tl"><I n="calendar" s={14} />Timing</span>
      <div className="hw-ms"><span className="d">{t?.start || c.frequency_note || 'Each period'}</span><span><b>{t?.start_what || 'Control runs'}</b>{t?.start_note || 'Data and reports ready'}</span></div>
      <I n="arrow" s={16} />
      <div className="hw-ms p"><span className="d">{t?.submit || 'Preparer'}</span><span><b>Preparer submits</b>{prep ? `Step${lastPrep > 0 ? `s 1 to ${lastPrep + 1}` : ' 1'} done · about ${mins(effort.preparer)}` : 'No preparer steps yet'}</span></div>
      <I n="arrow" s={16} />
      <div className="hw-ms r"><span className="d">{t?.approve || 'Reviewer'}</span><span><b>Reviewer approves</b>{rev ? `Step${rev > 1 ? 's' : ''} ${steps.map((s, i) => s.role === 'reviewer' ? i + 1 : 0).filter(Boolean).join(', ')} done, control complete` : 'No reviewer step yet'}</span></div>
    </div>
    {!steps.length ? <div className="cwp-placeholder"><b>No steps yet</b><span>Draft them under “Build and sign off”.</span></div> : <div className="hw-grid">
      <div className="hw-left">
        <div className="hw-fcwrap"><div className="hw-fc" style={{ width: f.width, height: f.height }}>
          <svg className="hw-wires" width={f.width} height={f.height} viewBox={`0 0 ${f.width} ${f.height}`} aria-hidden="true">
            <defs><marker id="hw-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="hw-ah" /></marker>
              <marker id="hw-ahn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="hw-ahn" /></marker></defs>
            {f.lanes.map(l => <rect key={l.role} x="2" y={l.y + 2} width={f.width - 4} height={l.h - 4} rx="10" className={'hw-band ' + l.role} />)}
            {f.edges.map((e, i) => <g key={i}><path d={e.d} className={e.no ? 'no' : ''} markerEnd={`url(#${e.no ? 'hw-ahn' : 'hw-ah'})`} />
              {e.label && <text x={e.lx} y={e.ly} className={e.no ? 'no' : 'yes'}>{e.label}</text>}</g>)}
          </svg>
          {f.lanes.map(l => <span key={l.role} className={'hw-bl ' + l.role} style={{ top: l.y + 12, left: 14 }}><I n={l.role === 'reviewer' ? 'eye' : 'user'} s={13} />{l.role === 'reviewer' ? 'Reviewer' : 'Preparer'}</span>)}
          {f.boxes.map(b => {
            const pos = { left: b.x, top: b.y, width: b.w, height: b.h }
            if (b.kind === 'end') return <span key={b.key} className="hw-end" style={pos}><span><I n="checkc" s={15} />Control complete</span></span>
            const st = steps[b.step!]
            if (b.kind === 'decision') return <button key={b.key} type="button" className="hw-dia" style={pos} aria-pressed={cur === b.key} onClick={() => setSel(b.key)}>
              <span>{decisionLabel(st.if_fails, st.title)}<small>{decisionNote(st.if_fails, st.title)}</small></span></button>
            const exc = /exception/i.test(st.category)
            return <button key={b.key} type="button" className={'hw-node' + (st.role === 'reviewer' ? ' r' : '') + (exc ? ' x' : '')} style={pos} aria-pressed={cur === b.key} onClick={() => setSel(b.key)}>
              <span className="nt"><span className="num">{b.step! + 1}</span><span>{st.title}</span></span>
              <span className="meta">{sysOf(st).map(x => <span key={x} className="hw-tag sys"><I n="db" s={11} />{x}</span>)}{repOf(st).map(x => <span key={x} className="hw-tag rep"><I n="file" s={11} />{x}</span>)}</span>
              <span className="tm"><I n="clock" s={13} />{st.minutes} min</span>
            </button>
          })}
        </div></div>
        <p className="hw-hint"><I n="pointer" s={14} />Select a step to see the procedure.</p>
      </div>
      <Detail c={c} f={f} order={order} cur={cur} sysOf={sysOf} repOf={repOf} onSel={setSel} onStep={onStep} onRemove={onRemove && (j => { onRemove(j); setSel(order[0]) })} />
    </div>}
    {c.problem.summary && <div className="cwp-problem"><I n="alert" s={22} /><p><b>Found a problem?</b> {c.problem.summary}</p>{onEdit && <button className="btn sm" onClick={() => onEdit('problem')}>Edit</button>}</div>}
  </section>
}

// The selected step, or decision, in full: as the workflow guide shows it.
function Detail ({ c, f, order, cur, sysOf, repOf, onSel, onStep, onRemove }: { c: Content, f: ReturnType<typeof workflowFlow>, order: string[], cur: string, sysOf: (s: Content['steps'][number]) => string[], repOf: (s: Content['steps'][number]) => string[],
  onSel: (k: string) => void, onStep: (k: number) => void, onRemove?: (k: number) => void }) {
  const box = f.boxes.find(b => b.key === cur)!
  const i = order.indexOf(cur)
  const nav = <div className="navb"><button type="button" disabled={i <= 0} onClick={() => onSel(order[i - 1])}><I n="chevl" s={14} />Previous</button><button type="button" disabled={i >= order.length - 1} onClick={() => onSel(order[i + 1])}>Next<I n="chev" s={14} /></button></div>
  const st = c.steps[box.step!]
  if (box.kind === 'decision') {
    // Where No and Yes lead: the investigation under the decision, and the step after it.
    const after = f.boxes.slice(f.boxes.indexOf(box) + 1).filter(b => b.kind === 'step')
    const no = after[0]; const yes = after[1]
    return <div className="hw-detail d" aria-live="polite">
      <div className="dh"><span className="num">?</span><div><h3>{decisionLabel(st.if_fails, st.title)}</h3><div className="tags"><span className="hw-tag t"><I n="help" s={12} />Decision</span><span className="hw-tag t">After step {box.step! + 1}</span></div></div>{nav}</div>
      <div className="db">
        <h4><I n="alert" s={14} />Any of these means No</h4>
        <ul className="crit">{st.if_fails.map(x => <li key={x}><I n="alert" s={14} /><span>{x}</span></li>)}</ul>
        <h4><I n="arrow" s={14} />Then</h4>
        <ul className="crit"><li className="yes"><I n="checkc" s={14} /><span><b>Yes:</b> {yes ? `go to step ${yes.step! + 1}, ${c.steps[yes.step!].title.toLowerCase()}` : 'the control is complete'}</span></li>
          <li className="no"><I n="alert" s={14} /><span><b>No:</b> {no ? `go to step ${no.step! + 1}, ${c.steps[no.step!].title.toLowerCase()}` : 'investigate before going on'}</span></li></ul>
        {st.why && <><h4><I n="help" s={14} />Why it matters</h4><p className="why">{st.why}</p></>}
      </div>
    </div>
  }
  const k = box.step!; const sample = useContext(Ex)?.samples[k]
  const r = st.role === 'reviewer'; const x = /exception/i.test(st.category)
  const rep = st.report
  const kv = (rep ? [['Report', rep.technical_name], ['System', rep.source], ['Parameters', rep.parameters], ['Date field', rep.date_field], ['Date range', rep.date_range], ['Key fields', rep.fields.join(', ')], ['Entities', rep.entities.join(', ')], ['Extraction', rep.extract], ['Save as', rep.save_as]] : [])
    .filter(([, v]) => v) as [string, string][]
  const img = !!st.example.link?.url && /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(st.example.link.url)
  // A step's conditions show on its decision; a step without one shows them here.
  const hasDecision = f.boxes.some(b => b.kind === 'decision' && b.step === k)
  return <div className={'hw-detail' + (r ? ' r' : x ? ' x' : '')} aria-live="polite">
    <div className="dh"><span className="num">{k + 1}</span>
      <div><h3>{st.title}</h3><div className="tags">{r ? <span className="hw-tag rv"><I n="eye" s={12} />Reviewer</span> : <span className="hw-tag p"><I n="user" s={12} />Preparer</span>}
        {sysOf(st).map(s => <span key={s} className="hw-tag sys"><I n="db" s={12} />{s}</span>)}{repOf(st).map(s => <span key={s} className="hw-tag rep"><I n="file" s={12} />{s}</span>)}
        <span className="hw-tag t"><I n="clock" s={12} />{st.minutes} min</span></div></div>
      {nav}</div>
    <div className="db">
      {st.summary && <p className="lead">{st.summary}</p>}
      {st.todo.length > 0 && <><h4><I n="list" s={14} />What to do</h4><ol className="todo">{st.todo.map((t, j) => <li key={j}><span>{t}</span></li>)}</ol></>}
      {kv.length > 0 && <><h4><I n="db" s={14} />Report parameters</h4><dl className="kv">{kv.map(([a, b]) => <Fragment key={a}><dt>{a}</dt><dd>{b}</dd></Fragment>)}</dl></>}
      {!hasDecision && st.if_fails.length > 0 && <div className="note bad"><I n="alert" s={14} /><span><b>If a check fails, it is an exception.</b> {st.if_fails.join(' · ')}</span></div>}
      {st.mistake && <div className={'note ' + (x ? 'bad' : 'warn')}><I n="alert" s={14} /><span>{st.mistake}</span></div>}
      {st.why && !hasDecision && <div className="note warn"><I n="help" s={14} /><span>{st.why}</span></div>}
      <h4><I n="image" s={14} />What good evidence looks like</h4>
      {sample ? <><SampleWindow s={sample} />{st.evidence_needed && <p className="good">{st.evidence_needed}</p>}</> : img ? <><img src={st.example.link!.url!} alt={st.example.caption || `Example for step ${k + 1}`} className="hw-img" />{st.evidence_needed && <p className="good">{st.evidence_needed}</p>}</>
        : <div className="shot"><I n="image" s={30} /><b>{st.example.caption || 'Screenshot to be added'}</b><span>{st.evidence_needed || 'A screenshot or annotated file, added under Build and sign off.'}</span>
          {st.example.link?.url && <a href={st.example.link.url} target="_blank" rel="noopener noreferrer">Open the example ↗</a>}
          {onRemove && <button type="button" className="btn sm primary" onClick={() => onStep(k)}>Add a screenshot</button>}</div>}
      {!sample && <div className="row" style={{ gap: 8, marginTop: 14 }}><button type="button" className="btn sm" onClick={() => onStep(k)}>Record the time it took ›</button>
        {onRemove && <button type="button" className="btn sm danger" onClick={() => onRemove(k)}>Remove this step</button>}</div>}
    </div>
  </div>
}

// 4. Who to ask, the usual questions, and a way to ask one.
function Unsure ({ orgId, controlId, d }: { orgId: string, controlId: string, d: any }) {
  const c: Content = d.content; const ctl = d.control
  const people: { q: string, name: string, role: string, tone: string }[] = []
  if (ctl.owner) people.push({ q: 'Differences or how to do it', name: ctl.owner, role: 'Control owner', tone: 'brand' })
  if (d.workflow?.reviewer) people.push({ q: 'Review or approval', name: d.workflow.reviewer, role: 'Reviewer', tone: 'steel' })
  for (const p of (d.preparers ?? []).filter((x: string) => x !== ctl.owner).slice(0, 1)) people.push({ q: 'Doing it with you', name: p, role: 'Preparer', tone: 'brand' })
  const faq: { q: string, a: React.ReactNode }[] = []
  if (c.problem.summary || c.problem.what_to_do.length) faq.push({ q: 'I found a problem. What do I do?', a: c.problem.what_to_do.length ? <ol>{c.problem.what_to_do.map((x, k) => <li key={k}>{x}</li>)}</ol> : c.problem.summary })
  c.steps.forEach((s, k) => { if (s.if_fails.length) faq.push({ q: `A check fails in step ${k + 1}, ${s.title.toLowerCase()}. What now?`, a: <ul>{s.if_fails.map((x, j) => <li key={j}>{x}</li>)}</ul> }) })
  c.steps.forEach((s, k) => { if (s.mistake) faq.push({ q: `What do people get wrong in step ${k + 1}?`, a: s.mistake }) })
  const [q, setQ] = useState(''); const [state, setState] = useState(''); const ex = useContext(Ex)
  const ask = async () => {
    if (ex) { setState('In the example nothing is sent. In a real workflow your question goes to the compliance team.'); return }
    setState('busy')
    try { await api(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: 'control', about_id: controlId, subject: `Question on ${ctl.control_ref}`.slice(0, 200), body: q.trim() } }); setQ(''); setState('sent') }
    catch (e: any) { setState(e.message) }
  }
  return <section className="card cwg-sec">
    <Head n={4} title="Where to go if you’re unsure" />
    <div className="cwg-help">
      {people.map(p => <div key={p.role} className="cwg-hc"><span className="cwg-q">{p.q}</span><div className="cwg-who"><span className={'cwg-av ' + p.tone}>{initials(p.name)}</span><div><b>{p.name}</b><span>{p.role}</span></div></div></div>)}
      <div className="cwg-hc"><span className="cwg-q">SOX approach or audit requests</span><div className="cwg-who"><span className="cwg-av slate"><I n="shield" s={14} /></span><div><b>Compliance team</b><span>Second line</span></div></div></div>
    </div>
    {faq.length > 0 && <div className="cwg-faq">{faq.slice(0, 6).map((f, k) => <details key={k}><summary><I n="chev" s={14} />{f.q}</summary><div>{f.a}</div></details>)}</div>}
    <div className="cwg-ask">
      <label className="cwg-subh" htmlFor="cwg-q"><I n="chat" s={14} />Ask a question about this control</label>
      <textarea id="cwg-q" rows={2} value={q} placeholder="Your question goes to the compliance team, on this control" onChange={e => { setQ(e.target.value); if (state !== 'busy') setState('') }} />
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="small">{state === 'sent' ? <span style={{ color: 'var(--good)' }}>✓ Sent. The answer arrives in the conversation on the control.</span> : state && state !== 'busy' ? <span style={{ color: 'var(--bad)' }}>{state}</span> : ''}</span>
        <button className="btn primary sm" disabled={!q.trim() || state === 'busy'} onClick={ask}>Send</button></div>
    </div>
  </section>
}

// 5. Tools to check your work: the checklist opens from its button (kept in this browser);
// the others are still to come.
function Support ({ controlId, c }: { controlId: string, c: Content }) {
  const period = new Date().toISOString().slice(0, 7)
  const key = `pf-check-${controlId}-${period}`
  const items = useMemo(() => c.steps.flatMap((s, k) => (s.todo.length ? s.todo : [s.title]).map((t, j) => ({ id: `${k}.${j}`, step: k + 1, t }))), [c.steps])
  const [done, setDone] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => { try { setDone(JSON.parse(store.get(key) ?? '[]')) } catch { setDone([]) } }, [key])
  const toggle = (id: string) => setDone(x => { const n = x.includes(id) ? x.filter(y => y !== id) : [...x, id]; store.set(key, JSON.stringify(n)); return n })
  const label = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const ticked = done.filter(x => items.some(i => i.id === x)).length
  return <section className="card cwg-sec">
    <Head n={5} title="Peace of mind" aside={<p className="small muted" style={{ margin: 0 }}>Check your work before you submit</p>} />
    <div className="cwg-tools">
      <button type="button" className="cwg-tool" aria-expanded={open} onClick={() => setOpen(!open)} disabled={!items.length}>
        <span className="cwg-ic brand"><I n="list" s={20} /></span>
        <span><b>Checklist for {label}</b><span>{items.length ? `Every action in the steps, to tick off as you go. ${ticked ? `${ticked} of ${items.length} done.` : ''}` : 'Made from the steps, once they are written.'}</span></span>
        <span className="cwg-tag p">{open ? 'Close' : 'Open'}</span>
      </button>
      <div className="cwg-tool off"><span className="cwg-ic good"><I n="spark" s={20} /></span><span><b>Pre-check my evidence</b><span>Compares what you attach with the evidence each step needs, and flags anything missing.</span></span><span className="badge draft">Planned</span></div>
      <div className="cwg-tool off"><span className="cwg-ic warn"><I n="bell" s={20} /></span><span><b>Set a reminder</b><span>A reminder each period so the control is done on time{c.frequency_note ? ` (${c.frequency_note.toLowerCase()})` : ''}.</span></span><span className="badge draft">Planned</span></div>
    </div>
    {open && items.length > 0 && <div className="cwg-check">
      <div className="row" style={{ justifyContent: 'space-between' }}><b><I n="list" s={16} /> Checklist for {label}</b><span className="small muted">{ticked} of {items.length} done · kept on this device</span></div>
      <ul>{items.map(it => <li key={it.id}><label><input type="checkbox" checked={done.includes(it.id)} onChange={() => toggle(it.id)} /><span className="cwg-cs">Step {it.step}</span><span>{it.t}</span></label></li>)}</ul>
    </div>}
  </section>
}
