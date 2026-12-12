'use client'
// Data integrity analysis: every integrity check run on the company's data now, grouped
// into the six things that go wrong in an RCM, with each record and where to put it right.
import Link from 'next/link'
import { useState } from 'react'
import type { integrityView, CategoryKey } from '@/lib/domain/integrityView'

type V = ReturnType<typeof integrityView>
const CLS: Record<CategoryKey, string> = { people: 'ac-s1', inventory: 'ac-s2', policy: 'ac-s3', scope: 'ac-s4', itgc: 'ac-s5', master: 'ac-s6' }

export function IntegrityView ({ orgId, v }: { orgId: string, v: V }) {
  const [cat, setCat] = useState<CategoryKey | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const at = (p: string) => `/app/${orgId}${p}`
  const rows = v.rows.filter(r => !cat || r.category === cat)
  const failing = rows.filter(r => r.n); const passing = rows.filter(r => !r.n)
  const catName = (k: CategoryKey) => v.categories.find(c => c.key === k)!.name
  const max = Math.max(1, ...v.categories.map(c => c.n))
  return (
    <div className="an">
      <header className="an-head"><span className="fl-eyebrow">Analytics &amp; Strategy · lens 1</span><h1>Data integrity</h1>
        <p>{v.total ? `${v.total} exceptions across ${v.failing} of ${v.checks} checks.` : `All ${v.checks} checks pass.`} Every other analysis depends on owners, reports, AI and IT systems being recorded correctly, so put these right first.</p></header>

      <div className="stats">
        <div className="stat card"><span className="stat-label">Exceptions</span><b className="stat-value">{v.total}</b><span className="small muted">on {v.records} records</span></div>
        <div className="stat card"><span className="stat-label">Blocking</span><b className="stat-value" style={{ color: v.blocking ? 'var(--bad)' : undefined }}>{v.blocking}</b><span className="small muted">stop a record being relied on</span></div>
        <div className="stat card"><span className="stat-label">Checks with exceptions</span><b className="stat-value">{v.failing}<small className="muted" style={{ fontSize: 16 }}> / {v.checks}</small></b><span className="small muted">{v.skipped ? `${v.skipped} more need a centre switched on` : 'every check ran'}</span></div>
      </div>

      <section className="an-card wide"><h2>Where the exceptions are</h2>
        <div className="di-cats">{v.categories.map(c => <button key={c.key} type="button" className={'di-cat' + (cat === c.key ? ' on' : '') + (c.n ? '' : ' zero')} aria-pressed={cat === c.key} onClick={() => setCat(cat === c.key ? null : c.key)}>
          <span className="di-cathead"><i className={'ac-sw ' + CLS[c.key]} /><b>{c.name}</b></span>
          <span className="di-catn">{c.n}<small>{c.blocking ? `${c.blocking} blocking` : c.n ? 'warnings' : 'none'}</small></span>
          <span className="di-bar"><i className={CLS[c.key]} style={{ width: `${(c.n / max) * 100}%` }} /></span>
          <span className="di-why">{c.why}</span>
          <span className="small muted">{c.failing} of {c.checks} checks with exceptions</span>
        </button>)}</div>
        {cat && <p className="small" style={{ margin: '8px 0 0' }}>Showing {catName(cat)} only. <button type="button" className="fl-link" style={{ color: 'var(--brand)' }} onClick={() => setCat(null)}>Show every category</button></p>}
      </section>

      <section className="an-card wide"><h2>Checks with exceptions{cat ? `: ${catName(cat)}` : ''}</h2>
        {!failing.length && <p className="muted">None.</p>}
        <ul className="di-checks">{failing.map(r => <li key={r.code} className={open === r.code ? 'open' : ''}>
          <button type="button" className="di-check" aria-expanded={open === r.code} onClick={() => setOpen(open === r.code ? null : r.code)}>
            <span className={'badge ' + (r.severity === 'blocking' ? 'blocking' : 'warning')}>{r.severity === 'blocking' ? 'Blocking' : 'Warning'}</span>
            <b>{r.title}</b><span className="muted small">{catName(r.category)}</span><span className="di-n">{r.n}</span><span aria-hidden="true" className="di-chev">{open === r.code ? '▴' : '▾'}</span></button>
          {open === r.code && <ul className="di-recs">{r.examples.map((e, i) => <li key={i}><span className="mono">{e.href ? <Link href={at(e.href)}>{e.label}</Link> : e.label}</span><span>{e.message}</span></li>)}
            {r.n > r.examples.length && <li className="muted">and {r.n - r.examples.length} more: see the Monitoring centre.</li>}</ul>}
        </li>)}</ul>
        {passing.length > 0 && <details className="an-more"><summary>{passing.length} {passing.length === 1 ? 'check passes' : 'checks pass'}</summary><ul className="small">{passing.map(r => <li key={r.code}>{r.title} <span className="muted">· {catName(r.category)}</span></li>)}</ul></details>}
      </section>
      <p className="small muted">These checks run on the data as it is now. The <Link href={at('/monitoring')}>Monitoring centre</Link> records each run, so exceptions can be assigned, explained and closed over time.</p>
    </div>
  )
}
