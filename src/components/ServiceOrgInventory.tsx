'use client'
// The service organisation inventory: how far each SOC report (and bridge letter) covers the year,
// what needs attention, and each service organisation with its CUECs, the controls that perform them,
// the systems it hosts, the flowcharts that show it and its subservice organisations.
import Link from 'next/link'
import { Fragment, useMemo, useState } from 'react'
import { COVERAGE_LABEL, SOC_LABEL, SO_ISSUE_LABEL, soMatches, type Coverage, type SoFilters, type SoIssue, type SoRow } from '@/lib/domain/serviceOrgInventory'

const day = (v: string) => new Date(v + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const TONE: Record<Coverage, string> = { covered: 'ok', bridged: 'ok', gap: 'due', none: 'draft' }

function Timeline ({ rows, fye }: { rows: SoRow[], fye: string }) {
  const end = Date.parse(fye); const start = end - 365 * 864e5
  const x = (v: string) => Math.max(0, Math.min(100, (Date.parse(v) - start) / (end - start) * 100))
  const shown = rows.slice(0, 14)
  if (!shown.length) return <p className="muted small">No service organisations yet.</p>
  return <div className="so-tl" role="img" aria-label={`SOC coverage of the year to ${day(fye)}`}>
    <div className="so-tl-axis"><span>{day(new Date(start).toISOString().slice(0, 10))}</span><span>Year end · {day(fye)}</span></div>
    {shown.map(r => { const s = r.periodStart ?? (r.periodEnd ? new Date(Date.parse(r.periodEnd) - 365 * 864e5).toISOString().slice(0, 10) : null)
      return <div key={r.id} className="so-tl-row" title={`${r.name}: ${r.coverage === 'gap' ? `covered to ${day(r.coveredTo!)}, ${r.gapDays} days short of the year end` : r.coveredTo ? `${COVERAGE_LABEL[r.coverage]} to ${day(r.coveredTo)}` : COVERAGE_LABEL[r.coverage]}`}>
        <span className="so-tl-name">{r.name}</span>
        <span className="so-tl-track">
          {r.periodEnd && s && <i className="soc" style={{ left: x(s) + '%', width: Math.max(0.5, x(r.periodEnd) - x(s)) + '%' }} />}
          {r.bridgeTo && r.periodEnd && <i className="bridge" style={{ left: x(r.periodEnd) + '%', width: Math.max(0.5, x(r.bridgeTo) - x(r.periodEnd)) + '%' }} />}
          {r.coverage === 'gap' && r.coveredTo && <i className="gap" style={{ left: x(r.coveredTo) + '%', width: (100 - x(r.coveredTo)) + '%' }} />}
          {r.coverage === 'none' && <i className="gap none" style={{ left: 0, width: '100%' }} />}
        </span>
        <span className={'so-tl-st ' + r.coverage}>{r.coverage === 'gap' ? `${r.gapDays} days short` : r.coverage === 'none' ? 'No report' : r.coverage === 'bridged' ? 'Bridged' : 'Covered'}</span></div> })}
    {rows.length > shown.length && <p className="small muted" style={{ margin: 0 }}>And {rows.length - shown.length} more: filter to see them.</p>}
    <div className="so-tl-key small"><span><i className="soc" />SOC report period</span><span><i className="bridge" />Bridge letter</span><span><i className="gap" />Not covered</span></div>
  </div>
}

export function ServiceOrgInventory ({ orgId, rows, fye }: { orgId: string, rows: SoRow[], fye: string }) {
  const [f, setF] = useState<SoFilters>({}); const [open, setOpen] = useState<string | null>(null)
  const list = useMemo(() => rows.filter(r => soMatches(r, f)), [rows, f])
  const set = (p: Partial<SoFilters>) => setF(x => { const n = { ...x, ...p }; for (const key of Object.keys(n) as (keyof SoFilters)[]) if (!n[key]) delete n[key]; return n })
  const cuecs = list.flatMap(r => r.cuecs); const mapped = cuecs.filter(c => c.control).length
  const covered = list.filter(r => r.coverage === 'covered' || r.coverage === 'bridged').length
  const attention = list.filter(r => r.issues.some(i => i !== 'not_approved')).length
  const issues = (Object.keys(SO_ISSUE_LABEL) as SoIssue[]).map(i => [i, rows.filter(r => r.issues.includes(i)).length] as const).filter(([, n]) => n)
  const at = (p: string) => `/app/${orgId}${p}`

  return <div className="fi il">
    <section className="fi-hero">
      <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6" /></svg></span>
        <div><div className="fi-eye"><Link href={at('/documentation')}>Documentation Centre</Link> · Service organisations</div><h1>Service organisation inventory</h1>
          <p className="small" style={{ margin: '4px 0 0', color: 'var(--ink-2)' }}>The third parties your controls rely on, how far their SOC reports cover your year, and the CUECs you must perform.</p></div></div>
    </section>

    <section className="fi-card" aria-label="At a glance">
      <span className="fi-lbl">At a glance · follows your filters</span>
      <div className="fi-stats">{([['Service organisations', String(list.length), ''], ['Covered to the year end', `${covered}`, covered < list.length ? 'due' : ''], ['CUECs mapped to a control', `${mapped}/${cuecs.length}`, mapped < cuecs.length ? 'due' : ''], ['Need attention', String(attention), attention ? 'due' : '']] as const).map(([l, n, t]) =>
        <div key={l}><span className={'fi-orb ' + t}>{n}</span><span>{l}</span></div>)}</div>
    </section>

    <div className="il-grid">
      <section className="fi-card" aria-label="SOC coverage">
        <span className="fi-lbl">How far each SOC report covers the year</span>
        <Timeline rows={list} fye={fye} />
      </section>
      <section className="fi-card" aria-label="What needs attention">
        <span className="fi-lbl">What needs attention</span>
        {issues.length ? <ul className="il-issues">{issues.map(([i, n]) => <li key={i}><button type="button" className={f.issue === i ? 'on' : ''} aria-pressed={f.issue === i} onClick={() => set({ issue: f.issue === i ? undefined : i })}><span>{SO_ISSUE_LABEL[i]}</span><b>{n}</b></button></li>)}</ul>
          : <p className="small muted">Nothing: every service organisation is covered to the year end, with its CUECs mapped.</p>}
      </section>
    </div>

    <section className="fi-card" aria-label="Filters">
      <div className="fi-row"><span className="fi-lbl">Filter</span><button type="button" className="btn sm" onClick={() => setF({})}>Clear all filters</button></div>
      <div className="fi-filters">
        <label className="fi-fl">Search<input type="search" value={f.text ?? ''} onChange={e => set({ text: e.target.value })} placeholder="Name, service, control, system" /></label>
        <label className="fi-fl">Coverage<select className={f.coverage ? 'on' : ''} value={f.coverage ?? ''} onChange={e => set({ coverage: e.target.value as Coverage })}><option value="">All</option>{(Object.keys(COVERAGE_LABEL) as Coverage[]).map(c => <option key={c} value={c}>{COVERAGE_LABEL[c]}</option>)}</select></label>
        <label className="fi-fl">Needs<select className={f.issue ? 'on' : ''} value={f.issue ?? ''} onChange={e => set({ issue: e.target.value as SoFilters['issue'] })}><option value="">All</option><option value="any">Anything</option>{(Object.keys(SO_ISSUE_LABEL) as SoIssue[]).map(i => <option key={i} value={i}>{SO_ISSUE_LABEL[i]}</option>)}</select></label>
      </div>
    </section>

    <section className="fi-card" aria-label="Service organisations">
      <div className="fi-row"><span className="fi-lbl">Service organisations</span><span className="small muted">{list.length} of {rows.length} shown · open a row for its CUECs</span></div>
      <div className="table-wrap"><table className="fi-table"><thead><tr><th>Service organisation</th><th>Where used</th><th>SOC report</th><th>Coverage</th><th>CUECs</th><th>Controls</th><th>Systems hosted</th><th>Needs</th><th><span className="sr-only">Open</span></th></tr></thead>
        <tbody>{list.map(r => <Fragment key={r.id}><tr>
          <td><button type="button" className="so-exp" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}><span aria-hidden="true">{open === r.id ? '▾' : '▸'}</span><span><span className="fi-ref">{r.ref}</span><br /><b>{r.name}</b>{r.owner && <small className="il-sub">{r.owner}</small>}</span></button></td>
          <td>{r.whereUsed ?? '—'}</td>
          <td>{r.soc ? SOC_LABEL[r.soc] ?? r.soc : '—'}{r.periodEnd && <small className="il-sub">to {day(r.periodEnd)}{r.opinion ? ` · ${r.opinion}` : ''}</small>}</td>
          <td><span className={'fi-st ' + TONE[r.coverage]}>{r.coverage === 'gap' ? `${r.gapDays} days short` : COVERAGE_LABEL[r.coverage]}</span>{r.bridgeTo && <small className="il-sub">bridge letter to {day(r.bridgeTo)}</small>}</td>
          <td>{r.cuecs.length ? `${r.cuecs.filter(c => c.control).length} of ${r.cuecs.length} mapped` : '—'}</td>
          <td>{r.controls.length ? r.controls.map(c => <Link key={c.id} className="il-chip" href={at(`/control/${c.id}`)}>{c.ref}</Link>) : '—'}</td>
          <td>{r.systems.length ? r.systems.map(s => <Link key={s.id} className="il-chip" href={at(`/it-systems/${s.id}`)}>{s.name}</Link>) : '—'}</td>
          <td>{r.issues.length ? <span className="fi-st due" title={r.issues.map(i => SO_ISSUE_LABEL[i]).join('\n')}>{r.issues.length === 1 ? SO_ISSUE_LABEL[r.issues[0]] : `${r.issues.length} things`}</span> : <span className="fi-st ok">Complete</span>}</td>
          <td><Link className="fi-open" href={at(`/it-dependencies/service-orgs/${r.id}`)}>Open ↗</Link></td></tr>
          {open === r.id && <tr className="so-more"><td colSpan={9}><div className="so-more-g">
            <div><h4>CUECs: what the company must do</h4>{r.cuecs.length ? <ul>{r.cuecs.map(c => <li key={c.id}><b>{c.ref}</b> {c.description} · {c.control ? <Link href={at(`/control/${c.control.id}`)}>{c.control.ref}</Link> : <span style={{ color: 'var(--bad)' }}>not mapped to a control</span>}</li>)}</ul> : <p className="small muted">None recorded.</p>}</div>
            <div><h4>Services</h4><p className="small">{r.services ?? '—'}</p>
              {r.owner && <><h4>Relationship owner</h4><p className="small">{r.owner}, who signs it off first</p></>}
              {r.coverage === 'none' && <><h4>Controls in place, with no SOC 1 report</h4><p className="small">{r.controlsInPlace ?? <span style={{ color: 'var(--bad)' }}>None recorded</span>}</p></>}
              <h4>Subservice organisations</h4><p className="small">{r.subservice.length ? r.subservice.join(', ') : 'None named'}</p>
              {r.exceptions && <><h4>Exceptions noted</h4><p className="small">{r.exceptions}</p></>}
              {r.flowcharts.length > 0 && <><h4>On flowcharts</h4><p className="small">{r.flowcharts.map(x => <Link key={x.id} className="il-chip" href={at(`/chart/${x.id}`)} title={x.title}>{x.ref}</Link>)}</p></>}</div>
          </div></td></tr>}</Fragment>)}
          {!list.length && <tr><td colSpan={9} className="muted">{rows.length ? 'No service organisation matches these filters.' : 'No service organisations yet. Add one below, or they arrive from control owners.'}</td></tr>}</tbody></table></div>
    </section>
  </div>
}
