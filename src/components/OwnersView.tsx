'use client'
// Control owners: every control mapped onto the people who own it, drawn as
// an org chart by reporting line. Filter by team, person, line of business, region
// or country, then pick anyone to see exactly which controls they own.
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { OwnerChart } from './OwnerChart'

export type OwnerPerson = { id: string, name: string, title: string | null, team: string, manager: string | null, active: boolean }
export type OwnerControl = { id: string, ref: string, name: string, process: string, frequency: string | null, key: boolean, owner: string | null,
  state: 'confirmed' | 'waiting' | 'disputed', segment: string[], business_unit: string[], region: string[], country: string[] }
type Geo = 'segment' | 'business_unit' | 'region' | 'country'
type Scope = 'all' | 'own' | 'team'
const STATE: Record<OwnerControl['state'], [string, string]> = { confirmed: ['Confirmed', 'eff'], waiting: ['Awaiting owner', 'test'], disputed: ['Disputed', 'def'] }
const ROWS = 300
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const first = (n: string) => n.split(/\s+/)[0] ?? n
const plural = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`
const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b))

export function OwnersView ({ orgId, people, controls, company }: { orgId: string, people: OwnerPerson[], controls: OwnerControl[], company: string }) {
  const [team, setTeam] = useState('all'); const [person, setPerson] = useState('all')
  const [geo, setGeo] = useState<Record<Geo, string>>({ segment: 'all', business_unit: 'all', region: 'all', country: 'all' })
  const [proc, setProc] = useState('all'); const [keyOnly, setKeyOnly] = useState(false)
  const [sel, setSel] = useState<string | null>(null); const [scope, setScope] = useState<Scope>('all')

  const P = useMemo(() => new Map(people.map(p => [p.id, p])), [people])
  const owned = useMemo(() => { const m = new Map<string, OwnerControl[]>(); for (const c of controls) if (c.owner) m.set(c.owner, [...(m.get(c.owner) ?? []), c]); return m }, [controls])
  // Each person's reports, across the company.
  const kids = useMemo(() => { const m = new Map<string, string[]>(); for (const p of people) if (p.manager && P.has(p.manager)) m.set(p.manager, [...(m.get(p.manager) ?? []), p.id]); return m }, [people, P])
  const desc = (id: string, seen = new Set([id])): string[] => (kids.get(id) ?? []).filter(k => !seen.has(k)).flatMap(k => { seen.add(k); return [k, ...desc(k, seen)] })
  // Only people who own a control, or manage someone who does, are drawn.
  const drawn = useMemo(() => { const s = new Set<string>(); const up = (id: string | null) => { while (id && !s.has(id)) { s.add(id); const p = P.get(id); id = p?.manager && P.get(p.manager)?.team === p.team ? p.manager : null } }
    for (const id of owned.keys()) up(id); return s }, [owned, P])
  const teams = useMemo(() => uniq(people.filter(p => drawn.has(p.id)).map(p => p.team)), [people, drawn])

  const geoOk = (c: OwnerControl) => (Object.keys(geo) as Geo[]).every(g => geo[g] === 'all' || c[g].includes(geo[g]))
  const passC = (c: OwnerControl) => (proc === 'all' || c.process === proc) && (!keyOnly || c.key) && geoOk(c)
  const geoOn = (Object.values(geo)).some(v => v !== 'all')
  const matchP = (id: string) => { const p = P.get(id)!; return (team === 'all' || p.team === team) && (person === 'all' || id === person) && (!geoOn || (owned.get(id) ?? []).some(geoOk)) }
  const ownF = (id: string) => (owned.get(id) ?? []).filter(passC)
  const teamF = (id: string) => [id, ...desc(id)].flatMap(ownF)
  const matchedAll = controls.filter(c => (c.owner ? matchP(c.owner) : team === 'all' && person === 'all') && passC(c))
  const anyFilter = team !== 'all' || person !== 'all' || geoOn || proc !== 'all' || keyOnly
  const clearAll = () => { setTeam('all'); setPerson('all'); setGeo({ segment: 'all', business_unit: 'all', region: 'all', country: 'all' }); setProc('all'); setKeyOnly(false); setScope('all') }
  const unowned = controls.filter(c => !c.owner).length

  const opts = {
    segment: uniq(controls.flatMap(c => c.segment)), business_unit: uniq(controls.flatMap(c => c.business_unit)), region: uniq(controls.flatMap(c => c.region)), country: uniq(controls.flatMap(c => c.country)),
    person: people.filter(p => owned.has(p.id) && (team === 'all' || p.team === team)).sort((a, b) => a.name.localeCompare(b.name)),
    process: uniq(controls.map(c => c.process))
  }
  const pick = (id: string) => { setSel(id); setScope(desc(id).some(k => owned.has(k)) ? 'team' : 'own') }

  const p = sel ? P.get(sel) : undefined
  const list = scope === 'all' || !p ? matchedAll : (scope === 'team' ? teamF(p.id) : ownF(p.id)).filter(c => c.owner && matchP(c.owner))
  const owners = new Set(list.map(c => c.owner).filter(Boolean)).size
  const keyN = list.filter(c => c.key).length; const disN = list.filter(c => c.state === 'disputed').length
  const hasTeam = !!p && desc(p.id).some(k => owned.has(k))
  const parts = [team !== 'all' && team, person !== 'all' && P.get(person)?.name, geo.segment !== 'all' && geo.segment, geo.business_unit !== 'all' && geo.business_unit, geo.region !== 'all' && geo.region, geo.country !== 'all' && geo.country, proc !== 'all' && proc, keyOnly && 'Key controls'].filter(Boolean)
  const bars = (f: (c: OwnerControl) => string[]) => { const m = new Map<string, number>(); for (const c of list) for (const k of f(c)) m.set(k, (m.get(k) ?? 0) + 1)
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8); const mx = Math.max(1, ...top.map(x => x[1])); return top.map(([label, n]) => ({ label, n, w: `${Math.round(n / mx * 100)}%` })) }
  const byProc = bars(c => [c.process]); const byCountry = bars(c => c.country.length ? c.country : ['No entity'])
  const role = (x: OwnerPerson) => [x.title, x.team].filter(Boolean).join(' · ')

  return (
    <div className="own">
      <div style={{ maxWidth: 820 }}>
        <h1 className="own-h1">Control owners</h1>
        <p className="own-lead">Controls mapped to the organisation and its people. Filter by team, person, line of business, region or country, then select anyone in the chart to see exactly which controls they own.</p>
        <Link className="btn" href={`/app/${orgId}/due`}>📅 Upcoming deadlines, by team →</Link>
      </div>

      <section aria-label="Filters" className="panel own-filters">
        <div className="own-frow">
          <div className="fld"><label htmlFor="f-team">Team</label>
            <select id="f-team" className={'fsel' + (team !== 'all' ? ' act' : '')} value={team} onChange={e => { setTeam(e.target.value); setPerson('all'); setScope('all') }}>
              <option value="all">All teams</option>{teams.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
          <div className="fld"><label htmlFor="f-person">Person</label>
            <select id="f-person" className={'fsel' + (person !== 'all' ? ' act' : '')} value={person} onChange={e => { const v = e.target.value; setPerson(v); if (v !== 'all') { setSel(v); setScope('own') } else setScope('all') }}>
              <option value="all">All people</option>{opts.person.map(x => <option key={x.id} value={x.id}>{x.name} · {x.team}</option>)}</select></div>
          <div className="fld"><label htmlFor="f-proc">Process</label>
            <select id="f-proc" className={'fsel' + (proc !== 'all' ? ' act' : '')} value={proc} onChange={e => setProc(e.target.value)}>
              <option value="all">All processes</option>{opts.process.map(x => <option key={x} value={x}>{x}</option>)}</select></div>
          {([['segment', 'Line of business', 'All'], ['business_unit', 'Business unit', 'All units'], ['region', 'Region', 'All regions'], ['country', 'Country', 'All countries']] as [Geo, string, string][]).map(([g, label, all]) =>
            <div key={g} className="fld"><label htmlFor={'f-' + g}>{label}</label>
              <select id={'f-' + g} className={'fsel' + (geo[g] !== 'all' ? ' act' : '')} value={geo[g]} disabled={!opts[g].length} onChange={e => { setGeo({ ...geo, [g]: e.target.value }); setScope('all') }}>
                <option value="all">{opts[g].length ? all : 'No entities linked'}</option>{opts[g].map(v => <option key={v} value={v}>{v}</option>)}</select></div>)}
          <div className="own-fend">
            <button type="button" className={'tog' + (keyOnly ? ' on' : '')} aria-pressed={keyOnly} onClick={() => setKeyOnly(!keyOnly)}><span className="sw" aria-hidden="true" />Key only</button>
            {anyFilter && <button type="button" className="clear" onClick={clearAll}>Clear</button>}
          </div>
        </div>
      </section>

      <section aria-label="Summary" className="own-kpis">
        <div className="panel kpi"><b>{new Set(matchedAll.map(c => c.owner).filter(Boolean)).size}</b><span>Control owners</span></div>
        <div className="panel kpi"><b>{matchedAll.length}</b><span>Controls</span></div>
        <div className="panel kpi"><b>{matchedAll.filter(c => c.key).length}</b><span>Key controls</span></div>
        <div className="panel kpi"><b>{matchedAll.filter(c => c.state === 'waiting').length}</b><span>Owner yet to confirm they own it</span></div>
        <div className="panel kpi"><b style={{ color: 'var(--bad)' }}>{matchedAll.filter(c => c.state === 'disputed').length}</b><span>Owner says it is not theirs</span></div>
      </section>

      <section aria-label="Organisation chart" className="panel" style={{ padding: '20px 20px 24px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <p className="muted" style={{ margin: 0 }}>Drawn by reporting line from the directory, for the controls that match your filters. Click anyone to see their controls. An owner confirms each control is theirs, or says “This isn’t my control” on it; compliance then reassigns a disputed one under My tasks.
          {unowned > 0 && <> {plural(unowned, 'control has', 'controls have')} no owner matched in the directory: see the <Link href={`/app/${orgId}/controls/inventory`}>control inventory</Link>.</>}</p>
        {!teams.length && <p className="muted" style={{ margin: 0 }}>No control has an owner in the directory yet. Load the directory and the RCM under <Link href={`/app/${orgId}/master_data`}>Master data</Link>.</p>}
        {teams.length > 0 && <OwnerChart people={people} controls={matchedAll} company={team === 'all' ? company : team} selected={scope === 'all' ? null : sel} pick={pick} />}
      </section>

      <section aria-label="Selected controls" aria-live="polite" className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div className="own-dethead">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className={'av ' + (scope === 'all' || !p ? 'all' : 'l1')}>{scope === 'all' || !p ? 'Σ' : initials(p.name)}</span>
            <div><h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, lineHeight: 1.2 }}>{scope === 'all' || !p ? (anyFilter ? 'Controls matching your filters' : 'All controls') : p.name}</h2>
              <p style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>{scope === 'all' || !p ? (anyFilter ? parts.join(' · ') : 'Every team, line of business and country') : role(p)}</p></div>
          </div>
          <div className="seg" role="group" aria-label="Which controls to list">
            <button type="button" className={scope === 'all' ? 'on' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>All matching filters</button>
            {p && <button type="button" className={scope === 'own' ? 'on' : ''} aria-pressed={scope === 'own'} onClick={() => setScope('own')}>{first(p.name)} only</button>}
            {p && hasTeam && <button type="button" className={scope === 'team' ? 'on' : ''} aria-pressed={scope === 'team'} onClick={() => setScope('team')}>{first(p.name)} + team</button>}
          </div>
        </div>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: 'var(--ink)' }}>
          {scope === 'all' || !p
            ? `${plural(list.length, 'control')} owned by ${plural(owners, 'person', 'people')}${anyFilter ? ' match your filters' : ''}${disN ? `, with ${disN} where the owner disputes ownership` : ''}. Click anyone in the chart, or an owner in the table, to focus on them.`
            : scope === 'team' && hasTeam
              ? `${first(p.name)}’s team of ${desc(p.id).length + 1} owns ${plural(list.length, 'control')}${anyFilter ? ' within your filters' : ''}, spread across ${plural(owners, 'person', 'people')}. ${first(p.name)} owns ${ownF(p.id).length} directly${disN ? `; ${disN} disputed` : ''}.`
              : `${first(p.name)} owns ${plural(list.length, 'control')} directly${anyFilter ? ' within your filters' : ''}, ${keyN} of them key.${hasTeam ? ` Choose “${first(p.name)} + team” to include everyone reporting to ${first(p.name)}.` : ''}`}
        </p>
        <div className="own-detrow">
          <div className="own-bars"><h3 className="lbl" style={{ margin: 0 }}>By process</h3>
            {byProc.map(b => <div key={b.label} className="pbar"><span>{b.label}</span><span className="trk"><span style={{ width: b.w }} /></span><span className="n">{b.n}</span></div>)}</div>
          <div className="own-bars"><h3 className="lbl" style={{ margin: 0 }}>By country</h3>
            {byCountry.map(b => <div key={b.label} className="pbar"><span>{b.label}</span><span className="trk g"><span style={{ width: b.w }} /></span><span className="n">{b.n}</span></div>)}</div>
          <div className="own-tiles">
            <div><b>{list.length}</b><span>Controls listed</span></div><div><b>{keyN}</b><span>Key controls</span></div>
            <div><b>{owners}</b><span>Owners involved</span></div><div className="bad"><b>{disN}</b><span>Disputed</span></div>
          </div>
        </div>
        <div style={{ overflowX: 'auto', border: '1px solid var(--line)', borderRadius: 14 }}>
          <table className="tbl">
            <thead><tr><th scope="col">Control ID</th><th scope="col">Control</th><th scope="col">Process</th><th scope="col">Frequency</th><th scope="col">Key</th><th scope="col">Owner</th><th scope="col">Team</th><th scope="col">Line of business</th><th scope="col">Country · Region</th><th scope="col">Status</th></tr></thead>
            <tbody>{list.slice(0, ROWS).map(c => { const o = c.owner ? P.get(c.owner) : undefined
              return <tr key={c.id}>
                <td className="mono"><Link href={`/app/${orgId}/control/${c.id}`}>{c.ref}</Link></td><td style={{ fontWeight: 500 }}>{c.name}</td><td>{c.process}</td>
                <td style={{ textTransform: 'capitalize' }}>{c.frequency ?? '–'}</td><td>{c.key && <span className="keyb">KEY</span>}</td>
                <td>{o ? <button type="button" className="ownbtn" onClick={() => { setSel(o.id); setScope('own') }}>{o.name}</button> : <span className="muted">Not matched</span>}</td>
                <td>{o?.team ?? '–'}</td><td>{c.segment.join(', ') || '–'}</td><td>{[c.country.join(', '), c.region.join(', ')].filter(Boolean).join(' · ') || '–'}</td>
                <td><span className={'st ' + STATE[c.state][1]}>{STATE[c.state][0]}</span></td></tr> })}</tbody>
          </table>
          {!list.length && <p style={{ margin: 0, padding: 24, textAlign: 'center', color: 'var(--ink-2)', fontSize: 14 }}>No controls match these filters.</p>}
          {list.length > ROWS && <p style={{ margin: 0, padding: 14, textAlign: 'center', color: 'var(--ink-2)', fontSize: 13 }}>Showing the first {ROWS} of {list.length}. Narrow the filters, or open the <Link href={`/app/${orgId}/controls/inventory`}>control inventory</Link>.</p>}
        </div>
      </section>
    </div>
  )
}
