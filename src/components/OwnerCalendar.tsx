'use client'
// When controls are due, a 1st-line page: a control owner and their direct reports, the controls each owns, and
// when they fall due: a month calendar, the list for a day, and the year per person.
// Pick a person to see only theirs. Reminders are a preview; invites download as a calendar file.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { freqOf, heat, HEAT_LABELS, icsFile, perMonth, STATUS_LABEL, WORKLOAD_LIMIT, type CalControl, type DueStatus, type Occurrence } from '@/lib/domain/ownerCalendar'

export type CalPerson = { id: string, name: string, role: string | null, manager: boolean }
type Manager = { id: string, name: string, reports: number, controls: number }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MON = MONTHS.map(m => m.slice(0, 3))
const ICON: Record<DueStatus, string> = { done: '✓', late: '◷', overdue: '!', upcoming: '○', not_opened: '–' }
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const first = (n: string) => n.split(/\s+/)[0] ?? n
const plural = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`
const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const ORDER: Record<DueStatus, number> = { overdue: 0, upcoming: 1, not_opened: 2, late: 3, done: 4 }
const FREQ_LABEL = { monthly: 'monthly', quarterly: 'quarterly', annual: 'annual', other: 'other' } as const

export function OwnerCalendar ({ orgId, managers, managerId, team, controls, occ, year, today, firstLine = false, isMe = false }: {
  orgId: string, managers: Manager[], managerId: string, team: CalPerson[], controls: CalControl[], occ: Occurrence[], year: number, today: string, firstLine?: boolean, isMe?: boolean }) {
  const router = useRouter()
  const thisYear = +today.slice(0, 4) === year
  const [person, setPerson] = useState<string | null>(null)
  const [month, setMonth] = useState(thisYear ? +today.slice(5, 7) - 1 : 0)
  const [day, setDay] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const P = useMemo(() => new Map(team.map(p => [p.id, p])), [team])
  const C = useMemo(() => new Map(controls.map(c => [c.id, c])), [controls])
  const mgr = team.find(p => p.manager)!
  const reports = team.filter(p => !p.manager)
  const solo = reports.length === 0 // no direct reports: just their own controls
  const stats = useMemo(() => new Map(team.map(p => {
    const cs = controls.filter(c => c.owner === p.id); const pm = perMonth(occ.filter(o => o.owner === p.id)); const peak = Math.max(0, ...pm)
    const f = (k: string) => cs.filter(c => freqOf(c.frequency) === k).length
    return [p.id, { n: cs.length, key: cs.filter(c => c.key).length, m: f('monthly'), q: f('quarterly'), a: f('annual'), o: f('other'), pm, peak, peakM: pm.indexOf(peak), over: pm.filter(v => v > WORKLOAD_LIMIT).length }]
  })), [team, controls, occ])
  const st = (id: string) => stats.get(id)!

  const scoped = person ? occ.filter(o => o.owner === person) : occ
  const scopedC = person ? controls.filter(c => c.owner === person) : controls
  const who = person ? P.get(person)! : null
  const pm = perMonth(scoped); const peak = Math.max(0, ...pm)
  const nowM = thisYear ? +today.slice(5, 7) - 1 : month
  const dueNow = scoped.filter(o => +o.due.slice(5, 7) - 1 === nowM)
  const over = team.filter(p => (!person || p.id === person) && st(p.id).over > 0)
  const maxN = Math.max(1, ...team.map(p => st(p.id).n))
  const offCal = scopedC.filter(c => freqOf(c.frequency) === 'other').length

  const go = (q: { manager?: string, year?: number }) => router.push(`/app/${orgId}/due?${firstLine ? '' : `manager=${q.manager ?? managerId}&`}year=${q.year ?? year}`)
  const pickPerson = (id: string) => { setPerson(person === id ? null : id); setDay(null) }
  const openMonth = (i: number) => { setMonth(i); setDay(null) }
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(null), 5000) }
  const upcoming = scoped.filter(o => o.status === 'upcoming')

  function invites () {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
    const body = icsFile(upcoming.map(o => { const c = C.get(o.control)!; const p = P.get(o.owner)!
      return { uid: `${o.control}-${o.period}`, date: o.due, title: `${c.ref} due: ${c.name}`, note: `${c.ref} ${c.name}\nOwner: ${p.name}\nPeriod: ${o.period}${o.expected ? '\nExpected date: no run opened yet.' : ''}` } }), stamp)
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }))
    a.download = `${who ? first(who.name) : first(mgr.name) + 's team'} deadlines ${year}.ics`.replace(/\s+/g, '-'); a.click(); URL.revokeObjectURL(a.href)
  }

  // ── the calendar month ──
  const monthOcc = scoped.filter(o => +o.due.slice(5, 7) - 1 === month)
  const byDay = new Map<string, Occurrence[]>(); for (const o of monthOcc) byDay.set(o.due, [...(byDay.get(o.due) ?? []), o])
  const lead = (new Date(year, month, 1).getDay() + 6) % 7, days = new Date(year, month + 1, 0).getDate()
  const listed = (day ? monthOcc.filter(o => o.due === day) : monthOcc).slice().sort((a, b) => a.due.localeCompare(b.due) || ORDER[a.status] - ORDER[b.status])
  const counts = (['overdue', 'late', 'done', 'upcoming', 'not_opened'] as DueStatus[]).map(s => [s, listed.filter(o => o.status === s).length] as const).filter(([, n]) => n)

  return (
    <div className="ov">
      <header className="ov-head">
        <div className="ov-headmain">
          <span className="ov-eyebrow">{firstLine ? '1st line · control owner view' : 'Control owner view'}</span>
          <h1>{who ? who.name : solo ? (isMe ? 'When your controls are due' : `When ${mgr.name}’s controls are due`) : (isMe ? 'Your team’s controls' : `${mgr.name}’s team`)}</h1>
          <p className="lead" style={{ margin: 0 }}>
            {solo && !who ? <>{isMe ? 'You own' : `${mgr.name}${mgr.role ? `, ${mgr.role},` : ''} owns`} <b>{plural(st(mgr.id).n, 'control')}</b>. </>
              : who ? <>{who.role ?? 'No title'}{!who.manager && <>, reporting to {mgr.name}</>}. Owns <b>{plural(st(who.id).n, 'control')}</b>. </>
              : <>{isMe ? 'You own' : <>{mgr.name}{mgr.role ? `, ${mgr.role},` : ''} owns</>} <b>{plural(st(mgr.id).n, 'control')}</b> and {isMe ? 'your ' : ''}{reports.length === 1 ? 'one direct report owns' : `${reports.length} direct reports own`} <b>{controls.length - st(mgr.id).n} more</b>. </>}
            {over.length ? `${solo && isMe ? 'You go' : who || solo ? 'This person goes' : over.length === 1 ? '1 person goes' : `${over.length} people go`} over ${WORKLOAD_LIMIT} controls due in a month in ${year}.` : solo ? `That stays within ${WORKLOAD_LIMIT} controls due in any month of ${year}.` : `Nobody goes over ${WORKLOAD_LIMIT} controls due in a month in ${year}.`}
          </p>
        </div>
        <div className="ov-pickers">
          {!firstLine && managers.length > 0 && <label className="field small">Team of<select value={managerId} onChange={e => go({ manager: e.target.value })}>
            {managers.map(m => <option key={m.id} value={m.id}>{m.name} ({plural(m.reports, 'report')})</option>)}</select></label>}
          <label className="field small">Year<select value={year} onChange={e => go({ year: +e.target.value })}>
            {[...new Set([year, ...[-1, 0, 1].map(d => +today.slice(0, 4) + d)])].sort().map(y => <option key={y} value={y}>{y}</option>)}</select></label>
        </div>
      </header>

      <div className="stats">
        <div className="stat card"><span className="stat-label">Key controls owned</span><b className="stat-value">{scopedC.filter(c => c.key).length}</b>
          <span className="small muted">{who || solo ? `of ${scopedC.length} · ${st((who ?? mgr).id).m} monthly · ${st((who ?? mgr).id).q} quarterly · ${st((who ?? mgr).id).a} annual` : `of ${scopedC.length} · ${st(mgr.id).n} by ${first(mgr.name)}, ${controls.length - st(mgr.id).n} by the team`}</span></div>
        <div className="stat card"><span className="stat-label">Due in {MONTHS[nowM]}</span><b className="stat-value">{dueNow.length}</b>
          <span className="small muted">{dueNow.filter(o => o.status === 'done' || o.status === 'late').length} done · {dueNow.filter(o => o.status === 'upcoming').length} still to come{dueNow.some(o => o.status === 'overdue') ? ` · ${dueNow.filter(o => o.status === 'overdue').length} overdue` : ''}{dueNow.some(o => o.status === 'not_opened') ? ` · ${dueNow.filter(o => o.status === 'not_opened').length} with no run opened` : ''}</span></div>
        <div className="stat card"><span className="stat-label">Busiest month</span><b className="stat-value">{peak ? MON[pm.indexOf(peak)] : '–'}</b>
          <span className="small muted">{peak ? `${plural(peak, 'control')} due` : 'Nothing due this year'}</span></div>
      </div>

      {/* ── the team ── */}
      <section className="ov-block">
        <div className="ov-blockh"><h2>{solo ? 'Controls owned' : 'Team and controls owned'}</h2>
          {!solo && <span className="small muted">Showing <b className="ov-strong">{who ? who.name : 'the whole team'}</b>{who && <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => setPerson(null)}>Show whole team</button>}</span>}</div>
        <p className="small muted" style={{ margin: 0 }}>{solo ? 'The bar splits the controls by frequency.' : 'Click a person to see only their controls below. Each bar splits their controls by frequency.'}</p>
        <ul className="ov-legend"><li><i className="ov-fm" />Monthly</li><li><i className="ov-fq" />Quarterly</li><li><i className="ov-fa" />Annual or half-yearly</li><li><i className="ov-fo" />Other (not on the calendar)</li></ul>
        <div className="card ov-org">
          <div className="ov-orgtop">{node(mgr)}</div>
          {reports.length > 0 && <><div className="ov-stem" /><div className="ov-kids" style={{ '--n': Math.min(reports.length, 6) } as React.CSSProperties}>{reports.map(p => node(p))}</div></>}
        </div>
        <div className="row">
          {!(solo && isMe) && <button type="button" className="btn primary" onClick={() => flash(`Would remind ${who ? who.name : `all ${team.length} people`} about ${plural(upcoming.length, 'upcoming control')}. Nothing was sent: reminders are not connected yet.`)}>✉ Send reminder to {who ? first(who.name) : solo ? first(mgr.name) : 'team'}</button>}
          <button type="button" className={solo && isMe ? 'btn primary' : 'btn'} disabled={!upcoming.length} onClick={invites}>📅 Download deadline invites{who ? ` for ${first(who.name)}` : ''}</button>
          <span className="small muted">{solo && isMe ? '' : 'Reminders are a preview. '}Invites are a calendar file of the {plural(upcoming.length, 'upcoming deadline')} in {year}, to send or import.</span>
        </div>
      </section>

      {/* ── the calendar ── */}
      <section className="ov-block">
        <div className="ov-blockh"><h2>Upcoming deadlines</h2>
          <div className="ov-nav"><button type="button" className="btn sm" aria-label="Previous month" disabled={month === 0} onClick={() => openMonth(month - 1)}>‹</button>
            <span className="ov-month">{MONTHS[month]} {year}</span>
            <button type="button" className="btn sm" aria-label="Next month" disabled={month === 11} onClick={() => openMonth(month + 1)}>›</button></div></div>
        <div className="ov-calwrap">
          <div className="card">
            <p className="small muted" style={{ marginTop: 0 }}>Each working day shows how many controls are due and whose they are. Darker days are busier. Click a day to list its controls.</p>
            <Heat />
            <div className="ov-cal" role="grid" aria-label={`Controls due in ${MONTHS[month]} ${year}`}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="ov-dow">{d}</div>)}
              {Array.from({ length: lead }, (_, i) => <div key={'x' + i} aria-hidden="true" />)}
              {Array.from({ length: days }, (_, i) => {
                const d = i + 1, iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
                const wd = new Date(year, month, d).getDay(), we = wd === 0 || wd === 6
                const list = byDay.get(iso) ?? []; const owners = [...new Set(list.map(o => o.owner))]
                if (we && !list.length) return <div key={iso} className="ov-day we"><span className="ov-dn">{d}</span></div>
                return <button key={iso} type="button" className={`ov-day ov-h${heat(list.length)}${iso === today ? ' today' : ''}`} aria-pressed={day === iso}
                  aria-label={`${fmt(iso)}: ${plural(list.length, 'control')} due`} onClick={() => setDay(day === iso ? null : iso)}>
                  <span className="ov-dn">{iso === today ? <b>{d}</b> : d}{list.some(o => o.status === 'overdue') && <span className="ov-flag" title="Overdue">!</span>}</span>
                  {list.length > 0 && <><span className="ov-cnt">{list.length}</span>
                    <span className="ov-ini">{owners.slice(0, 4).map(id => <span key={id} title={P.get(id)?.name}>{initials(P.get(id)?.name ?? '?')}</span>)}{owners.length > 4 && <span>+{owners.length - 4}</span>}</span></>}
                </button>
              })}
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 2 }}>{day ? fmt(day) : `${MONTHS[month]}: everything due`}</h3>
            <p className="small muted">{who ? `${first(who.name)}’s controls` : 'Team controls'} · {listed.length} due{counts.length ? ' · ' + counts.map(([s, n]) => `${n} ${STATUS_LABEL[s].toLowerCase()}`).join(', ') : ''}{day ? ' · click the day again for the whole month' : ''}</p>
            <div className="ov-list">
              {!listed.length && <p className="small muted">No controls due.</p>}
              {listed.map(o => { const c = C.get(o.control)!; const p = P.get(o.owner)!
                return <div key={o.control + o.period} className="ov-item">
                  <div className="ov-itemrow"><span className="ov-itemt">{c.name}</span>
                    {o.status === 'upcoming' && <button type="button" className="ov-mini" aria-label={`Remind ${p.name} about ${c.name}`} onClick={() => flash(`Would remind ${p.name} about ${c.ref}, due ${fmt(o.due)}. Nothing was sent: reminders are not connected yet.`)}>✉ Remind</button>}</div>
                  <div className="ov-itemm"><span className={`ov-pill s-${o.status}`}>{ICON[o.status]} {STATUS_LABEL[o.status]}</span>
                    {!day && <span>{fmt(o.due)}{o.expected ? ' (expected)' : ''}</span>}{day && o.expected && <span>expected date</span>}<span>{p.name}</span>
                    <span>{o.run ? <Link href={`/app/${orgId}/controls/runs/${o.run}`}>{c.ref}</Link> : <Link href={`/app/${orgId}/control/${c.id}`}>{c.ref}</Link>} · {FREQ_LABEL[freqOf(c.frequency)]} · {o.period}</span></div>
                </div> })}
            </div>
          </div>
        </div>
      </section>

      {/* ── the year ── */}
      <section className="ov-block">
        <div className="ov-blockh"><h2>Controls due per person across the year</h2></div>
        <div className="card">
          <p className="small muted" style={{ marginTop: 0 }}>Controls due each month in {year}. A red outline marks more than {WORKLOAD_LIMIT} in a month for one person. Click a month to open it in the calendar.</p>
          <div className="ov-hmwrap"><table className="ov-hm" aria-label="Controls due per person per month">
            <thead><tr><th />{MON.map((m, i) => <th key={m} className={`c${i === month ? ' sel' : ''}`}><button type="button" onClick={() => openMonth(i)} aria-label={`Open ${MONTHS[i]} in the calendar`}>{m}</button></th>)}</tr></thead>
            <tbody>
              {team.filter(p => !person || p.id === person).map(p => <tr key={p.id} className={p.manager ? 'mgr' : ''}><th>{p.name}{p.manager ? ' (manager)' : ''}</th>
                {st(p.id).pm.map((v, i) => <td key={i} className={`ov-h${heat(v)}${v > WORKLOAD_LIMIT ? ' over' : ''}`} title={`${p.name} · ${MONTHS[i]}: ${plural(v, 'control')} due${v > WORKLOAD_LIMIT ? `, over the limit of ${WORKLOAD_LIMIT}` : ''}`}>
                  <button type="button" onClick={() => openMonth(i)}>{v}</button></td>)}</tr>)}
              {!person && <tr className="tot"><th>Team total</th>{perMonth(occ).map((v, i) => <td key={i}>{v}</td>)}</tr>}
            </tbody>
          </table></div>
        </div>
      </section>

      <details className="ov-method small"><summary>How this page works</summary>
        <ul>
          <li>{firstLine ? 'This page shows your own controls and, if you manage anyone, your direct reports’ controls. ' : ''}Today is {new Date(today + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. The team is the manager and the people whose manager they are in the people list.</li>
          <li>A control is due after the period it covers ends. Where compliance has opened a run for the period, its due date is used. Otherwise the date is expected: the 5th working day of the next month for monthly controls, the 10th after each quarter end, and the 15th after the year end (and the half-year end, for half-yearly controls).</li>
          <li>Status comes from the run: Done (prepared by the due date), Done late (prepared after it), Overdue (still open after it), Upcoming (not due yet). No run opened means the date has passed and no run was opened for that period.</li>
          <li>Daily, weekly, continuous and event-driven controls are not on the calendar{offCal ? ` (${plural(offCal, 'control')} here)` : ''}.</li>
          <li>The limit of {WORKLOAD_LIMIT} controls per person per month matches the overloaded owner check in the reports.</li>
        </ul>
      </details>
      {toast && <div className="ov-toast" role="status" aria-live="polite"><b>Preview only</b>{toast}</div>}
    </div>
  )

  function node (p: CalPerson) {
    const s = st(p.id)
    return <button key={p.id} type="button" className={`ov-node${p.manager ? ' mgr' : ''}${person && person !== p.id ? ' dim' : ''}`} aria-pressed={person === p.id}
      aria-label={`${p.name}, ${plural(s.n, 'control')}. Show their controls.`} title={`${s.m} monthly · ${s.q} quarterly · ${s.a} annual${s.o ? ` · ${s.o} other` : ''}`} onClick={() => pickPerson(p.id)}>
      <span className="ov-who"><span className="ov-av">{initials(p.name)}</span><span><span className="ov-nm">{p.name}</span><span className="ov-rl">{p.role ?? 'No title'}</span></span></span>
      <span className="ov-nums"><span className="ov-big">{s.n}<small>controls</small></span>{p.manager && !solo && <span className="ov-big">{controls.length - s.n}<small>in team of {reports.length}</small></span>}</span>
      <span className="ov-bar" style={{ width: `${Math.max(14, 100 * s.n / maxN)}%` }} aria-hidden="true">
        {s.m > 0 && <span className="ov-fm" style={{ flexGrow: s.m }} />}{s.q > 0 && <span className="ov-fq" style={{ flexGrow: s.q }} />}{s.a > 0 && <span className="ov-fa" style={{ flexGrow: s.a }} />}{s.o > 0 && <span className="ov-fo" style={{ flexGrow: s.o }} />}</span>
      {s.over > 0 && <span className="ov-chip">▲ {s.peak} due in {MON[s.peakM]}</span>}
    </button>
  }
}

function Heat () {
  return <ul className="ov-legend">{HEAT_LABELS.map((l, i) => <li key={l}><i className={`ov-h${i}`} />{l}</li>)}</ul>
}
