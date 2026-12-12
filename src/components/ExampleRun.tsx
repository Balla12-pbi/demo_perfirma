'use client'
// One control, done for one period and signed off: the steps, what each left behind, what the preparer
// confirmed and what the reviewer checked. A made-up example, laid out as a real confirmation is.
import Link from 'next/link'
import { useState } from 'react'
import { EX, EX_REVIEW, EX_STEPS, type Sample } from '@/lib/domain/example'

const total = EX_STEPS.reduce((n, s) => n + s.minutes, 0)
const JOURNEY: [string, string, string][] = [['Opened', 'Ledgers closed', '2 Nov'], ['Prepared', EX.preparer, '5 Nov, working day 4'], ['Reviewed', EX.reviewer, '6 Nov, working day 5'], ['Complete', 'On time', 'Due 6 Nov']]

export function ExampleRun ({ orgId }: { orgId: string }) {
  const [at, setAt] = useState(0); const s = EX_STEPS[at]
  return <>
    <header className="fl-head"><div><span className="fl-eyebrow">A completed example · sample data</span><h1>{EX.ref}, {EX.period}</h1>
      <p>{EX.name}. Choose a step to see what was done and the evidence it left. <Link href={`/app/${orgId}/controls/runs/example`}>See every period →</Link></p></div><span className="su-tag done xr-done">✓ Signed off, on time</span></header>
    <ol className="xr-path" aria-label="How it went">{JOURNEY.map(([t, who, when]) => <li key={t}><i aria-hidden="true">✓</i><b>{t}</b><span>{who}</span><small>{when}</small></li>)}</ol>
    <dl className="xr-facts">{([['Owner', EX.owner], ['Preparer', EX.preparer], ['Reviewer', EX.reviewer], ['Report used', `${EX.report} (${EX.reportRef})`], ['Took', `1 h ${total - 60} min, as estimated`]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>

    <section className="xr-grid" aria-label="The steps">
      <ol className="xr-steps">{EX_STEPS.map((x, i) => <li key={x.title}><button type="button" aria-pressed={i === at} onClick={() => setAt(i)}><i aria-hidden="true">✓</i><span><b>{i + 1}. {x.title}</b><small>{x.role === 'reviewer' ? 'Reviewer' : 'Preparer'} · {x.minutes} min</small></span></button></li>)}</ol>
      <div className="xr-detail" aria-live="polite"><h2>{s.title}</h2><p>{blur(s.did)}</p>
        <p className="small muted">Done by <b>{s.by}</b>, {s.at}, in the {s.system === 'ERP' ? 'ERP' : s.system.toLowerCase()}</p>
        <SampleWindow s={s.sample} />
        <b className="small">Why this is good evidence</b><ol className="xr-marks">{s.sample.marks.map(m => <li key={m}>{m}</li>)}</ol>
        <div className="row" style={{ justifyContent: 'space-between' }}><button type="button" className="btn sm" disabled={!at} onClick={() => setAt(at - 1)}>← Previous step</button><button type="button" className="btn sm primary" disabled={at === EX_STEPS.length - 1} onClick={() => setAt(at + 1)}>Next step →</button></div></div>
    </section>

    <section className="xr-two">
      <div className="card stack"><h2>What the preparer confirmed</h2><dl className="xr-kv">
        <div><dt>Evidence</dt><dd>5 files in the AR-REC-01 folder for October</dd></div><div><dt>Did anything change?</dt><dd>Nothing changed</dd></div><div><dt>Did it take as long as estimated?</dt><dd>As estimated</dd></div>
        <div><dt>Note to the reviewer</dt><dd>{blur('One difference of 250.00, from a journal posted to the wrong account. Corrected on 4 November.')}</dd></div></dl>
        <p className="xr-sign">Confirmed by <b>{EX.preparer}</b>, 5 Nov 2026, 16:42</p></div>
      <div className="card stack"><h2>What the reviewer checked</h2><ul className="xr-check">{EX_REVIEW.map(x => <li key={x}>{x}</li>)}</ul>
        <p className="xr-sign">Signed off by <b>{EX.reviewer}</b>, 6 Nov 2026, 11:05</p></div>
    </section>
    <div className="fl-change"><div><b>Ready to do yours?</b><span>Your own controls work the same way: tick the steps, link the evidence, confirm.</span></div><Link className="fl-btn" href={`/app/${orgId}/my/execution`}>Confirm my controls</Link></div>
  </>
}

const AMOUNT = /(?<![\d.])(\d{1,3}(?:,\d{3})*\.\d{2})(?![\d.])/
/** Amounts in a sample, blurred: the evidence shows what to keep, not the figures. */
export const blur = (v: string) => v.split(AMOUNT).map((x, i) => i % 2 ? <span key={i} className="xr-blur" aria-label="amount hidden">{x}</span> : x)

export function SampleWindow ({ s }: { s: Sample }) {
  return <figure className="xr-win"><figcaption><b>{s.app}</b><span>{s.title}</span><em>Sample</em></figcaption><div>
    {s.facts.length > 0 && <dl>{s.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{blur(v)}</dd></div>)}</dl>}
    {s.rows && <div className="xr-scroll"><table><thead><tr>{s.rows.head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{s.rows.body.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{blur(c)}</td>)}</tr>)}{s.rows.total && <tr className="t">{s.rows.total.map((c, j) => <td key={j}>{blur(c)}</td>)}</tr>}</tbody></table></div>}
  </div></figure>
}
