'use client'
// Analytics & Strategy's lenses, each its own sub-centre: efficiency and risk, worked out from the company's
// own workflows, reviewers, reports, risks and runs (each part says what it still needs), and what-if
// scenarios on the company's records. Data integrity has its own page.
import Link from 'next/link'
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import type { efficiency, risk } from '@/lib/domain/analyticsLenses'
import type { Coverage } from '@/lib/domain/analyticsCompany'
import { examples as exampleQs, subjectOf, trace, type ScenData, type Trace } from '@/lib/domain/scenario'
import { DotStrip, Donut, FieldMatrix, GroupBars, Heat, LimitBars, Scatter } from './AnalyticsCharts'

type Eff = ReturnType<typeof efficiency>; type Risk = ReturnType<typeof risk>
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const h = (n: number) => Math.round(n).toLocaleString('en-GB')
const FTE = 1650

export type Lens = 'efficiency' | 'risk' | 'scenario'
const LENS: Record<Lens, [string, string]> = {
  efficiency: ['Efficiency analytics', 'Programme effort that adds no assurance, and the hours a year that could be saved.'],
  risk: ['Risks to consider', 'Where the controls could fail: workload, risks covered by one control, and judgemental controls with a skills gap.'],
  scenario: ['Scenario', 'Ask what if: a system, report or vendor fails, or an owner leaves. Traced through this company’s RCM.']
}

