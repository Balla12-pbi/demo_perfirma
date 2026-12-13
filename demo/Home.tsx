// The demo's home page, from the "Home Page" design: ask a question, then the control framework, four centres
// joined by what passes between them. Choosing a centre explains it; Control Execution can confirm a control.
import { useEffect, useState, type FormEvent } from 'react'
import { EX_CTLS, EX_RUNS } from './exampleRuns'

type Key = 'gov' | 'exe' | 'doc' | 'ana'
type Flow = { arrow: string, color: string, with: string, what: string }
const C: Record<Key, { name: string, color: string, btn: string, href: string | null, tag: string, desc: string, flows: Flow[] }> = {
  gov: { name: 'Governance Centre', color: '#2F4A43', btn: '#2F4A43', href: '#governance', tag: 'Orbits and oversees all centres',
    desc: 'Sets the framework, owns accountability and signs off. Its orbit takes in the Control Execution Centre, Documentation and Analytics: it oversees execution, approves the documentation and acts on the insights.',
    flows: [{ arrow: '↓', color: '#2F4A43', with: 'Control Execution Centre', what: 'oversight of late and missed controls' }, { arrow: '↓', color: '#2F4A43', with: 'Documentation', what: 'approval of the documentation' },
      { arrow: '↑', color: '#9C7A2A', with: 'Analytics & Strategy', what: 'KPIs, trends and risk signals for decisions' }] },
  exe: { name: 'Control Execution Centre', color: '#2F4A43', btn: '#2F4A43', href: '#execution', tag: 'Do the controls',
    desc: 'Confirms every control was performed by its owner, on time, with a link to the evidence. As part of confirming, the owner can flag anything that has changed so the Documentation Centre can update it.',
    flows: [{ arrow: '←', color: '#4D6A61', with: 'Documentation', what: 'control definitions, owners and frequencies' }, { arrow: '→', color: '#2F4A43', with: 'Documentation', what: 'reports of changes to controls, owners, systems or processes' },
      { arrow: '↑', color: '#2F4A43', with: 'Governance', what: 'oversight of late or missed controls' }] },
  doc: { name: 'Documentation Centre', color: '#4D6A61', btn: '#4D6A61', href: '#documentation', tag: 'Source of truth',
    desc: 'The source of truth everything else relies on: how processes run, which controls cover them, and the technology and data behind them. Its areas are linked together so a change in one shows where else it matters.',
    flows: [{ arrow: '→', color: '#4D6A61', with: 'Control Execution Centre', what: 'control definitions, owners and frequencies' }, { arrow: '←', color: '#2F4A43', with: 'Control Execution Centre', what: 'reports of changes to keep the documentation current' },
      { arrow: '→', color: '#9C7A2A', with: 'Analytics & Strategy', what: 'data from every documented area' }, { arrow: '↑', color: '#2F4A43', with: 'Governance', what: 'approval of the documentation' }] },
  ana: { name: 'Analytics & Strategy', color: '#9C7A2A', btn: '#7E5F17', href: '#/analytics', tag: 'Read the data',
    desc: 'Reads data from every centre to show where effort goes, where risk builds up and what to streamline next, and passes those insights to Governance.',
    flows: [{ arrow: '←', color: '#4D6A61', with: 'Documentation & Execution', what: 'data from every centre' }, { arrow: '↑', color: '#9C7A2A', with: 'Governance', what: 'insights and recommendations' }] }
}
const HIGHLIGHTS: Record<Key, { g: string, gk: string, items: [string, string][] }> = {
  gov: { g: '#2F4A43', gk: '#2F4A43', items: [['Oversight', '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'], ['Sign-offs', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 20h6"/>'], ['Escalations', '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.5"/>']] },
  exe: { g: '#2F4A43', gk: '#2F4A43', items: [['Owner confirmed', '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8"/>'], ['On time', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'], ['Evidence linked', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>']] },
  doc: { g: '#4D6A61', gk: '#4D6A61', items: [['Process', '<rect x="3" y="3" width="8" height="5" rx="1"/><rect x="13" y="16" width="8" height="5" rx="1"/><path d="M7 8v4.5h10V16"/>'], ['Controls', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'], ['Technology', '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/>']] },
  ana: { g: '#9C7A2A', gk: '#7E5F17', items: [['Trends', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'], ['Effort', '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>'], ['Recommendations', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>']] }
}
// The links between the centres, the centre each belongs to, and which are lit when a centre is chosen.
const LINKS: { id: string, c: Key, d: string, tag: string, at: [string, string] }[] = [
  { id: 'govE', c: 'gov', d: 'M445 72 Q250 100 215 210', tag: 'OVERSEES', at: ['29%', '25%'] }, { id: 'govD', c: 'gov', d: 'M500 88 L500 210', tag: 'APPROVES', at: ['50%', '33%'] },
  { id: 'ins', c: 'ana', d: 'M785 210 Q750 100 555 72', tag: 'INSIGHTS', at: ['71%', '25%'] }, { id: 'def', c: 'doc', d: 'M440 268 Q355 232 270 268', tag: 'DEFINITIONS', at: ['35.5%', '50.5%'] },
  { id: 'chg', c: 'exe', d: 'M270 304 Q355 340 440 304', tag: 'CHANGES', at: ['35.5%', '72%'] }, { id: 'dat', c: 'ana', d: 'M560 286 L730 286', tag: 'DATA', at: ['64.5%', '56%'] }]
const LIT: Record<string, string[]> = { gov: ['govE', 'govD', 'ins'], exe: ['govE', 'def', 'chg'], doc: ['govD', 'def', 'chg', 'dat'], ana: ['ins', 'dat'] }
const ORBIT = 'M30 260 A470 200 0 1 1 970 260 A470 200 0 1 1 30 260'
const NODES: { k: Exclude<Key, 'gov'>, left: string, g: string, gt: string, gk: string, sub: string, act: string, icon: string }[] = [
  { k: 'exe', left: '21%', g: '#2F4A43', gt: '#DFE6D8', gk: '#2F4A43', sub: 'CONFIRM · ON TIME · EVIDENCE', act: 'See control confirmations', icon: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16"/><path d="M9 15l2 2 4-4"/>' },
  { k: 'doc', left: '50%', g: '#4D6A61', gt: '#E6DECE', gk: '#4D6A61', sub: 'SOURCE OF TRUTH · CONNECTED AREAS', act: 'See connected areas', icon: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>' },
  { k: 'ana', left: '79%', g: '#9C7A2A', gt: '#F6EDD6', gk: '#7E5F17', sub: 'TRENDS · EFFORT · INSIGHTS', act: 'See insights', icon: '<path d="M3 20h18"/><path d="M6 20v-6M11 20V9M16 20v-8M21 20V5"/>' }]
// The example company's periods still to confirm, AR-REC-01 first.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const CONTROLS: [string, string, string][] = EX_RUNS.filter(r => r.status === 'open')
  .sort((a, b) => Number(b.control_id === 'ex-AR-REC-01') - Number(a.control_id === 'ex-AR-REC-01'))
  .map(r => { const c = EX_CTLS.find(x => x.id === r.control_id); return [`${c.control_ref} · ${c.name}`, r.due_on, `${+r.due_on.slice(8)} ${MON[+r.due_on.slice(5, 7) - 1]}`] })
const Ic = ({ d, s = 24 }: { d: string, s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
const miss = (detail: string) => dispatchEvent(new CustomEvent('demo-miss', { detail }))
const go = (href: string | null, name: string) => { if (href) location.hash = href.slice(1); else miss(`The ${name} isn’t part of the demo.`) }

// The way in: the first time Home shows after the demo opens, the framework assembles: the welcome, then
// Governance, its lines out to the centres, the centres, the links between them, then the rest. About two
// seconds; a click or a key ends it, and with reduced motion it doesn't play.
let played = false
const DRAW: Record<string, [number, number]> = { govE: [0.6, 100], govD: [0.62, 100], ins: [0.64, -100], def: [1.1, 100], chg: [1.14, 100], dat: [1.18, 100] }
type Sent = { ctl: string, date: string, status: string, ok: boolean, ev: boolean, chg: boolean, area: string, kind: string }
export function Home ({ children }: { children?: React.ReactNode }) {
  const [sel, setSel] = useState<Key | null>(null)
  const [rep, setRep] = useState(false)
  const [sent, setSent] = useState<Sent | null>(null)
  const [chgOn, setChgOn] = useState(false)
  const [intro, setIntro] = useState(() => !played)
  useEffect(() => {
    played = true; if (!intro) return
    const end = () => setIntro(false); const t = setTimeout(end, 2100)
    addEventListener('pointerdown', end, { once: true }); addEventListener('keydown', end, { once: true })
    return () => { clearTimeout(t); removeEventListener('pointerdown', end); removeEventListener('keydown', end) }
  }, [])
  const focus = rep ? 'rep' : sel
  const lit = new Set(focus === 'rep' ? (chgOn || sent?.chg ? ['govE', 'chg'] : ['govE']) : focus ? LIT[focus] : [])
  const state = (id: string) => focus ? (lit.has(id) ? ' on' : ' dim') : ''
  const pick = (k: Key) => { setRep(false); setSent(null); setSel(sel === k && !rep ? null : k) }
  const clear = () => { setRep(false); setSent(null); setChgOn(false); setSel(null) }
  const confirm = () => { setRep(true); setSent(null); setChgOn(false); setSel('exe') }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget); const v = (n: string) => String(f.get(n) ?? '')
    const [ctl, due] = v('cctl').split('|'); const date = v('cdate')
    setChgOn(false)
    setSent({ ctl, date: date || 'date not entered', status: !date ? 'Date not entered' : date <= due ? 'On time' : 'Late', ok: !!date && date <= due, ev: !!v('cev'), chg: f.get('cchg') === 'on', area: v('carea') || 'Controls', kind: v('ckind') || 'Change' })
  }
  const cen = sel ? C[sel] : null
  return <div className={'hp' + (intro ? ' intro' : '')}>
    <section className="hp-hero">
      <h1>Welcome to <span>Perfirma</span></h1>
      <form className="ask" onSubmit={e => { e.preventDefault(); miss('GuideMate answers questions in the full platform.') }} aria-label="Ask Perfirma">
        <span style={{ color: '#2F4A43', display: 'flex' }}><Ic s={22} d='<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>' /></span>
        <label htmlFor="askq" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>What are you looking for?</label>
        <input id="askq" className="askin" type="text" placeholder="What are you looking for? Ask about a control, owner, evidence…" />
        <button type="submit" className="askbtn" aria-label="Send"><Ic s={20} d='<path d="M5 12h14M13 6l6 6-6 6"/>' /></button>
      </form>
      <div className="chips">
        <a className="chip" href="#/due">Which controls are overdue?</a>
        <a className="chip" href="#/due">Which controls are due this week?</a>
        <a className="chip" href="#erp">Where is IPE effort highest?</a>
      </div>
    </section>

    <section className="hp-console" aria-label="Control framework">
      <div className="chead">
        <span className="ctag mono"><i aria-hidden="true" />CONTROL FRAMEWORK · SELECT A CENTRE</span>
        <span className="legend">{([['#2F4A43', 'Oversight'], ['#2F4A43', 'Execution'], ['#4D6A61', 'Documentation'], ['#9C7A2A', 'Insights']] as const).map(([c, l]) => <span key={l}><span className="dot" style={{ background: c }} />{l}</span>)}</span>
      </div>
      <div className="fx-wrap"><div className="fxbox">
      <div className="fx">
        <svg className="fx-svg" viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <ellipse className="orbit2" cx="500" cy="270" rx="400" ry="150" />
          <path className={'orbit' + (sel === 'gov' && !rep ? ' on' : '')} d={ORBIT} />
          <path className="comet" pathLength={100} d={ORBIT} /><path className="comet b" pathLength={100} d={ORBIT} />
          {LINKS.map(l => <path key={'l' + l.id} className={`ln s-${l.c}${l.id.startsWith('gov') ? ' dash' : ''}${state(l.id)}`} d={l.d} />)}
          {intro && LINKS.map(l => <path key={'d' + l.id} className={'drw s-' + l.c} pathLength={100} d={l.d} style={{ ['--dl' as any]: DRAW[l.id][0] + 's', ['--from' as any]: DRAW[l.id][1] }} />)}
          {LINKS.map(l => <path key={'p' + l.id} className={`pl s-${l.c}${state(l.id)}`} pathLength={100} d={l.d} />)}
        </svg>
        {LINKS.map(l => <span key={'t' + l.id} className={`tag mono t-${l.c}${focus && !lit.has(l.id) ? ' dim' : ''}`} style={{ left: l.at[0], top: l.at[1] }}>{l.tag}</span>)}
        <button type="button" className={'gov' + (sel === 'gov' && !rep ? ' on' : '')} onClick={() => pick('gov')}>
          <span className="gorb"><Ic d='<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>' /></span>
          <span><span className="gname">Governance Centre</span><span className="gsub mono">ORBIT · OVERSEES ALL</span></span>
        </button>
        {NODES.map((n, i) => { const on = n.k === 'exe' ? (sel === 'exe' || rep) : sel === n.k && !rep
          return <button key={n.k} type="button" className={'node' + (on ? ' on' : '')} onClick={() => pick(n.k)} style={{ left: n.left, top: '62.2%', ['--i' as any]: i, ['--g' as any]: n.g, ['--gt' as any]: n.gt, ['--gk' as any]: n.gk }}>
            <span className="orb"><span className="core"><Ic s={30} d={n.icon} /></span></span>
            <span className="nname">{C[n.k].name}</span><span className="nsub mono">{n.sub}</span></button> })}
        {NODES.map((n, i) => <button key={'a' + n.k} type="button" className="act" onClick={() => pick(n.k)} style={{ left: n.left, top: '93%', ['--i' as any]: i, ['--g' as any]: n.g, ['--gt' as any]: n.gt, ['--gk' as any]: n.gk }}>{n.act}</button>)}
      </div></div>

      <div className="panel" aria-live="polite">
        {!sel && !rep && <>
          <span className="lbl mono">How it fits together</span>
          <div className="steps">
            {([['doc', '#4D6A61', 'Document', 'Documentation holds how processes, controls and technology work.'], ['exe', '#2F4A43', 'Execute', 'Owners confirm each control was done on time, link the evidence and flag any change.'],
              ['ana', '#9C7A2A', 'Analyse', 'Analytics reads data from every centre and turns it into insights.'], ['gov', '#2F4A43', 'Oversee', 'Governance orbits all centres: it oversees, approves and acts on the insights.']] as const).map(([k, c, t, d]) =>
              <div key={t} className="step"><strong><span className="dot" style={{ background: c }} />{t}</strong><span className="t">{d}</span><button type="button" className="stepgo" onClick={() => pick(k)}>See {C[k].name} →</button></div>)}
          </div></>}

        {cen && !rep && <div className="two">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 44, height: 5, borderRadius: 4, background: cen.color }} /><span className="lbl mono">{cen.tag}</span></div>
            <h2 className="h2">{cen.name}</h2>
            <p className="ptxt">{cen.desc}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="cta" style={{ background: cen.btn }} onClick={() => go(cen.href, cen.name)}>Open {cen.name} →</button>
              {sel === 'exe' && <button type="button" className="ghost" onClick={confirm}>Confirm a control</button>}
              <button type="button" className="ghost" onClick={clear}>Close</button>
            </div>
          </div>
          <div>
            <h3 className="lbl mono">Highlights</h3>
            <div className="hl" style={{ ['--g' as any]: HIGHLIGHTS[sel!].g, ['--gk' as any]: HIGHLIGHTS[sel!].gk }}>{HIGHLIGHTS[sel!].items.map(([t, d]) => <span key={t} className="hli"><span className="hlc"><Ic d={d} /></span>{t}</span>)}</div>
            <h3 className="lbl mono">Connects to</h3>
            {cen.flows.map((x, i) => <div key={i} className="flowrow"><span className="arr" style={{ color: x.color }}>{x.arrow}</span><span><strong style={{ fontWeight: 600 }}>{x.with}</strong> <span className="w">{x.what}</span></span></div>)}
          </div>
        </div>}

        {rep && !sent && <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 44, height: 5, borderRadius: 4, background: '#2F4A43' }} /><span className="lbl mono">Control Execution Centre</span></div>
            <h2 className="h2">Confirm a control</h2>
            <p className="ptxt">Confirm the control was performed, when, and where the evidence is. If anything has changed in how it is performed, report it in the same step.</p>
          </div>
          <form className="rform" onSubmit={submit}>
            <label className="field" style={{ gridColumn: 'span 2' }}><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Control <span className="ex">EXAMPLE</span></span>
              <select className="inp" name="cctl">{CONTROLS.map(([n, d, s]) => <option key={n} value={n + '|' + d}>{n} · due {s}</option>)}</select></label>
            <label className="field">Date performed<input className="inp" name="cdate" type="date" /></label>
            <label className="field full">Link to evidence<input className="inp" name="cev" type="url" placeholder="Paste the link to the evidence (file, folder or system record)" /></label>
            <label className="chk field full"><input type="checkbox" name="cchg" onChange={e => setChgOn(e.target.checked)} />Something has changed in how this control is performed</label>
            {chgOn && <div className="chgbox">
              <span className="lbl mono full" style={{ color: '#4D6A61' }}>Change for the Documentation Centre</span>
              <label className="field">Documentation area<select className="inp" name="carea">{['Controls', 'Flowcharts', 'IT Systems', 'IT Dependencies', 'AI in Controls', 'Service Organisation', 'Data Architecture'].map(x => <option key={x}>{x}</option>)}</select></label>
              <label className="field">What changed<select className="inp" name="ckind">{['Control steps or description', 'Control owner or reviewer', 'Frequency or timing', 'System, report or interface', 'Process step', 'Something else'].map(x => <option key={x}>{x}</option>)}</select></label>
              <label className="field full">Describe the change<textarea className="inp" name="cdesc" placeholder="What is different now, and since when?" /></label>
              <span className="full" style={{ fontSize: 13, color: '#3A3832' }}>Sent to the owner of that area in the Documentation Centre for review.</span>
            </div>}
            <div className="field full" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <button type="submit" className="cta" style={{ background: '#2F4A43' }}>Confirm control</button>
              <button type="button" className="ghost" onClick={clear}>Cancel</button>
            </div>
          </form></>}

        {rep && sent && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
          <span className="okorb"><Ic d='<path d="M5 12.5l4.5 4.5L19 7.5"/>' /></span>
          <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h2 className="h2" style={{ fontSize: 24 }}>Control confirmed</h2><span className={'st ' + (sent.ok ? 'ok' : 'late')}>{sent.status}</span></div>
            <p className="ptxt"><strong style={{ fontWeight: 600 }}>{sent.ctl}</strong> · performed {sent.date} · {sent.ev ? 'evidence linked' : 'no evidence link yet'}</p>
            {sent.chg && <p className="ptxt" style={{ color: '#4D6A61' }}>Change reported too: <strong style={{ fontWeight: 600 }}>{sent.kind}</strong> · {sent.area}. The {sent.area} owner in the Documentation Centre will review it.</p>}
            <p className="ptxt" style={{ fontSize: 13, color: '#57544B' }}>In the demo, nothing is saved.</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="cta" style={{ background: '#2F4A43' }} onClick={confirm}>Confirm another</button>
            {sent.chg && <a href="#documentation" className="ghost" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Open Documentation Centre →</a>}
          </div>
        </div>}
      </div></div>
    </section>
    {children}
  </div>
}
