'use client'
// The 2nd line's home: the control framework as one picture. The Governance Centre sits above
// and oversees, approves and acts on insights; below it, the three centres the year runs through:
// Control Execution, the Documentation Centre and Analytics & Strategy, joined by what passes
// between them. A search across what the company keeps, and common questions, sit on top.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type FormEvent } from 'react'
import { search, type Place } from '@/lib/domain/homeSearch'

export type Found = Place
export type FrameCentre = { id: 'gov' | 'exe' | 'doc' | 'an', name: string, tags: string[], path: string, cta: string, figure?: string, locked?: boolean }

type Id = FrameCentre['id']
// Each link: from, to, its label, and how it is drawn.
const LINKS: { a: Id, b: Id, label: string, about: string }[] = [
  { a: 'gov', b: 'exe', label: 'Oversees', about: 'Governance sees whether each control was confirmed on time.' },
  { a: 'gov', b: 'doc', label: 'Approves', about: 'Governance approves the documentation: workflows, flowcharts and changes.' },
  { a: 'gov', b: 'an', label: 'Insights', about: 'Governance acts on what Analytics finds.' },
  { a: 'doc', b: 'exe', label: 'Definitions', about: 'Execution follows each control as the Documentation Centre defines it.' },
  { a: 'exe', b: 'doc', label: 'Changes', about: 'A change flagged when a control is confirmed goes back to the documentation.' },
  { a: 'doc', b: 'an', label: 'Data', about: 'Analytics reads the documentation, and what execution records, for its insights.' }
]
const FITS: [string, string, string][] = [
  ['Document', 'doc', 'The Documentation Centre holds how the processes, controls and technology work.'],
  ['Execute', 'exe', 'Owners confirm each control was done on time, link the evidence and flag any change.'],
  ['Analyse', 'an', 'Analytics reads data from every centre and turns it into insights.'],
  ['Oversee', 'gov', 'The Governance Centre oversees every centre, approves and acts on the insights.']
]
// What each centre is, shown when it is selected in the picture: what it holds and what it trades with the others.
type About = { desc: string, inside: string[], flows: [string, Id, string, string][] }
const ABOUT: Record<Id, About> = {
  gov: { desc: 'Oversees every centre: where each stands, the master data, user access, what the 1st line asks and the log of every change. It approves the documentation and acts on the insights.',
    inside: ['Monitoring centre', 'Master data', 'User access', 'Communication', 'Consultation centre', 'Logs'],
    flows: [['↓', 'exe', 'Control Execution Centre', 'oversight of late and missed controls'], ['↓', 'doc', 'Documentation Centre', 'approval of workflows, flowcharts and changes'], ['↑', 'an', 'Analytics & Strategy', 'insights to act on']] },
  exe: { desc: 'Owners confirm each control was performed, on time, with a link to the evidence, and flag anything that has changed so the documentation can be updated.',
    inside: ['Owner confirmation', 'On-time tracking', 'Evidence links', 'Overdue controls', 'Change flags'],
    flows: [['←', 'doc', 'Documentation Centre', 'control definitions and owners'], ['→', 'doc', 'Documentation Centre', 'changes flagged when a control is confirmed'], ['↑', 'gov', 'Governance Centre', 'oversight of late or missed controls']] },
  doc: { desc: 'How the processes run, which controls cover them, and the technology and data behind them. Its areas are linked, so a change in one shows where else it matters.',
    inside: ['Controls & workflows', 'Flowcharts', 'Service organisations', 'AI in controls', 'IT systems', 'IT dependencies', 'Data'],
    flows: [['→', 'exe', 'Control Execution Centre', 'control definitions and owners'], ['←', 'exe', 'Control Execution Centre', 'changes flagged on confirming'], ['→', 'an', 'Analytics & Strategy', 'the records it analyses'], ['↑', 'gov', 'Governance Centre', 'approval of the documentation']] },
  an: { desc: 'Reads the records of every centre to show where effort goes, where risk builds up and what to change next, and checks that the data holds together.',
    inside: ['Data integrity', 'Efficiency', 'Risk', 'Scenario'],
    flows: [['←', 'doc', 'Documentation Centre', 'the records of every centre'], ['←', 'exe', 'Control Execution Centre', 'when each control was confirmed'], ['↑', 'gov', 'Governance Centre', 'insights to act on']] }
}
const KEY: [string, Id][] = [['Oversight', 'gov'], ['Execution', 'exe'], ['Documentation', 'doc'], ['Insights', 'an']]
const ICON: Record<Id, string> = {
  gov: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  exe: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  an: '<path d="M4 20h16M7 16v-4M11 16V8M15 16v-6M19 16V5"/>'
}
// The three things each centre is about, shown as circled icons when it is selected.
const HIGHLIGHTS: Record<Id, [string, string][]> = {
  gov: [['Oversight', '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
    ['Sign-offs', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 20h6"/>'],
    ['Escalations', '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.5"/>']],
  exe: [['Owner confirmed', '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8"/>'],
    ['On time', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
    ['Evidence linked', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>']],
  doc: [['Process', '<rect x="3" y="3" width="8" height="5" rx="1"/><rect x="13" y="16" width="8" height="5" rx="1"/><path d="M7 8v4.5h10V16"/>'],
    ['Controls', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'],
    ['Technology', '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/>']],
  an: [['Trends', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
    ['Effort', '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>'],
    ['Recommendations', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>']]
}

// Where each centre sits in the picture (a 1000 × 330 box: wide and short, so the page fits one screen).
const AT: Record<Id, [number, number]> = { gov: [500, 46], exe: [167, 238], doc: [500, 238], an: [833, 238] }
const R = 58

export function HomeFrame ({ orgId, orgLine, centres, index, chips }: { orgId: string, orgLine: string, centres: FrameCentre[], index: Found[], chips: { label: string, path: string }[] }) {
  const router = useRouter()
  const [hot, setHot] = useState<Id | null>(null); const [sel, setSel] = useState<Id | null>(null)
  const [q, setQ] = useState(''); const [asked, setAsked] = useState(false)
  const at = (p: string) => `/app/${orgId}${p}`
  const by = useMemo(() => new Map(centres.map(c => [c.id, c])), [centres])
  // A centre in the picture is selected, not opened: its description takes the place of How it fits together.
  const go = (id: Id) => setSel(s => s === id ? null : id)
  const open = (id: Id) => { const c = by.get(id); if (c && !c.locked) router.push(at(c.path)) }
  const key = (id: Id) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(id) } }
  const focus = hot ?? sel
  const lit = (l: { a: Id, b: Id }) => !focus || l.a === focus || l.b === focus

  // The search: as you type, the centres, sub-centres and records the words point to; Enter goes to the first.
  const found = useMemo(() => search(q, index), [q, index])
  const ask = (e: FormEvent) => { e.preventDefault(); if (found[0]) router.push(at(found[0].path)); else setAsked(true) }

  const [gx, gy] = AT.gov; const [ex, ey] = AT.exe; const [dx, dy] = AT.doc; const [ax, ay] = AT.an
  const pill = (x: number, y: number, text: string, tone: Id, on: boolean) => { const w = text.length * 9.2 + 26
    return <g className={'hf-pill t-' + tone + (on ? '' : ' dim')}><rect x={x - w / 2} y={y - 13} width={w} height={26} rx={13} /><text x={x} y={y + 4.5}>{text.toUpperCase()}</text></g> }
  const on = (a: Id, b: Id) => lit({ a, b })

  return <div className="hf">
    <header className="hf-top">
      <h1>Welcome to <span>Perfirma</span></h1>
      <p className="hf-org">{orgLine}</p>
      <form className="hf-search" onSubmit={ask} role="search" aria-label="Search Perfirma">
        <span className="hf-sico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /></svg></span>
        <label htmlFor="hf-q" className="sr-only">What are you looking for?</label>
        <input id="hf-q" type="search" autoComplete="off" value={q} onChange={e => { setQ(e.target.value); setAsked(false) }} placeholder="What are you looking for? A control, an owner, a system, a page…" />
        <button type="submit" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      </form>
      {q.trim() && (found.length > 0 || asked) && <div className="hf-found" aria-live="polite">{found.length
        ? <ul>{found.map((f, i) => <li key={f.path + f.label}><Link href={at(f.path)} className={i ? '' : 'first'}><b>{f.label}</b><span>{i ? f.sub : `${f.sub} · press Enter`}</span></Link></li>)}</ul>
        : <p>Nothing matches “{q}”. Try a centre, a page, a control reference or a system.</p>}</div>}
      <div className="hf-chips">{chips.map(ch => <Link key={ch.label} href={at(ch.path)}>{ch.label}</Link>)}</div>
    </header>

    <section className="hf-frame" aria-label="The control framework">
      <div className="hf-head"><span className="hf-lbl"><i />Control framework · select a centre</span>
        <span className="hf-key">{KEY.map(([l, id]) => <span key={id}><i className={'t-' + id} />{l}</span>)}</span></div>

      <svg viewBox="0 0 1000 330" className="hf-svg" role="group" aria-label="The Governance Centre over the Control Execution Centre, the Documentation Centre and Analytics & Strategy">
        <ellipse cx={500} cy={178} rx={480} ry={150} className="hf-orbit" />
        <ellipse cx={500} cy={238} rx={420} ry={86} className="hf-ring" />
        {/* Governance to each centre */}
        <path d={`M${gx - 150} ${gy + 22} C ${gx - 280} ${gy + 50}, ${ex + 30} ${ey - 120}, ${ex + 22} ${ey - R - 8}`} className={'hf-ln t-exe dash' + (on('gov', 'exe') ? '' : ' dim')} />
        <path d={`M${gx} ${gy + 36} L ${dx} ${dy - R - 8}`} className={'hf-ln t-doc dot' + (on('gov', 'doc') ? '' : ' dim')} />
        <path d={`M${gx + 150} ${gy + 22} C ${gx + 280} ${gy + 40}, ${ax - 10} ${ay - 130}, ${ax - 6} ${ay - R - 8}`} className={'hf-ln t-an' + (on('gov', 'an') ? '' : ' dim')} />
        {/* Between the centres */}
        <path d={`M${ex + R + 4} ${ey - 22} Q ${(ex + dx) / 2} ${ey - 70}, ${dx - R - 4} ${dy - 22}`} className={'hf-ln t-doc' + (on('doc', 'exe') ? '' : ' dim')} />
        <path d={`M${ex + R + 4} ${ey + 22} Q ${(ex + dx) / 2} ${ey + 70}, ${dx - R - 4} ${dy + 22}`} className={'hf-ln t-exe' + (on('exe', 'doc') ? '' : ' dim')} />
        <path d={`M${dx + R + 6} ${dy} L ${ax - R - 6} ${ay}`} className={'hf-ln t-an' + (on('doc', 'an') ? '' : ' dim')} />
        {pill(318, 118, 'Oversees', 'exe', on('gov', 'exe'))}{pill(500, 118, 'Approves', 'doc', on('gov', 'doc'))}{pill(700, 112, 'Insights', 'an', on('gov', 'an'))}
        {pill((ex + dx) / 2, ey - 46, 'Definitions', 'doc', on('doc', 'exe'))}{pill((ex + dx) / 2, ey + 46, 'Changes', 'exe', on('exe', 'doc'))}{pill((dx + ax) / 2, dy - 24, 'Data', 'an', on('doc', 'an'))}

        <g className={'hf-gov' + (hot === 'gov' || sel === 'gov' ? ' on' : '')} role="button" aria-pressed={sel === 'gov'} tabIndex={0} aria-label="Governance Centre: oversees all" onClick={() => go('gov')} onKeyDown={key('gov')}
          onMouseEnter={() => setHot('gov')} onMouseLeave={() => setHot(null)} onFocus={() => setHot('gov')} onBlur={() => setHot(null)}>
          <rect x={gx - 160} y={gy - 36} width={320} height={72} rx={36} />
          <circle cx={gx - 122} cy={gy} r={26} className="hf-gico" />
          <svg x={gx - 134} y={gy - 12} width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICON.gov }} />
          <text x={gx - 84} y={gy - 2} className="hf-gt">Governance Centre</text>
          <text x={gx - 84} y={gy + 18} className="hf-gs">OVERSEES ALL</text>
        </g>
        {(['exe', 'doc', 'an'] as const).map(id => { const [x, y] = AT[id]; const c = by.get(id); if (!c) return null
          return <g key={id} className={'hf-node t-' + id + (hot === id || sel === id ? ' on' : '')} role="button" aria-pressed={sel === id} tabIndex={0} aria-label={c.name} onClick={() => go(id)} onKeyDown={key(id)}
            onMouseEnter={() => setHot(id)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(id)} onBlur={() => setHot(null)}>
            <circle cx={x} cy={y} r={R + 14} className="hf-halo" />
            <path d={`M${x + (R + 8) * Math.cos(-1.9)} ${y + (R + 8) * Math.sin(-1.9)} A ${R + 8} ${R + 8} 0 0 1 ${x + (R + 8) * Math.cos(-0.2)} ${y + (R + 8) * Math.sin(-0.2)}`} className="hf-arc" />
            <path d={`M${x + (R + 8) * Math.cos(1.75)} ${y + (R + 8) * Math.sin(1.75)} A ${R + 8} ${R + 8} 0 0 1 ${x + (R + 8) * Math.cos(2.2)} ${y + (R + 8) * Math.sin(2.2)}`} className="hf-arc" />
            <circle cx={x} cy={y} r={R} className="hf-dot" />
            <svg x={x - 20} y={y - 20} width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="hf-ico" dangerouslySetInnerHTML={{ __html: ICON[id] }} />
          </g> })}
      </svg>

      <div className="hf-cols">{(['exe', 'doc', 'an'] as const).map(id => { const c = by.get(id); if (!c) return <div key={id} />
        return <div key={id} className={'hf-col t-' + id}>
          <h2><Link href={at(c.path)}>{c.name}</Link></h2>
          <p className="hf-tags">{c.tags.join(' · ')}</p>
          {c.figure && <p className="hf-fig">{c.figure}</p>}
          {c.locked ? <span className="hf-cta locked">For the 2nd line</span> : <Link className="hf-cta" href={at(c.path)}>{c.cta}</Link>}
        </div> })}</div>
      {hot && <p className="hf-about" aria-live="polite">{LINKS.filter(l => l.a === hot || l.b === hot).map(l => l.about).join(' ')}</p>}

      {sel && by.get(sel) ? (() => { const c = by.get(sel)!; const a = ABOUT[sel]
        return <div className={'hf-fits hf-sel t-' + sel} aria-live="polite">
          <div className="hf-sel-main">
            <div className="hf-sel-head"><h3><i className={'t-' + sel} />{c.name}</h3>
              <span className="hf-sel-btns">{by.get(sel)?.locked ? <span className="hf-open locked">For the 2nd line and administrators</span> : <button type="button" className="hf-open" onClick={() => open(sel)}>Open the centre →</button>}<button type="button" className="hf-close" onClick={() => setSel(null)}>Close</button></span></div>
            <p>{a.desc}</p>
          </div>
          <div><div className="hf-lbl">Highlights</div><div className="hf-hl">{HIGHLIGHTS[sel].map(([l, svg]) => <span key={l}><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} /></i>{l}</span>)}</div>
            <div className="hf-lbl hf-lbl2">Inside</div><div className="hf-inside">{a.inside.map(x => <span key={x}>{x}</span>)}</div></div>
          <div><div className="hf-lbl">Connects to</div><ul className="hf-flows">{a.flows.map(([arrow, to, name, what]) => <li key={arrow + name + what}><b className={'a-' + to}>{arrow}</b><span><strong>{name}</strong> {what}</span></li>)}</ul></div>
        </div> })()
        : <div className="hf-fits"><div className="hf-lbl">How it fits together · select a centre to see what is in it</div>
        <div className="hf-cards">{FITS.map(([t, id, body]) => <button type="button" key={t} className="hf-card" onClick={() => setSel(id as Id)}><b><i className={'t-' + id} />{t}</b><span>{body}</span></button>)}</div></div>}
    </section>
  </div>
}
