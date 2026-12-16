'use client'
// What sits behind one step of a flowchart, as a pop-up: a control's status,
// people, risk and what it relies on; a risk's controls; a report's or AI tool's
// reliance; a system's reach; a plain step's place in the process.
import { recordPath } from '@/lib/domain/navigation'
import Link from 'next/link'
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import type { FlowNode } from '@/lib/domain/types'

export type FlowCtx = { controls: Record<string, any>, reports: Record<string, any>, ai: Record<string, any>, systems: Record<string, any>, risks: Record<string, any>, assessments?: Record<string, any>, teams?: string[] }
type Item = { label: string, sub: string, status: string, tone: Tone, to?: string, href?: string }
type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'plain'
const k = (v: string | null | undefined) => String(v ?? '').trim().toLowerCase()
export const KIND_NAME: Record<string, string> = { start: 'Start', end: 'End', step: 'Step', decision: 'Decision', control: 'Control', risk: 'Risk', assessment: 'Risk assessment', system: 'IT system', report: 'Report (IPE)', interface: 'Interface', ai: 'AI', vendor: 'Service organisation' }
export const KIND_TONE: Record<string, string> = { risk: 'var(--bad)', control: 'var(--brand-ink)', system: 'var(--steel)', report: 'var(--steel)', interface: 'var(--steel)', ai: 'var(--slate)', vendor: 'var(--slate)', decision: 'var(--brand-2)' }
const WF: Record<string, [string, Tone]> = { none: ['No workflow yet', 'plain'], draft: ['Workflow in draft', 'warn'], in_review: ['Workflow in review', 'warn'], approved: ['Workflow approved', 'ok'], archived: ['Workflow retired', 'plain'] }
const ST: Record<string, [string, Tone]> = { confirmed: ['Confirmed by owner', 'ok'], waiting: ['Owner to confirm', 'warn'], disputed: ['Owner disputes it', 'bad'] }
const REC: (s: string) => [string, Tone] = s => s === 'approved' ? ['Validated', 'ok'] : s === 'in_review' ? ['In review', 'warn'] : ['Not validated', 'bad']
const day = (v: string) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Find the record a step names: by its reference, else by its label. */
export function recordOf (ctx: FlowCtx | null, n: FlowNode) {
  if (!ctx) return null
  const m = n.kind === 'control' ? ctx.controls : n.kind === 'report' ? ctx.reports : n.kind === 'ai' ? ctx.ai : n.kind === 'system' ? ctx.systems : n.kind === 'risk' ? ctx.risks : n.kind === 'assessment' ? ctx.assessments ?? {} : null
  return m ? m[k(n.ref)] ?? m[k(n.label)] ?? null : null
}

type About = { kind: 'control' | 'report' | 'ai_use' | 'system', id: string, name: string, who: string }

function Ask ({ orgId, about, step }: { orgId: string, about: About, step: string }) {
  const [text, setText] = useState(''); const [state, setState] = useState<'' | 'busy' | 'sent' | string>('')
  const send = async () => {
    setState('busy')
    try {
      await api(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: about.kind, about_id: about.id, subject: `Flowchart question on ${about.name}: ${step}`.slice(0, 200), body: text.trim() } })
      setText(''); setState('sent')
    } catch (e: any) { setState(e.message) }
  }
  return <div className="fsp-ask">
    <label className="fsp-lab" htmlFor="fsp-ask">Ask about this step</label>
    <textarea id="fsp-ask" rows={2} value={text} placeholder={`Your question goes on ${about.name}, for ${about.who}`} onChange={e => { setText(e.target.value); if (state && state !== 'busy') setState('') }} />
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="small muted">{state === 'sent' ? '✓ Sent. The reply arrives in the conversation on the record.' : state && state !== 'busy' ? <span style={{ color: 'var(--bad)' }}>{state}</span> : ''}</span>
      <button type="button" className="btn sm primary" disabled={!text.trim() || state === 'busy'} onClick={send}>Send</button>
    </div>
  </div>
}

