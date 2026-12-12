'use client'
// The flowchart inventory: ask for flowcharts in plain words ("payroll flowcharts in the US"), see the
// inventory at a glance, filter by where they apply, and open one. Status says whether each is current,
// due a review (approved over a year ago, or a change reported on its controls since) or still a draft.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type FormEvent } from 'react'
import { api } from '@/lib/ui/api'
import { DIMS, DIM_LABEL, STATUS_LABEL, matches, options, parseAsk, shown, type Filters, type InvDim, type InvRow } from '@/lib/domain/flowInventory'
import { FlowchartsPanel } from '@/components/FlowchartsPanel'

const TONE = { current: 'ok', review_due: 'due', draft: 'draft' } as const

export function FlowInventory ({ orgId, rows, owners, people, canEdit }: { orgId: string, rows: InvRow[], owners: Record<string, string>, people: { id: string, name: string }[], canEdit: boolean }) {
  const router = useRouter()
  const [f, setF] = useState<Filters>({}); const [text, setText] = useState(''); const [reply, setReply] = useState(''); const [q, setQ] = useState('')
  const [st, setSt] = useState<string>(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState<string | null>(null)
  const list = useMemo(() => rows.filter(r => matches(r, f, text) && (!st || r.status === st)), [rows, f, text, st])
  const count = (k: InvDim) => new Set(list.flatMap(r => r.values[k])).size
  const set = (k: InvDim, v: string) => { const n = { ...f }; if (v) n[k] = v; else delete n[k]; setF(n); setReply('') }
  const clear = () => { setF({}); setText(''); setReply(''); setSt(''); setQ('') }

  const run = (question: string) => {
    const s = question.trim(); if (!s) return
    const nf = parseAsk(s, rows); const keys = Object.keys(nf) as InvDim[]
    if (keys.length) {
      const n = rows.filter(r => matches(r, nf)).length
      setF(nf); setText(''); setReply(`${n} flowchart${n === 1 ? '' : 's'} for ${keys.map(k => `${DIM_LABEL[k].toLowerCase()}: ${nf[k]}`).join(', ')}. The filters are set below.`)
    } else { setF({}); setText(s); setReply(`No filter matched, so every field was searched for “${s}”.`) }
  }
  const ask = (e: FormEvent) => { e.preventDefault(); run(q) }
  // Suggestions built from what the company has, so each one finds something.
  const sugg = useMemo(() => {
    const out: string[] = []; const o = options(rows, 'owner')[0]; const t = options(rows, 'team')[0]
    const r = rows.find(x => x.values.process.length === 1 && x.values.country.length === 1) ?? rows.find(x => x.values.process.length === 1)
    if (r) out.push(r.values.country.length === 1 ? `${r.values.process[0]} flowcharts in ${r.values.country[0]}` : `${r.values.process[0]} flowcharts`)
    if (o) out.push(`Flowcharts owned by ${o}`); if (t) out.push(`Everything for the ${t} team`)
    return out
  }, [rows])

  const setOwner = async (id: string, person: string) => {
    setBusy(id); setErr('')
    try { await api(`/api/orgs/${orgId}/flowcharts/owner`, { method: 'POST', json: { flowchart_id: id, person_id: person || null } }); router.refresh() }
    catch (e: any) { setErr(e.message) } finally { setBusy(null) }
  }
  const due = rows.filter(r => r.status === 'review_due').length

  return <div className="fi">
    <section className="fi-hero">
      <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="8" height="5" rx="1" /><rect x="13" y="16" width="8" height="5" rx="1" /><path d="M7 8v4.5h10V16" /></svg></span>
        <div><div className="fi-eye"><Link href={`/app/${orgId}/documentation`}>Documentation Centre</Link> · Process</div><h1>Flowchart inventory</h1><Link className="fi-guide" href={`/app/${orgId}/flowcharts/guide`}>How a flowchart is made, in nine steps →</Link></div></div>
      <form className="fi-ask" onSubmit={ask} role="search" aria-label="Ask the inventory">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /></svg>
        <label htmlFor="fi-q" className="sr-only">What flowchart are you looking for?</label>
        <input id="fi-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="What are you looking for? For example, payroll flowcharts in the US" />
        <button type="submit">Ask →</button>
      </form>
      {reply && <p className="fi-reply" aria-live="polite">{reply}</p>}
      {sugg.length > 0 && <div className="fi-sugg">{sugg.map(s => <button key={s} type="button" onClick={() => { setQ(s); run(s) }}>{s}</button>)}</div>}
    </section>

    <Link className="mx-ex" href={`/app/${orgId}/flowcharts/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See a finished flowchart</b><small>Icons that open the control, risk, report and AI agent behind a step, and three teams signing off together.</small></span><span className="go">Open the example →</span></Link>

    <section className="fi-card" aria-label="Inventory at a glance">
      <span className="fi-lbl">At a glance · follows your filters</span>
      <div className="fi-stats">{([['Flowcharts', list.length], ['Processes', count('process')], ['Entities', count('entity')], ['Owners', count('owner')], ['Review due', list.filter(r => r.status === 'review_due').length]] as const).map(([l, n]) =>
        <div key={l}><span className={'fi-orb' + (l === 'Review due' && n ? ' due' : '')}>{n}</span><span>{l}</span></div>)}</div>
    </section>

    <section className="fi-card" aria-label="Filters">
      <div className="fi-row"><span className="fi-lbl">Filter</span><button type="button" className="btn sm" onClick={clear}>Clear all filters</button></div>
      <div className="fi-filters">
        {DIMS.map(k => { const opts = options(rows.filter(r => matches(r, f, text, k)), k)
          return <label key={k} className="fi-fl">{DIM_LABEL[k]}<select className={f[k] ? 'on' : ''} value={f[k] ?? ''} onChange={e => set(k, e.target.value)}><option value="">All</option>{opts.map(o => <option key={o}>{o}</option>)}</select></label> })}
        <label className="fi-fl">Status<select className={st ? 'on' : ''} value={st} onChange={e => setSt(e.target.value)}><option value="">All</option>{Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
    </section>

    <section className="fi-card" aria-label="Flowcharts">
      <div className="fi-row"><span className="fi-lbl">Flowcharts</span><span className="small muted">{list.length} of {rows.length} shown{due ? ` · ${due} due a review` : ''}</span></div>
      <div className="fi-legend"><span><i className="fi-st ok">Current</i>Approved in the last 12 months, no change since</span><span><i className="fi-st due">Review due</i>Approved over a year ago, or a change was reported on its controls</span><span><i className="fi-st draft">Draft</i>Not yet approved</span></div>
      {err && <div className="notice bad">{err}</div>}
      <div className="table-wrap"><table className="fi-table"><thead><tr><th>Flowchart</th>{DIMS.map(k => <th key={k}>{DIM_LABEL[k]}</th>)}<th>Status</th><th><span className="sr-only">Open</span></th></tr></thead>
        <tbody>{list.map(r => <tr key={r.id}>
          <td><span className="fi-ref">{r.ref} · v{r.version}</span><br /><b>{r.title}</b></td>
          {DIMS.map(k => <td key={k} title={r.values[k].length > 1 ? r.values[k].join(', ') : undefined}>{k === 'owner' && canEdit
            ? <select className="fi-own" aria-label={`Owner of ${r.title}`} disabled={busy === r.id} value={owners[r.id] ?? ''} onChange={e => setOwner(r.id, e.target.value)}><option value="">No owner</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            : shown(r.values[k])}</td>)}
          <td><span className={'fi-st ' + TONE[r.status]} title={r.why ?? undefined}>{STATUS_LABEL[r.status]}</span></td>
          <td><Link className="fi-open" href={`/app/${orgId}/chart/${r.id}`}>Open ↗</Link></td></tr>)}
          {!list.length && <tr><td colSpan={DIMS.length + 3} className="muted">{rows.length ? 'No flowchart matches these filters.' : 'No flowcharts yet.'}</td></tr>}</tbody></table></div>
      <p className="small muted" style={{ margin: 0 }}>Segment, entity, region, country and FSLI come from the controls each flowchart is linked to; teams from its lanes.</p>
    </section>

    {canEdit && <FlowchartsPanel orgId={orgId} canEdit toolsOnly />}
  </div>
}
