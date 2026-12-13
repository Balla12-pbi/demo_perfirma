'use client'
// The Monitoring centre: one readiness figure for the programme, the headline figures, and each centre's
// overall status with a link to it. The detail is in each centre; the analysis in Analytics & Strategy.
// Each person can choose what they see and in which order; the choice is kept in their browser.
import { useEffect, useState } from 'react'
import { CENTRE_STATE_LABEL, type CentreCard } from '@/lib/domain/monitoring'

type Pref = { ring: boolean, hideK: string[], hideC: string[], order: string[] }
const KEY = 'perfirma.monitoring.view'
const STD: Pref = { ring: true, hideK: [], hideC: [], order: [] }

type Bar = { label: string, done: number, total: number, note: string, href?: string }
export type Dash = {
  readiness: number
  kpis: { label: string, value: string, sub: string, tone?: 'bad' | 'warn' | 'good', href?: string }[]
  progress: Bar[]
  centres: CentreCard[]
}
const pct = (a: number, b: number) => b ? Math.round(a / b * 100) : 0

export function MonitorDash ({ d, base }: { d: Dash, base: string }) {
  const R = 52; const L = 2 * Math.PI * R
  const tone = d.readiness >= 80 ? 'good' : d.readiness >= 50 ? 'warn' : 'bad'
  const [p, setP] = useState<Pref>(STD); const [edit, setEdit] = useState(false)
  useEffect(() => { try { const v = localStorage.getItem(KEY); if (v) setP({ ...STD, ...JSON.parse(v) }) } catch { /* the standard view */ } }, [])
  const keep = (n: Pref) => { setP(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* kept for this visit */ } }
  const flip = (list: string[], k: string) => list.includes(k) ? list.filter(x => x !== k) : [...list, k]
  // The cards in the chosen order; any the order does not name keep their place after it.
  const rank = (k: string) => { const i = p.order.indexOf(k); return i < 0 ? 1000 + d.centres.findIndex(c => c.key === k) : i }
  const all = [...d.centres].sort((a, b) => rank(a.key) - rank(b.key))
  const move = (k: string, by: -1 | 1) => { const keys = all.map(c => c.key); const i = keys.indexOf(k); const j = i + by; if (j < 0 || j >= keys.length) return
    [keys[i], keys[j]] = [keys[j], keys[i]]; keep({ ...p, order: keys }) }
  const centres = all.filter(c => !p.hideC.includes(c.key)); const kpis = d.kpis.filter(k => !p.hideK.includes(k.label))
  const groups = [...new Set(centres.map(c => c.group))]
  const custom = !p.ring || p.hideK.length > 0 || p.hideC.length > 0 || p.order.length > 0
  return (
    <div className="md3">
      <div className="md3-tools"><p className="small muted md3-note">Each centre's overall status. For the detail, open the centre; for the analysis (integrity, efficiency, risk), go to <a href={base + '/analytics'}>Analytics &amp; Strategy</a>.</p>
        <span className="small muted">{custom ? 'Your view: chosen by you, kept in this browser.' : 'The standard view.'}</span>
        <button type="button" className={'btn sm' + (edit ? ' primary' : '')} aria-expanded={edit} onClick={() => setEdit(!edit)}>{edit ? 'Done' : 'Customise the view'}</button></div>
      {edit && <section className="card md3-edit" aria-label="Customise the view">
        <div><b>Headline figures</b>
          <label><input type="checkbox" checked={p.ring} onChange={() => keep({ ...p, ring: !p.ring })} /> Programme readiness</label>
          {d.kpis.map(k => <label key={k.label}><input type="checkbox" checked={!p.hideK.includes(k.label)} onChange={() => keep({ ...p, hideK: flip(p.hideK, k.label) })} /> {k.label}</label>)}</div>
        <div><b>Centres, in this order</b>
          <ol>{all.map((c, i) => <li key={c.key}><label><input type="checkbox" checked={!p.hideC.includes(c.key)} onChange={() => keep({ ...p, hideC: flip(p.hideC, c.key) })} /> {c.name} <small className="muted">{c.group}</small></label>
            <span><button type="button" className="btn sm" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(c.key, -1)}>↑</button><button type="button" className="btn sm" aria-label={`Move ${c.name} down`} disabled={i === all.length - 1} onClick={() => move(c.key, 1)}>↓</button></span></li>)}</ol></div>
        <div><button type="button" className="btn sm" disabled={!custom} onClick={() => keep(STD)}>Back to the standard view</button></div>
      </section>}
      {(p.ring || kpis.length > 0) && <section className={'md3-hero' + (!p.ring ? ' noring' : '')}>
        {p.ring && <div className={'md3-ring ' + tone}>
          <svg viewBox="0 0 120 120" role="img" aria-label={`Programme readiness ${d.readiness}%`}>
            <circle cx="60" cy="60" r={R} className="md3-ringbg" />
            <circle cx="60" cy="60" r={R} className="md3-ringfg" strokeDasharray={`${(d.readiness / 100) * L} ${L}`} transform="rotate(-90 60 60)" />
            <text x="60" y="60" className="md3-ringv">{d.readiness}%</text><text x="60" y="76" className="md3-rings">ready</text>
          </svg>
          <div><b>Programme readiness</b><span>The average progress of owners confirming controls, workflows, IT records, key reports{d.progress.length > 5 ? ' and flowcharts' : ''}.</span>
            <span className={'md3-status ' + tone}>{tone === 'good' ? 'On track' : tone === 'warn' ? 'Needs attention' : 'Early days'}</span></div>
        </div>}
        {kpis.length > 0 && <div className="md3-kpis">{kpis.map(k => { const body = <><span>{k.label}</span><b>{k.value}</b><small>{k.sub}</small></>
          return k.href ? <a key={k.label} href={base + k.href} className={'md3-kpi ' + (k.tone ?? '')}>{body}</a> : <div key={k.label} className={'md3-kpi ' + (k.tone ?? '')}>{body}</div> })}</div>}
      </section>}

      <div className="md3-groups">{groups.map(g => { const cs = centres.filter(c => c.group === g)
        return <section key={g} className={'md3-centres' + (cs.length > 1 ? ' wide' : '')} style={{ ['--n' as any]: cs.length }} aria-label={g}><h2>{g}</h2>
        <div className="md3-cgrid">{cs.map(c => <a key={c.key} href={base + c.href} className={'md3-centre ' + c.state}>
          <div className="md3-ch"><b>{c.name}</b><span className={'md3-cst ' + c.state}>{CENTRE_STATE_LABEL[c.state]}</span></div>
          {c.total !== null && <><div className="md3-track" title={`${c.done} of ${c.total}`}><span style={{ width: `${pct(c.done ?? 0, c.total)}%` }} /></div>
            <small className="md3-cn">{c.total ? `${c.done} of ${c.total} · ${pct(c.done ?? 0, c.total)}%` : 'Nothing yet'}</small></>}
          <span className="md3-cl">{c.line}</span><span className="md3-open" aria-hidden="true">Open →</span></a>)}</div></section> })}</div>
      {p.ring && d.progress.length > 0 && <section className="card md3-parts" aria-label="What makes up readiness"><h2>What makes up the {d.readiness}% readiness</h2>
        <ul>{d.progress.map(b => <li key={b.label}><span><b>{b.label}</b><small>{b.total ? `${b.done} of ${b.total} ${b.note}` : `No ${b.note} yet`}</small></span>
          <div className="md3-track sm"><span style={{ width: `${pct(b.done, b.total)}%` }} /></div><em>{pct(b.done, b.total)}%</em></li>)}</ul></section>}
    </div>
  )
}