// One lens of Analytics & Strategy, as its own sub-centre.
export function AnalyticsHub ({ orgId, lens, eff, rsk, own, scen, aiOn = false, canAsk = false }: {
  orgId: string, lens: Lens, own?: Coverage, eff?: Eff, rsk?: Risk, scen?: ScenData, aiOn?: boolean, canAsk?: boolean }) {
  const at = (p: string) => `/app/${orgId}${p}`
  const Own = () => <p className="an-sample">This company’s own records: its workflows (time per step), preparers and reviewers, reports and their key fields, the RCM’s risks and the control runs. A part with nothing to show says what it needs.</p>
  const Needs = ({ n, what }: { n: number, what: string }) => n ? null : <div className="notice small">Nothing to analyse yet: {what}</div>
  const repFrom = own?.reportSystem ? ` from ${own.reportSystem}` : ''

  return (
    <div className="an">
      <header className="an-head"><div className="small"><Link href={at('/analytics')}>← Analytics &amp; Strategy</Link></div><h1>{LENS[lens][0]}</h1><p>{LENS[lens][1]}</p></header>

      {lens === 'efficiency' && eff && own && <div className="stack">
        <Own />
        <p className="an-lead">Programme effort that adds no assurance. Savings are hours a year, from each control’s frequency and time per occurrence; {h(eff.total)} hours is about {(eff.total / FTE).toFixed(1)} full-time people.</p>
        <div className="stats">
          <div className="stat card"><span className="stat-label">Standardise review procedures</span><b className="stat-value">{h(eff.headline.standardise)} h</b><span className="small muted">a year · {h(eff.headline.centralise)} h if also centralised</span></div>
          <div className="stat card"><span className="stat-label">Reduce reviewers</span><b className="stat-value">{h(eff.headline.reviewers)} h</b><span className="small muted">a year, removing one reviewer</span></div>
          <div className="stat card"><span className="stat-label">Rationalise overlapping reports</span><b className="stat-value">{h(eff.headline.ar)} h</b><span className="small muted">a year, best option</span></div>
        </div>
        <section className="an-card wide"><span className="an-n">1</span><h2>Similar controls, different review procedures</h2>
          <Needs n={own.families} what="it needs two or more controls of the same type with their workflows timed step by step." />
          <p className="an-why">Checklist steps in each control, by family. A wide spread means entities review the same thing differently; the marker is the proposed standard.</p>
          <DotStrip rows={eff.families.map(f => ({ label: f.family, marker: f.std_steps, dots: f.controls.map(c => ({ v: c.steps, title: `${c.id} · ${c.entity}: ${c.steps} steps, ${c.hours} h each time` })) }))} max={16} unit="steps" markerLabel="Proposed standard" />
          <h3>Annual review hours</h3>
          <GroupBars rows={eff.families.map(f => ({ label: f.family, values: [f.current, f.standard, f.central] }))} unit="hours a year"
            series={[{ name: 'Today', cls: 'ac-s1' }, { name: 'Standardise', cls: 'ac-s2' }, { name: 'Standardise and centralise', cls: 'ac-s3' }]} />
          <div className="an-rec"><b>Recommendation</b><span>Agree one set of review steps, evidence and thresholds for each control type across entities. Move standardised controls to the shared service centre where it already runs the process. One standard also simplifies testing, walkthroughs and the external auditor’s reliance.</span></div></section>

        <section className="an-card wide"><span className="an-n">2</span><h2>Controls with more than 2 reviewers</h2>
          <Needs n={own.reviewers} what="it needs the reviewers of each key control, from the RCM or the control page." />
          <p className="an-why">With many reviewers, each assumes someone else checked, and reviews become a tick-box.</p>
          <div className="an-two">
            <div><h3>Key controls by number of reviewers</h3><Donut parts={eff.reviewers.dist.map((d, i) => ({ label: `${d.reviewers}${d.reviewers === 5 ? '+' : ''} reviewer${d.reviewers === 1 ? '' : 's'}`, n: d.controls, cls: d.reviewers >= 3 ? ['ac-s3', 'ac-s4', 'ac-s5'][d.reviewers - 3] : ['ac-s1', 'ac-s2'][i] }))} centre={String(eff.reviewers.threePlus)} sub="with 3 or more" /></div>
            <div><h3>Hours saved a year, by process</h3><GroupBars rows={eff.byProcess.map(p => ({ label: p.process, values: [p.save1, p.save2] }))} unit="hours a year" series={[{ name: 'Remove 1 reviewer', cls: 'ac-s2' }, { name: 'Remove 2 (keeping at least 1)', cls: 'ac-s1' }]} /></div>
          </div>
          <details className="an-more"><summary>The {eff.many.length} controls</summary><div className="table-wrap"><table><thead><tr><th>Control</th><th>Description</th><th>Process</th><th className="num">Reviewers</th><th>Frequency</th><th className="num">Hours per review</th><th className="num">Hours saved</th></tr></thead>
            <tbody>{eff.many.map(c => <tr key={c.id}><td className="mono">{c.id}</td><td>{c.name}</td><td>{c.process}</td><td className="num">{c.reviewers}</td><td>{c.freq}</td><td className="num">{c.hours}</td><td className="num">{h(c.save1)}–{h(c.save2)}</td></tr>)}</tbody></table></div></details>
          <div className="an-rec"><b>Recommendation</b><span>Confirm each review level is needed and write down what each reviewer checks. Make one person accountable, remove the levels that add nothing, and update the RCM and the evidence required.</span></div></section>

        <section className="an-card wide"><span className="an-n">3</span><h2>Overlapping reports{repFrom}</h2>
          <Needs n={own.reports} what="it needs two or more reports from the same system with their key fields recorded." />
          <p className="an-why">{eff.ar.reports.length} reports{repFrom} repeat the same core fields, yet each needs its own completeness and accuracy (IPE) work every time it is used.</p>
          <FieldMatrix fields={eff.ar.fields} reports={eff.ar.reports} />
          <h3>Annual IPE effort, by option</h3>
          <GroupBars rows={eff.ar.options.map(o => ({ label: o.option, values: [o.yearly] }))} unit="hours a year" series={[{ name: 'Hours a year to validate the reports', cls: 'ac-s1' }]} />
          <div className="table-wrap"><table><thead><tr><th>Option</th><th className="num">Reports</th><th className="num">One-off hours</th><th className="num">Hours a year</th><th className="num">Saving a year</th><th className="num">3-year net saving</th></tr></thead>
            <tbody>{eff.ar.options.map(o => <tr key={o.option}><td>{o.option}</td><td className="num">{o.reports}</td><td className="num">{h(o.oneOff)}</td><td className="num">{h(o.yearly)}</td><td className="num">{o.saving ? h(o.saving) : '–'}</td><td className="num">{o.net3 ? h(o.net3) : '–'}</td></tr>)}</tbody></table></div>
          <div className="an-rec"><b>Recommendation</b><span>Option 2: build one report with every field these controls need, and baseline it. Central automated IPE checks then replace each owner’s rework, and ITGCs over change keep it reliable.</span></div></section>
        <Assumptions />
      </div>}

      {lens === 'risk' && rsk && own && <div className="stack">
        <Own />
        <p className="an-lead">The fragile parts of the control set: overloaded people, single points of failure, and judgemental controls with a possible skills gap.</p>
        <div className="stats">
          <div className="stat card"><span className="stat-label">Over 10 controls in a month</span><b className="stat-value">{rsk.workload.peopleOver}</b><span className="small muted">{rsk.workload.reviewersOver} reviewers · {rsk.workload.preparersOver} preparers</span></div>
          <div className="stat card"><span className="stat-label">Significant risks with 1 control</span><b className="stat-value">{rsk.single.length}</b><span className="small muted">of {rsk.risks.length} significant risks</span></div>
          <div className="stat card"><span className="stat-label">Judgemental controls, skills gap</span><b className="stat-value">{rsk.flagged}</b><span className="small muted">of {rsk.judgement.length} judgemental controls</span></div>
        </div>
        <section className="an-card wide"><span className="an-n">1</span><h2>Overloaded people: more than 10 controls in a month</h2>
          <Needs n={own.workload} what="it needs the preparers and reviewers of each control, and its frequency." />
          <p className="an-why">Busiest month is {MON[rsk.workload.busiest.month]}, with {rsk.workload.busiest.total} controls due and {rsk.workload.busiest.over} people over the limit. {rsk.workload.excess} control occurrences a year sit above the limit: those are the ones to move to another person or week.</p>
          <div className="an-two">
            <div><h3>Each reviewer’s busiest month</h3><LimitBars rows={rsk.workload.rev.map(p => ({ label: p.person, v: p.peak, note: MON[p.peakMonth] }))} limit={10} unit="controls" /></div>
            <div><h3>Each preparer’s busiest month</h3><LimitBars rows={rsk.workload.prep.slice(0, 10).map(p => ({ label: p.person, v: p.peak, note: MON[p.peakMonth] }))} limit={10} unit="controls" /></div>
          </div>
          <h3>Controls due each month, reviewers</h3>
          <Heat rows={rsk.workload.rev.map(p => ({ label: p.person, months: p.months }))} months={MON} limit={10} />
          <div className="an-rec"><b>Recommendation</b><span>Move controls from flagged people to deputies. Move the controls that do not need to fall at quarter end to other weeks, and stagger month-end deadlines. Overload raises the risk of late or superficial performance.</span></div></section>
        <section className="an-card wide"><span className="an-n">2</span><h2>Risks covered by one key control</h2>
          <Needs n={own.risks} what="it needs the RCM’s risk IDs on the key controls." />
          <p className="an-why">If that one control fails, the risk is uncovered and the deficiency is likely to be significant.</p>
          <div className="table-wrap"><table><thead><tr><th>Risk</th><th>Account</th><th>The one control</th><th>Type</th><th>Last test</th></tr></thead>
            <tbody>{rsk.single.map(r => <tr key={r.id}><td><span className="mono">{r.id}</span> {r.risk}</td><td>{r.account}</td><td><span className="mono">{(r as any).control}</span> {(r as any).control_name}</td><td>{(r as any).type}</td>
              <td><span className={'badge ' + (String((r as any).last_test).startsWith('Deficiency') ? 'blocking' : 'approved')}>{(r as any).last_test}</span></td></tr>)}</tbody></table></div>
          <div className="an-rec"><b>Recommendation</b><span>Check whether another control partly covers the risk and could be made key. Otherwise add a complementary control (a detective analytic or a management review) or make the existing one more precise, and test these controls early in the year.</span></div></section>
        <section className="an-card wide"><span className="an-n">3</span><h2>Judgemental controls and owner skills</h2>
          {own.judgement > 0 && <div className="notice small">Found by what each control does (estimates, provisions, impairment, valuation, accruals). Owners’ qualifications, experience and training are not recorded in Perfirma, so none is flagged: confirm them with each owner.</div>}
          <Needs n={own.judgement} what="no key control looks judgemental (estimates, provisions, impairment, valuation)." />
          <p className="an-why">Estimates, impairment and provisions need owners with the right qualification and experience. Skills score: up to 2 for a relevant qualification, up to 2 for experience, 1 for recent training.</p>
          <div className="an-two">
            <Scatter points={rsk.judgement.map(j => ({ x: j.skill, y: j.judgement, label: `${j.id} ${j.name}`, flag: j.flag }))} />
            <div className="table-wrap"><table><thead><tr><th>Control</th><th>Owner</th><th className="num">Judgement</th><th>Qualification</th><th className="num">Years</th><th>Trained</th></tr></thead>
              <tbody>{rsk.judgement.map(j => <tr key={j.id} className={j.flag ? 'an-flag' : ''}><td>{j.flag && <span className="badge blocking" style={{ marginRight: 6 }}>Flag</span>}{j.name}</td><td>{j.owner}</td><td className="num">{j.judgement}</td><td>{j.qualification}</td><td className="num">{j.years}</td><td>{j.training ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div>
          </div>
          <div className="an-rec"><b>Recommendation</b><span>Confirm the qualification, experience and training of each owner. For flagged controls, add an expert reviewer, provide training or reassign ownership, and record the skills each judgemental control needs in the RCM so a change of owner is checked.</span></div></section>
        <Assumptions />
      </div>}

      {lens === 'scenario' && scen && <Scenario orgId={orgId} d={scen} aiOn={aiOn} canAsk={canAsk} />}
    </div>
  )
}

function Assumptions () {
  return <details className="an-more"><summary>Assumptions</summary><ul className="small">
    <li>Occurrences a year: monthly 12, quarterly 4, annual 1.</li>
    <li>Standardising moves each control in a family to the standard time per occurrence; controls already faster stay as they are. Centralising uses a lower central time.</li>
    <li>Removing a reviewer saves that reviewer’s time per occurrence; at least one reviewer is always kept.</li>
    <li>Reports today: 10 hours a year of validation each, plus 0.75 hours per control use a month. Option 1: 3 reports, 20 hours one-off each, 0.5 hours per use. Option 2: one baselined report, 80 hours one-off, 8 hours a year of change monitoring, 0.1 hours per use with central checks.</li>
    <li>Limit of 10 controls per person per month. One full-time person is 1,650 working hours a year.</li></ul></details>
}

// ── Scenario: a chat on the company's own records ──
type Msg = { who: 'me', text: string } | { who: 'perfirma', trace: Trace | null, ai?: string, aiErr?: string, note?: string }

function Scenario ({ orgId, d, aiOn, canAsk }: { orgId: string, d: ScenData, aiOn: boolean, canAsk: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState('')
  const ex = exampleQs(d)
  async function ask (question: string) {
    const text = question.trim(); if (!text || busy) return
    setQ(''); const hit = subjectOf(d, text); const t = hit ? trace(d, hit.kind, hit.id) : null
    const reply: Msg = { who: 'perfirma', trace: t, note: t ? undefined : 'No system, report, AI agent, BOT, service organisation or person in the RCM is named in the question, so there is nothing to trace.' }
    setMsgs(m => [...m, { who: 'me', text }, reply])
    if (!aiOn || !canAsk) return
    setBusy(true)
    try { const r = await api(`/api/orgs/${orgId}/analytics/scenario`, { method: 'POST', json: { question: text } }); setMsgs(m => m.map(x => x === reply ? { ...reply, ai: r.answer } : x)) }
    catch (e: any) { setMsgs(m => m.map(x => x === reply ? { ...reply, aiErr: e.message } : x)) } finally { setBusy(false) }
  }
  const options = [...d.systems.map(s => ['system', s]), ...d.reports.map(r => ['report', r])] as [string, { id: string, ref: string, name: string }][]
  return <div className="stack">
    <p className="an-lead">Ask a what-if question about this company’s RCM, or pick an example. Perfirma traces what is affected through the inventories{aiOn ? ', and Claude drafts an analysis from the same records.' : '. Switch AI on under Settings to get a drafted analysis too.'}</p>
    <div className="sc-chat">
      {!msgs.length && <div className="sc-empty"><b>Examples</b><div className="sc-ex">{ex.map(x => <button key={x} type="button" className="fchip-s" onClick={() => ask(x)}>{x}</button>)}</div></div>}
      {msgs.map((m, i) => m.who === 'me' ? <div key={i} className="sc-me">{m.text}</div> : <div key={i} className="sc-bot">
        {m.trace ? <TraceView orgId={orgId} t={m.trace} /> : <p className="muted" style={{ margin: 0 }}>{m.note}</p>}
        {m.ai && <div className="sc-ai"><span className="sc-aitag">Drafted by AI from this company’s records: check before acting</span><div className="sc-aitext">{m.ai}</div></div>}
        {m.aiErr && <p className="small muted" style={{ margin: 0 }}>AI analysis not available: {m.aiErr}</p>}
        {busy && i === msgs.length - 1 && !m.ai && !m.aiErr && <p className="small muted" style={{ margin: 0 }}>Drafting an analysis…</p>}
      </div>)}
      <form className="sc-ask" onSubmit={e => { e.preventDefault(); ask(q) }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="For example: what if BlackLine is unavailable at year end?" aria-label="Your question" />
        <button className="btn primary" disabled={busy || q.trim().length < 3}>Ask</button>
      </form>
      {msgs.length > 0 && <div className="sc-ex">{ex.slice(0, 4).map(x => <button key={x} type="button" className="fchip-s" onClick={() => ask(x)}>{x}</button>)}</div>}
    </div>
    <section className="an-card wide"><h2>System and report failure tracer</h2>
      <p className="an-why">Pick a system or a report to see what depends on it, directly and through what it produces.</p>
      <select value={pick} onChange={e => setPick(e.target.value)} style={{ maxWidth: 420 }} aria-label="System or report">
        <option value="">Choose a system or a report</option>
        <optgroup label="IT systems">{options.filter(o => o[0] === 'system').map(([, x]) => <option key={x.id} value={'system:' + x.id}>{x.ref} · {x.name}</option>)}</optgroup>
        <optgroup label="Reports">{options.filter(o => o[0] === 'report').map(([, x]) => <option key={x.id} value={'report:' + x.id}>{x.ref} · {x.name}</option>)}</optgroup>
      </select>
      {pick && (() => { const [k, id] = pick.split(':'); const t = trace(d, k as any, id); return t ? <TraceView orgId={orgId} t={t} /> : null })()}
    </section>
  </div>
}

function TraceView ({ orgId, t }: { orgId: string, t: Trace }) {
  const ctl = (c: { id: string, ref: string, name: string, key: boolean, owner: string | null }, via?: string) => <li key={c.id + (via ?? '')}>
    <Link className="mono" href={`/app/${orgId}/control/${c.id}`}>{c.ref}</Link> {c.name}{c.key && <span className="fl-key" style={{ marginLeft: 6 }}>KEY</span>}
    <span className="muted"> · {c.owner ?? 'no owner'}{via ? ` · via ${via}` : ''}</span></li>
  return <div className="sc-trace">
    <b>{t.subject.ref ? `${t.subject.ref} · ` : ''}{t.subject.name}</b><p style={{ margin: '2px 0 8px' }}>{t.headline}</p>
    <div className="sc-cols">
      {(t.direct.length > 0 || t.indirect.length > 0) && <div><h4>Controls affected</h4><ul>{t.direct.map(c => ctl(c))}{t.indirect.map(x => ctl(x.control, x.via))}</ul></div>}
      {t.dependencies.length > 0 && <div><h4>IT dependencies involved</h4><ul>{t.dependencies.map(x => <li key={x.kind + x.ref}><span className="muted">{x.kind}</span> <span className="mono">{x.ref}</span> {x.name}</li>)}</ul></div>}
      {t.risks.length > 0 && <div><h4>Risks exposed</h4><ul>{t.risks.map(r => <li key={r} className="mono">{r}</li>)}</ul>{t.owners.length > 0 && <><h4>Owners to tell</h4><ul>{t.owners.map(o => <li key={o}>{o}</li>)}</ul></>}</div>}
    </div>
    <h4>What to do</h4><ol>{t.actions.map(a => <li key={a}>{a}</li>)}</ol>
  </div>
}