export function FlowStepPopup ({ orgId, node, nodes, lane, ctx, before, after, pos, canAsk, demo = false, onPick, onPrev, onNext, onClose }: {
  orgId: string, node: FlowNode, canAsk: boolean, /** An example: what it names has no page, but for the example control. */ demo?: boolean, nodes: FlowNode[], lane: string, ctx: FlowCtx | null, before: FlowNode[], after: FlowNode[], pos: string,
  onPick: (id: string) => void, onPrev: () => void, onNext: () => void, onClose: () => void
}) {
  const at = (p: string) => `/app/${orgId}${p}`
  const r = recordOf(ctx, node)
  const kind = node.kind ?? 'step'
  const tone = KIND_TONE[kind] ?? 'var(--ink-2)'
  // A record named on the chart: jump to its step there, else open its page.
  const onChart = (ref: string) => nodes.find(x => k(x.ref) === k(ref))?.id
  const chips: [string, Tone][] = []; const facts: [string, string][] = []; const lists: [string, Item[]][] = []
  let warn = ''; let steps: string[] = []; const actions: { label: string, href: string, primary?: boolean }[] = []
  if (!r && ['control', 'report', 'ai', 'system', 'risk'].includes(kind)) warn = ctx ? `${node.ref ?? node.label} is not in the ${kind === 'risk' ? 'RCM' : 'inventory'} yet. “Add them as drafts” below creates it.` : ''
  if (kind === 'control' && r) {
    chips.push(ST[r.state], WF[r.workflow]); if (r.key) chips.push(['Key', 'info'])
    if (r.lastRun) chips.push([`Last run ${r.lastRun.period} · ${r.lastRun.status === 'reviewed' ? 'reviewed' : r.lastRun.status}`, r.lastRun.status === 'reviewed' ? 'ok' : 'warn'])
    facts.push(['Owner', r.owner ?? 'Not matched'], ['Frequency', r.frequency ? r.frequency.replace(/_/g, ' ') : '–'], ['Preparer', r.preparers.join(', ') || '–'], ['Reviewer', r.reviewers.join(', ') || '–'])
    if (r.risk) { const rk = ctx?.risks[k(r.risk.ref)]; const n = rk?.controls.filter((x: any) => x.key).length ?? 0
      lists.push(['Covers', [{ label: r.risk.ref, sub: r.risk.desc ?? '', status: n <= 1 ? 'Only control' : `${n} key controls`, tone: n <= 1 ? 'warn' : 'ok', to: onChart(r.risk.ref) }]]) }
    if (r.relies.length) lists.push(['Relies on', r.relies.map((x: any) => { const [s, t] = REC(x.status)
      return { label: `${x.ref} ${x.name !== x.ref ? x.name : ''}`.trim(), sub: x.kind === 'report' ? (x.key ? 'Key report' : 'Report') : x.kind === 'ai' ? 'AI' : 'IT system', status: s, tone: t, to: onChart(x.ref) ?? onChart(x.name),
        href: x.kind === 'report' ? `/it-dependencies/reports/${x.id}` : x.kind === 'ai' ? recordPath('ai-uses', x.id) : `/it-systems/${x.id}` } })])
    steps = r.steps
    actions.push({ label: 'Open the control', href: `/control/${r.id}`, primary: true }, { label: r.workflow === 'none' ? 'Create its workflow' : 'Open its workflow', href: `/workflow/${r.id}` })
  }
  if (kind === 'risk') {
    const list: any[] = r?.controls ?? []; const key = list.filter(x => x.key).length
    if (r?.desc) facts.push(['Risk', r.desc])
    if (!list.length) warn = 'No control in the RCM addresses this risk.'
    else if (key <= 1) warn = `Covered by ${key ? 'one key control only' : 'no key control'}. If ${list[0].ref} fails, nothing else catches it.`
    lists.push(['Controls that address it', list.map(x => ({ label: `${x.ref} ${x.name}`, sub: x.key ? 'Key control' : 'Not key', status: x.key ? 'Key' : 'Not key', tone: x.key ? 'info' : 'plain', to: onChart(x.ref), href: `/control/${x.id}` }))])
  }
  if (kind === 'report' && r) {
    const [s, t] = REC(r.status); chips.push([s, t]); if (r.key) chips.push(['Key report', 'info']); chips.push([r.itgc ? 'ITGCs in scope' : 'No ITGC testing', r.itgc ? 'ok' : 'warn'])
    if (r.purpose) facts.push(['What it is for', r.purpose])
    facts.push(['Source system', r.system ?? '–'], ['Last modified', r.lastModified ? day(r.lastModified) : '–'])
    lists.push(['Used in', r.usedIn.map((x: any) => ({ label: x.ref, sub: 'Control', status: onChart(x.ref) ? 'On this chart' : 'Elsewhere', tone: 'plain', to: onChart(x.ref), href: `/control/${x.id}` }))])
    actions.push({ label: 'Operator view', href: `/guide/report/${r.id}`, primary: true }, { label: 'Full record', href: `/it-dependencies/reports/${r.id}?tab=full` })
  }
  if (kind === 'ai' && r) {
    const [s, t] = REC(r.status); chips.push([s, t]); if (r.autonomy) chips.push([r.autonomy === 'suggest_only' ? 'Suggests only' : r.autonomy === 'acts_with_approval' ? 'Acts after approval' : 'Acts on its own', r.autonomy === 'acts_alone' ? 'warn' : 'info'])
    if (r.version) facts.push(['Version relied on', r.version])
    lists.push(['Used in', r.usedIn.map((x: any) => ({ label: x.ref, sub: 'Control', status: onChart(x.ref) ? 'On this chart' : 'Elsewhere', tone: 'plain', to: onChart(x.ref), href: `/control/${x.id}` }))])
    actions.push({ label: 'Operator view', href: `/guide/ai/${r.id}`, primary: true }, { label: 'Full record', href: `${recordPath('ai-uses', r.id)}?tab=full` })
  }
  if (kind === 'system' && r) {
    const [s, t] = REC(r.status); chips.push([s, t], [r.itgc ? 'ITGCs in scope' : 'Not in ITGC scope', r.itgc ? 'ok' : 'warn'])
    if (r.reports.length) lists.push(['Reports from it', r.reports.map((x: any) => ({ label: `${x.ref} ${x.name}`, sub: 'Report', status: onChart(x.ref) ? 'On this chart' : 'Elsewhere', tone: 'plain', to: onChart(x.ref), href: `/it-dependencies/reports/${x.id}` }))])
    lists.push(['Controls that rely on it', r.controls.map((x: any) => ({ label: x.ref, sub: 'Control', status: onChart(x.ref) ? 'On this chart' : 'Elsewhere', tone: 'plain', to: onChart(x.ref), href: `/control/${x.id}` }))])
    actions.push({ label: 'Open the system', href: `/it-systems/${r.id}`, primary: true })
  }
  if (kind === 'assessment' && r) { facts.push(['Why', r.desc], ['Owner', r.owner ?? '–'], ['Last reviewed', r.reviewed ?? '–']); actions.push({ label: 'Open the risk assessments', href: '/scope_risk/risk-assessments', primary: true }) }
  if (!['control', 'risk', 'report', 'ai', 'system', 'assessment'].includes(kind)) {
    facts.push(['Team', lane])
    if (before.length) facts.push(['Before', before.map(x => x.label).join('; ')])
    if (after.length) facts.push(['After', after.map(x => x.label).join('; ')])
    const ctls = [...before, ...after].filter(x => x.kind === 'control')
    if (ctls.length) lists.push(['Controls next to this step', ctls.map(x => { const c = recordOf(ctx, x); return { label: `${x.ref ?? ''} ${x.label}`.trim(), sub: 'Control', status: c ? ST[c.state][0] : 'Not in the RCM', tone: c ? ST[c.state][1] : 'bad', to: x.id } })])
  }
  // Questions go on the record behind the step; a plain step or a risk asks on the control next to it.
  const near = kind === 'risk' ? r?.controls?.[0] : !['control', 'report', 'ai', 'system'].includes(kind) ? [...before, ...after].map(x => x.kind === 'control' ? recordOf(ctx, x) : null).find(Boolean) : null
  const about: About | null = kind === 'control' && r ? { kind: 'control', id: r.id, name: `${r.ref}`, who: r.owner ?? 'the owner' }
    : kind === 'report' && r ? { kind: 'report', id: r.id, name: r.ref, who: 'the report owner' }
      : kind === 'ai' && r ? { kind: 'ai_use', id: r.id, name: r.ref, who: 'the AI owner' }
        : kind === 'system' && r ? { kind: 'system', id: r.id, name: r.ref, who: 'the system owner' }
          : near ? { kind: 'control', id: near.id, name: near.ref, who: near.owner ?? 'the owner of ' + near.ref } : null
  return <>
    <div className="scrim" onClick={onClose} />
    <div className="fsp" role="dialog" aria-modal="true" aria-label={node.label}>
      <div className="fsp-bar" style={{ background: tone }} />
      <div className="fsp-body">
        <div className="fsp-head">
          <div><span className="fsp-kind" style={{ color: tone }}>{KIND_NAME[kind] ?? 'Step'}{node.ref ? ` · ${node.ref}` : ''}</span><b>{node.label}</b><small>{lane}{r?.owner ? ` · owner ${r.owner}` : ''}</small></div>
          <button type="button" className="fsp-x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {chips.length > 0 && <div className="fsp-chips">{chips.map(([t, tn]) => <span key={t} className={'fsp-chip ' + tn}>{t}</span>)}</div>}
        {warn && <div className="fsp-warn">{warn}</div>}
        {facts.length > 0 && <dl className="fsp-facts">{facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
        {lists.map(([title, items]) => <div key={title} className="fsp-list"><span className="fsp-lab">{title}</span>
          {items.length ? items.map(it => { const inner = <><span><b>{it.label}</b><small>{it.sub}</small></span><span className={'fsp-chip ' + it.tone}>{it.status}</span></>
            return it.to ? <button key={it.label} type="button" className="fsp-item" onClick={() => onPick(it.to!)}>{inner}</button>
              : it.href && !demo ? <Link key={it.label} className="fsp-item" href={at(it.href)}>{inner}</Link> : <div key={it.label} className="fsp-item">{inner}</div> })
            : <div className="fsp-item none">None</div>}</div>)}
        {steps.length > 0 && <div className="fsp-list"><span className="fsp-lab">How the control is done</span><ol className="fsp-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
        {demo && kind === 'control' && <div className="row"><Link className="btn primary" href={at('/controls/example')}>Open the control</Link></div>}
        {demo && kind === 'report' && r && /^[0-9a-f-]{36}$/.test(r.id) && <div className="row"><Link className="btn primary" href={at(`/it-dependencies/reports/${r.id}`)}>Open the report →</Link></div>}
        {demo && kind === 'ai' && r && /^[0-9a-f-]{36}$/.test(r.id) && <div className="row"><Link className="btn primary" href={at(recordPath('ai-uses', r.id))}>Open the AI →</Link></div>}
        {!demo && actions.length > 0 && <div className="row">{actions.map(a => <Link key={a.label} className={'btn' + (a.primary ? ' primary' : '')} href={at(a.href)}>{a.label}</Link>)}</div>}
        {canAsk && about && <Ask key={node.id} orgId={orgId} about={about} step={node.label} />}
        <div className="fsp-foot"><span>{pos}</span><span className="row" style={{ gap: 6 }}><button type="button" className="btn sm" onClick={onPrev}>← Previous step</button><button type="button" className="btn sm" onClick={onNext}>Next step →</button></span></div>
      </div>
    </div>
  </>
}
