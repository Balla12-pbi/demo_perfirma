'use client'
// Editing a flowchart as it is read: the teams (lanes), then each step in order with
// where it goes next and what sits on it (controls, risks, systems, reports…).
// The chart above redraws as you type; nothing is saved until Save.
import { useMemo } from 'react'
import { ATTACHED_KINDS, newId, type EditModel, type EditStep } from '@/lib/domain/flowchart'
import type { FlowCtx } from './FlowStepPopup'

const STEP_KINDS: [EditStep['kind'], string][] = [['start', 'Start'], ['step', 'Step'], ['decision', 'Decision'], ['end', 'End']]
const ON_KIND: Record<typeof ATTACHED_KINDS[number], string> = { control: 'Control', risk: 'Risk', assessment: 'Risk assessment', system: 'IT system', report: 'Report (IPE)', interface: 'Interface', ai: 'AI', vendor: 'Service organisation' }

export function FlowchartEditor ({ model, onChange, ctx, busy, err, onSave, onCancel }: {
  model: EditModel, onChange: (m: EditModel) => void, ctx: FlowCtx | null, busy: boolean, err: string, onSave: () => void, onCancel: () => void
}) {
  const allIds = () => [...model.lanes.map(l => l.id), ...model.steps.flatMap(s => [s.id, ...s.on.map(a => a.id)])]
  const setStep = (i: number, patch: Partial<EditStep>) => onChange({ ...model, steps: model.steps.map((s, j) => j === i ? { ...s, ...patch } : s) })
  const move = (i: number, d: number) => { const s = [...model.steps]; const j = i + d; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; onChange({ ...model, steps: s }) }
  const removeStep = (i: number) => {
    const gone = model.steps[i]
    if (!window.confirm(`Remove “${gone.label || 'this step'}” and the arrows to it?`)) return
    onChange({ ...model, steps: model.steps.filter((_, j) => j !== i).map(s => ({ ...s, next: s.next.filter(n => n.to !== gone.id) })) })
  }
  const addStep = (after?: number) => {
    const id = newId('s', allIds()); const at = after ?? model.steps.length - 1
    const prev = model.steps[at]
    const step: EditStep = { id, label: '', kind: 'step', lane: prev?.lane ?? model.lanes[0]?.id ?? '', next: [], on: [] }
    const steps = [...model.steps]; steps.splice(at + 1, 0, step)
    // Joined in after the step before it, which keeps its own arrows too.
    if (prev && !prev.next.length) steps[at] = { ...prev, next: [{ to: id, label: '' }] }
    onChange({ ...model, steps })
  }
  const known = useMemo(() => {
    const refs = (o: Record<string, any> | undefined) => [...new Set(Object.entries(o ?? {}).map(([k, v]) => String(v?.ref ?? k)))].sort()
    return { control: refs(ctx?.controls), risk: refs(ctx?.risks), report: refs(ctx?.reports), system: refs(ctx?.systems), ai: refs(ctx?.ai) } as Record<string, string[]>
  }, [ctx])
  const usedLane = (id: string) => model.steps.some(s => s.lane === id)

  return <section className="card stack fce" aria-label="Edit the flowchart">
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <div><h2 style={{ margin: 0 }}>Edit the flowchart</h2><p className="small muted" style={{ margin: '2px 0 0' }}>The chart above changes as you edit. Saving makes a new version, and each team signs off its lane again.</p></div>
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button><button type="button" className="btn primary" disabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save as a new version'}</button></div>
    </div>
    {err && <div className="notice bad small">{err}</div>}

    <fieldset className="ed-group"><legend>Teams (one lane each)</legend>
      {model.lanes.map((l, i) => <div key={l.id} className="ed-row one">
        <input aria-label={`Team ${i + 1}`} list="fce-teams" value={l.team} placeholder={ctx?.teams?.length ? 'Pick one of the company’s teams' : 'Team, e.g. Credit control'} onChange={e => onChange({ ...model, lanes: model.lanes.map((x, j) => j === i ? { ...x, team: e.target.value } : x) })} />
        <button type="button" className="btn sm" disabled={model.lanes.length === 1 || usedLane(l.id)} title={usedLane(l.id) ? 'Move its steps to another team first' : undefined}
          aria-label={`Remove team ${l.team}`} onClick={() => onChange({ ...model, lanes: model.lanes.filter((_, j) => j !== i) })}>×</button></div>)}
      <datalist id="fce-teams">{(ctx?.teams ?? []).map(t => <option key={t} value={t} />)}</datalist>
      {ctx?.teams?.length ? <p className="small muted" style={{ margin: 0 }}>Teams come from the Team of the company’s people (Set-up → People). {model.lanes.filter(l => l.team.trim() && !ctx.teams!.includes(l.team.trim())).length > 0 && <span style={{ color: 'var(--warn)' }}>Not a company team: {model.lanes.filter(l => l.team.trim() && !ctx.teams!.includes(l.team.trim())).map(l => l.team).join(', ')}.</span>}</p>
        : <p className="small muted" style={{ margin: 0 }}>No teams recorded yet: give the company’s people a Team under Set-up → People, and they are offered here.</p>}
      <div><button type="button" className="btn sm" onClick={() => onChange({ ...model, lanes: [...model.lanes, { id: newId('lane', allIds()), team: '' }] })}>+ Add a team</button></div>
    </fieldset>

    <div className="stack" style={{ gap: 10 }}>
      <b>Steps</b>
      {model.steps.map((s, i) => <div key={s.id} className="fce-step">
        <div className="fce-head">
          <span className="fce-n">{i + 1}</span>
          <input aria-label={`Step ${i + 1}`} className="fce-label" value={s.label} placeholder="What happens, e.g. Enter the order in the ERP" onChange={e => setStep(i, { label: e.target.value })} />
          <select aria-label={`Type of step ${i + 1}`} value={s.kind} onChange={e => setStep(i, { kind: e.target.value as EditStep['kind'] })}>
            {STEP_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}{!STEP_KINDS.some(([k]) => k === s.kind) && <option value={s.kind}>{s.kind}</option>}</select>
          <select aria-label={`Team for step ${i + 1}`} value={s.lane} onChange={e => setStep(i, { lane: e.target.value })}>{model.lanes.map(l => <option key={l.id} value={l.id}>{l.team || 'Unnamed team'}</option>)}</select>
          <span className="fce-tools">
            <button type="button" className="btn sm" disabled={i === 0} aria-label="Move up" onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn sm" disabled={i === model.steps.length - 1} aria-label="Move down" onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn sm danger" aria-label={`Remove step ${i + 1}`} onClick={() => removeStep(i)}>×</button></span>
        </div>

        <div className="fce-body">
          <div className="fce-col"><span className="fce-sub">Goes next to</span>
            {s.next.map((n, k) => <div key={k} className="fce-line">
              <select aria-label="Next step" value={n.to} onChange={e => setStep(i, { next: s.next.map((x, j) => j === k ? { ...x, to: e.target.value } : x) })}>
                {model.steps.filter(x => x.id !== s.id).map(x => <option key={x.id} value={x.id}>{model.steps.indexOf(x) + 1}. {x.label || 'Untitled step'}</option>)}</select>
              <input aria-label="Arrow label" list="fce-labels" placeholder={s.kind === 'decision' ? 'Yes or No' : 'Label (optional)'} value={n.label} onChange={e => setStep(i, { next: s.next.map((x, j) => j === k ? { ...x, label: e.target.value } : x) })} />
              <button type="button" className="btn sm" aria-label="Remove arrow" onClick={() => setStep(i, { next: s.next.filter((_, j) => j !== k) })}>×</button></div>)}
            {!s.next.length && <span className="small muted">{s.kind === 'end' ? 'The end of the process.' : 'Nothing yet.'}</span>}
            {model.steps.length > 1 && <div><button type="button" className="btn sm" onClick={() => setStep(i, { next: [...s.next, { to: model.steps.find(x => x.id !== s.id && !s.next.some(n => n.to === x.id))?.id ?? model.steps.find(x => x.id !== s.id)!.id, label: s.kind === 'decision' ? (s.next.length ? 'No' : 'Yes') : '' }] })}>+ Add an arrow</button></div>}
          </div>
          <div className="fce-col"><span className="fce-sub">On this step</span>
            {s.on.map((a, k) => <div key={a.id} className="fce-line on">
              <select aria-label="Kind" value={a.kind} onChange={e => setStep(i, { on: s.on.map((x, j) => j === k ? { ...x, kind: e.target.value as typeof a.kind } : x) })}>
                {ATTACHED_KINDS.map(x => <option key={x} value={x}>{ON_KIND[x]}</option>)}</select>
              <input aria-label="Reference" list={`fce-ref-${a.kind}`} placeholder="Ref, e.g. OTC-02" value={a.ref} onChange={e => setStep(i, { on: s.on.map((x, j) => j === k ? { ...x, ref: e.target.value } : x) })} />
              <input aria-label="Name" placeholder="Name" value={a.label} onChange={e => setStep(i, { on: s.on.map((x, j) => j === k ? { ...x, label: e.target.value } : x) })} />
              <button type="button" className="btn sm" aria-label="Remove" onClick={() => setStep(i, { on: s.on.filter((_, j) => j !== k) })}>×</button></div>)}
            {!s.on.length && <span className="small muted">No control, risk or IT on this step.</span>}
            <div><button type="button" className="btn sm" onClick={() => setStep(i, { on: [...s.on, { id: newId('i', allIds()), kind: 'control', ref: '', label: '' }] })}>+ Add a control, risk or IT</button></div>
          </div>
        </div>
        <div><button type="button" className="fce-insert" onClick={() => addStep(i)}>+ Insert a step after this one</button></div>
      </div>)}
      {!model.steps.length && <div><button type="button" className="btn" onClick={() => addStep()}>+ Add the first step</button></div>}
    </div>

    <datalist id="fce-labels"><option value="Yes" /><option value="No" /><option value="Approved" /><option value="Rejected" /></datalist>
    {Object.entries(known).map(([k, refs]) => <datalist key={k} id={`fce-ref-${k}`}>{refs.map(r => <option key={r} value={r} />)}</datalist>)}
    <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancel</button><button type="button" className="btn primary" disabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save as a new version'}</button></div>
  </section>
}
