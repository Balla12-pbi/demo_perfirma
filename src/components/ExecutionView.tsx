'use client'
// Control Execution: each control confirmed every period, on time, with a link to its evidence.
// The figures across the top; the controls on the left; the chosen control, its periods and the
// chosen period's confirmation on the right. Compliance opens periods, sets reminders and chooses
// which controls are confirmed; a manager sees their team's.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { ExampleLinks } from './ExampleLinks'
import { counts, daysLate, runState, STATE_LABEL, suggestLeaveOut, workingDay, type RunState } from '@/lib/domain/execution'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (d: string | null) => d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : '—'
const label = (p: string) => /^\d{4}-\d{2}$/.test(p) ? `${MON[+p.slice(5) - 1]} ${p.slice(0, 4)}` : p
const short = (p: string) => /^\d{4}-\d{2}$/.test(p) ? MON[+p.slice(5) - 1] : p.slice(0, 4)
const FREQ: [string, string][] = [['all', 'All'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['annual', 'Annual']]
const FREQ_NAME: Record<string, string> = { monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual', semi_annual: 'Twice a year', weekly: 'Weekly', daily: 'Daily', continuous: 'Continuous', event_driven: 'When it happens' }
const TONE: Record<RunState, string> = { on_time: 'ok', late: 'late', overdue: 'over', due_soon: 'due', not_due: 'up', in_review: 'due' }
const mins = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** `example`: the made-up example, shown complete, with nothing loaded, saved or sent. */
export function ExecutionView ({ orgId, example }: { orgId: string, example?: { data: any, today: string, stepped: string } }) {
  const [d, setD] = useState<any>(example?.data ?? null); const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const [q, setQ] = useState(''); const [fq, setFq] = useState('all'); const [who, setWho] = useState<'all' | 'mine' | 'team'>('all')
  const [sel, setSel] = useState<string | null>(null); const [pi, setPi] = useState<number | null>(null); const [setup, setSetup] = useState(false)
  const [st, setSt] = useState<string | null>(null)
  useEffect(() => { const v = new URLSearchParams(window.location.search).get('state'); if (v && ['on_time', 'late', 'overdue', 'due_soon'].includes(v)) setSt(v) }, [])
  const now = example?.today ?? today()
  const load = useCallback(() => example ? Promise.resolve() : api(`/api/orgs/${orgId}/runs`).then(x => { setD(x); if (!x.can_open && x.has_team) setWho('team') }).catch(e => setErr(e.message)), [orgId, example])
  useEffect(() => { load() }, [load])
  const run = async (fn: () => Promise<any>) => { setBusy(true); setErr(''); setMsg(''); try { await fn(); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }

  const byControl = useMemo(() => { const m = new Map<string, any[]>(); for (const r of d?.runs ?? []) m.set(r.control_id, [...(m.get(r.control_id) ?? []), r]); for (const v of m.values()) v.sort((a, b) => a.period.localeCompare(b.period)); return m }, [d])
  const confirmed = useMemo(() => (d?.controls ?? []).filter((c: any) => c.confirmed), [d])
  const inScope = (c: any) => who === 'all' || (who === 'mine' ? c.mine : c.team || c.mine)
  const scoped = confirmed.filter(inScope)
  const yearRuns = (d?.runs ?? []).filter((r: any) => scoped.some((c: any) => c.id === r.control_id) && r.due_on && r.due_on.slice(0, 4) >= String(new Date().getFullYear() - 1))
  const k = counts(yearRuns, now)
  const inState = st ? new Set(yearRuns.filter((r: any) => runState(r, now) === st).map((r: any) => r.control_id)) : null
  const list = scoped.filter((c: any) => (!inState || inState.has(c.id)) && (fq === 'all' || c.frequency === fq || (fq === 'annual' && c.frequency === 'semi_annual')) && (!q || `${c.control_ref} ${c.name} ${c.owner ?? ''}`.toLowerCase().includes(q.toLowerCase())))
  const ct = list.find((c: any) => c.id === sel) ?? list[0] ?? null
  const periods = ct ? byControl.get(ct.id) ?? [] : []
  const lastDone = periods.reduce((n: number, r: any, i: number) => r.status !== 'open' || runState(r, now) === 'overdue' ? i : n, Math.max(0, periods.length - 1))
  const stepped = example ? periods.findIndex((r: any) => r.id === example.stepped) : -1
  const at = pi !== null && pi < periods.length ? pi : stepped >= 0 ? stepped : lastDone
  const s = periods[at] ?? null
  if (!d) return <p className="muted">{err || 'Loading…'}</p>
  const latest = (c: any) => { const rs = byControl.get(c.id) ?? []; const open = rs.find((r: any) => r.status !== 'reviewed' && runState(r, now) !== 'not_due'); return open ?? rs[rs.length - 1] ?? null }
  const chg = s && ct ? ct.changes.filter((x: any) => x.at.slice(0, 7) >= s.period && x.at.slice(0, 10) <= (s.prepared_at?.slice(0, 10) ?? now)) : []
  return <div className="ex">
    <header className="ex-head">
      <div className="ex-title"><span className="ex-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4" /></svg></span>
        <div><div className="small"><Link href={`/app/${orgId}/${example ? 'controls/runs' : 'execution'}`}>← {example ? 'Confirm controls' : 'Control Execution'}</Link></div><h1>Confirm controls{example ? ', a completed example' : ''}</h1><p className="muted">{example ? 'June to November 2026, every period confirmed and signed off. Made-up people and figures, as of 10 December 2026.' : 'Each control confirmed every period, on time, with a link to its evidence.'}</p></div></div>
      <div className="row" style={{ gap: 8 }}>
        {d.has_team && <div className="ex-seg" role="group" aria-label="Whose controls">{([['all', 'All'], ['mine', 'Mine'], ['team', 'My team']] as const).map(([v, l]) => <button key={v} type="button" className={who === v ? 'on' : ''} aria-pressed={who === v} onClick={() => { setWho(v); setSel(null); setPi(null) }}>{l}</button>)}</div>}
        {!example && <Link className="btn" href={`/app/${orgId}/controls/runs/example`}>See a completed example</Link>}
        {d.can_open && <button type="button" className={'btn' + (setup ? ' primary' : '')} aria-expanded={setup} onClick={() => setSetup(x => !x)}>Set-up</button>}
      </div>
    </header>
    {msg && <div className="notice good">{msg}</div>}{err && <div className="notice bad">{err}</div>}
    {example && <ExampleLinks orgId={orgId} here="period" />}
    {setup && d.can_open && <SetUp orgId={orgId} d={d} busy={busy} run={run} setMsg={setMsg} />}

    <section className="ex-kpis" aria-label="This year">
      {([['on_time', 'On time', 'confirmed by the due date', 'ok'], ['late', 'Late', 'confirmed after the due date', 'late'], ['overdue', 'Overdue', 'past due, not confirmed', 'over'], ['due_soon', 'Due soon', 'due in the next 2 weeks', 'due']] as const).map(([key, l, sub, tone]) =>
        <button key={key} type="button" className={'ex-kpi' + (st === key ? ' on' : '')} aria-pressed={st === key} title={st === key ? 'Show every control' : `Show only the controls with a period ${l.toLowerCase()}`} onClick={() => { setSt(st === key ? null : key); setSel(null); setPi(null) }}><span className={'ex-dot ' + tone}>{k[key]}</span><span><b>{l}</b><small>{sub}</small></span></button>)}
    </section>

    {!confirmed.length ? <div className="notice">No control is confirmed each period yet. {d.can_open ? 'Choose them under Set-up.' : 'Compliance chooses them.'}</div> :
    <section className="ex-grid">
      <div className="ex-card ex-list">
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="ex-lbl">Controls</span><span className="small muted">{list.length} shown{st && <> · <button type="button" className="fl-link" onClick={() => setSt(null)}>show all</button></>}</span></div>
        <input type="search" className="ex-search" aria-label="Search controls" placeholder="Search by ID, name or owner" value={q} onChange={e => setQ(e.target.value)} />
        <div className="ex-chips">{FREQ.map(([v, l]) => <button key={v} type="button" className={'ex-chip' + (fq === v ? ' on' : '')} aria-pressed={fq === v} onClick={() => setFq(v)}>{l}</button>)}</div>
        <div className="ex-rows">{list.map((c: any) => { const r = latest(c); const st = r ? runState(r, now) : null
          return <button key={c.id} type="button" className={'ex-row' + (ct?.id === c.id ? ' on' : '')} onClick={() => { setSel(c.id); setPi(null) }}>
            <span className="ex-rt"><span className="ex-ref">{c.control_ref}</span>{st ? <span className={'ex-st ' + TONE[st]}>{label(r.period)} · {STATE_LABEL[st]}</span> : <span className="ex-st up">No period opened</span>}</span>
            <span className="ex-name">{c.name}</span><span className="small muted">{c.owner ?? 'No owner'} · {FREQ_NAME[c.frequency] ?? 'No frequency'}</span></button> })}
          {!list.length && <p className="small muted">No controls match.</p>}</div>
      </div>

      {ct && <div className="ex-main">
        <div className="ex-card">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div><span className="ex-ref">{ct.control_ref}{ct.process ? ` · ${ct.process}` : ''}</span><h2>{ct.name}</h2></div>
            <span className="ex-st due">{FREQ_NAME[ct.frequency] ?? '—'} control</span></div>
          <div className="ex-meta">
            <div><span>Owner</span><b>{ct.owner ?? '—'}</b>{ct.owner_title && <small>{ct.owner_title}</small>}</div>
            <div><span>Reviewer</span><b>{ct.reviewers.join(', ') || '—'}</b></div>
            <div><span>Entity</span><b>{ct.entities.join(', ') || 'All in scope'}</b></div>
            <div><span>Evidence required</span><b>{ct.evidence ?? '—'}</b></div>
          </div>
          <p className="small muted" style={{ margin: 0 }}>Due working day {workingDay(ct) ?? '—'} after each period ends{ct.estimate ? ` · estimated ${mins(ct.estimate)} each time` : ''}</p>
          <span className="ex-lbl">Submissions · click a period</span>
          {periods.length ? <div className="ex-tl">{periods.map((r: any, i: number) => { const st = runState(r, now)
            return <button key={r.id} type="button" className={'ex-tn' + (i === at ? ' on' : '')} onClick={() => setPi(i)} aria-label={`${label(r.period)}, ${STATE_LABEL[st]}`}>
              <span className={'ex-tc ' + TONE[st]}>{short(r.period)}</span><span className="ex-tp">{label(r.period)}</span><span className={'ex-st ' + TONE[st]}>{STATE_LABEL[st]}</span></button> })}</div>
            : <p className="small muted">No period has been opened for this control yet.</p>}
        </div>

        {s && <div className="ex-card" aria-live="polite">
          {(() => { const st = runState(s, now); const late = daysLate(s.due_on, s.prepared_at)
            return <><div className="row" style={{ justifyContent: 'space-between' }}><h3>{label(s.period)} submission <span className={'ex-st ' + TONE[st]}>{STATE_LABEL[st]}{st === 'late' && late ? ` · ${late} day${late === 1 ? '' : 's'}` : ''}</span></h3>
              {!example ? <Link className="btn sm primary" href={`/app/${orgId}/controls/runs/${s.id}`}>{s.status === 'open' ? 'Confirm' : s.status === 'prepared' ? 'Review' : 'Open'} →</Link>
                : s.id === example.stepped ? <Link className="btn sm primary" href={`/app/${orgId}/my/execution/example`}>See it done, step by step →</Link> : null}</div>
            <div className="ex-sub">
              <div><span>Due date</span>{day(s.due_on)}</div><div><span>Confirmed on</span>{day(s.prepared_at?.slice(0, 10) ?? null)}</div>
              <div><span>Confirmed by</span>{s.preparer ?? '—'}</div><div><span>Reviewer sign-off</span>{s.reviewed_at ? `Signed off by ${s.reviewer ?? 'the reviewer'} on ${day(s.reviewed_at.slice(0, 10))}` : s.status === 'prepared' ? 'Waiting for the reviewer' : '—'}</div>
              <div><span>Time taken</span>{s.took === 'longer' ? `Longer than estimated${s.took_minutes ? ` (${mins(s.took_minutes)})` : ''}` : s.took === 'shorter' ? `Shorter than estimated${s.took_minutes ? ` (${mins(s.took_minutes)})` : ''}` : s.took === 'as_estimated' ? 'As estimated' : '—'}</div>
              <div><span>Anything changed?</span>{s.no_change === true ? 'Nothing changed' : s.no_change === false ? 'A change was reported' : '—'}</div>
            </div>
            <div className="ex-sf"><span>Evidence</span>{s.evidence_url ? <a className="ex-ev" href={s.evidence_url} target="_blank" rel="noopener noreferrer">Open the evidence ↗</a>
              : s.evidence_name ? <span className="ex-evname">📁 {s.evidence_name}{s.id === example?.stepped ? ' · 5 files' : ''}</span> : s.files ? <span>Files attached before links were used</span> : <span className="muted">{st === 'overdue' ? 'Missing: the control has not been confirmed.' : s.status === 'open' ? 'Not yet provided.' : 'No link given.'}</span>}</div>
            {s.review_note && s.status === 'open' && <div className="notice warn small">Sent back: {s.review_note}</div>}
            {chg.map((x: any) => <div key={x.ref} className="ex-chg"><b>Change flagged to the Documentation Centre</b> · {x.ref}<br />{x.subject.replace(/^Change reported:\s*/i, '')}{example && <> <Link href={`/app/${orgId}/workflow/example`}>See the workflow →</Link></>}</div>)}</> })()}
        </div>}

        {periods.length > 0 && <div className="ex-card"><span className="ex-lbl">All submissions</span>
          <div className="table-wrap"><table className="ex-table"><thead><tr><th>Period</th><th>Due</th><th>Confirmed</th><th>Status</th><th>Evidence</th></tr></thead>
            <tbody>{periods.map((r: any, i: number) => { const st = runState(r, now)
              return <tr key={r.id} className={i === at ? 'on' : ''} onClick={() => setPi(i)} style={{ cursor: 'pointer' }}><td><b>{label(r.period)}</b></td><td>{day(r.due_on)}</td><td>{day(r.prepared_at?.slice(0, 10) ?? null)}</td>
                <td><span className={'ex-st ' + TONE[st]}>{STATE_LABEL[st]}</span></td><td>{r.evidence_url || r.evidence_name ? 'Linked' : r.files ? 'Attached' : '—'}</td></tr> })}</tbody></table></div></div>}
      </div>}
    </section>}
  </div>
}

// Compliance's set-up: open a period, reminders, and which controls are confirmed each period.
function SetUp ({ orgId, d, busy, run, setMsg }: { orgId: string, d: any, busy: boolean, run: (fn: () => Promise<any>) => Promise<void>, setMsg: (m: string) => void }) {
  const lastMonth = (() => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` })()
  const [period, setPeriod] = useState(lastMonth); const [days, setDays] = useState<number>(d.remind_days)
  const set = (c: any, patch: { confirm?: boolean | null, working_day?: number | null }) => run(() => api(`/api/orgs/${orgId}/execution`, { method: 'POST', json: { control_id: c.id, confirm: 'confirm' in patch ? patch.confirm : c.confirm_each_period, working_day: 'working_day' in patch ? patch.working_day : c.due_working_day } }))
  return <section className="ex-card ex-setup" aria-label="Set-up">
    <div className="ex-setrow">
      <div><h3>Open a period</h3><p className="small muted">A run for each control confirmed each period that falls due, with its own due date: its working day after the period ends.</p>
        <div className="row"><label className="field small" style={{ maxWidth: 170 }}>Period (its last month)<input id="ex-period" type="month" value={period} onChange={e => setPeriod(e.target.value)} /></label>
          <button className="btn primary" disabled={busy || !period} onClick={() => run(async () => { const r = await api(`/api/orgs/${orgId}/runs`, { method: 'POST', json: { period } }); setMsg(`${r.opened} opened for ${label(r.period)}${r.due > r.opened ? ` (${r.due - r.opened} were already open)` : ''}.`) })}>Open {label(period)}</button></div></div>
      <div><h3>Reminders</h3><p className="small muted">Owners and preparers are emailed when a control is due within these days, or late.</p>
        <div className="row"><label className="field small" style={{ maxWidth: 170 }}>Days before the due date<input id="ex-days" type="number" min={0} max={30} value={days} onChange={e => setDays(Math.max(0, Math.min(30, Number(e.target.value) || 0)))} /></label>
          <button className="btn" disabled={busy || days === d.remind_days} onClick={() => run(async () => { await api(`/api/orgs/${orgId}/runs`, { method: 'POST', json: { remind_days: days } }); setMsg('Reminder days saved.') })}>Save</button>
          <button className="btn" disabled={busy || !period} onClick={() => run(async () => { const r = await api(`/api/orgs/${orgId}/runs`, { method: 'POST', json: { remind: period } }); setMsg(`Reminders sent for ${label(period)}: ${r.sent}.`) })}>Send now for {label(period)}</button></div></div>
    </div>
    <h3>Which controls are confirmed each period</h3>
    <p className="small muted">Manual and IT-dependent controls, by default. Leave out automated controls and those performed by many people, item by item (journal entries, purchase orders). An owner can also choose when writing the control’s workflow.</p>
    <div className="table-wrap"><table className="ex-table"><thead><tr><th>Control</th><th>Type</th><th>Confirmed each period</th><th>Due working day</th></tr></thead>
      <tbody>{d.controls.map((c: any) => { const hint = suggestLeaveOut(c)
        return <tr key={c.id}><td><b>{c.control_ref}</b> {c.name}{hint && <div className="small" style={{ color: 'var(--warn-ink)' }}>Perfirma suggests leaving it out: {hint}</div>}</td>
          <td className="small">{c.nature === 'automated' ? 'Automated' : c.nature === 'it_dependent' ? 'IT-dependent' : 'Manual'} · {FREQ_NAME[c.frequency] ?? '—'}</td>
          <td><label className="row small" style={{ gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={c.confirmed} disabled={busy} onChange={e => set(c, { confirm: e.target.checked })} />{c.confirm_each_period === null ? 'Default' : 'Chosen'}</label></td>
          <td><input aria-label={`Due working day for ${c.control_ref}`} type="number" min={1} max={23} style={{ width: 80 }} defaultValue={c.due_working_day ?? ''} placeholder={String(workingDay(c) ?? '')} disabled={busy}
            onBlur={e => { const v = e.target.value ? Number(e.target.value) : null; if (v !== (c.due_working_day ?? null)) set(c, { working_day: v }) }} /></td></tr> })}</tbody></table></div>
  </section>
}
