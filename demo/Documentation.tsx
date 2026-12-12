// The Documentation Centre's home, from the design: its seven areas around the source of truth, each line what
// two areas share. Choosing an area explains it, lists what it links to and opens it, where the demo has it.
import { useState } from 'react'

type A = 'fl' | 'so' | 'ct' | 'ai' | 'sy' | 'dp' | 'da'
const AREA: Record<A, { name: string, group: string, color: string, tint: string, desc: string, items: string[], href: string | null, at: [string, string], icon: string }> = {
  fl: { name: 'Flowcharts', group: 'Process', color: '#2E7A6E', tint: '#E2EFEC', href: '#flowchart', at: ['50%', '13.6%'], desc: 'Flowcharts for each in-scope process, showing where risks arise and where controls, systems and service organisations come in.', items: ['Process flowcharts', 'Risk points', 'Control points', 'System touchpoints', 'Version history', 'Sign-off by owner'], icon: '<rect x="3" y="3" width="8" height="5" rx="1"/><rect x="13" y="16" width="8" height="5" rx="1"/><path d="M7 8v4.5h10V16"/>' },
  so: { name: 'Service Organisations', group: 'Process', color: '#8C6A1E', tint: '#F4ECD9', href: null, at: ['89%', '58.1%'], desc: 'The service organisations behind outsourced processes, the complementary user entity controls (CUECs) and any subservice organisations they rely on.', items: ['Service organisation inventory', 'CUECs', 'Subservice organisations'], icon: '<path d="M4 21V5l8-2v18"/><path d="M12 9l8 2v10"/><path d="M2 21h20"/>' },
  ct: { name: 'Controls', group: 'Controls', color: '#2D5F8A', tint: '#E1EAF3', href: '#control', at: ['81.3%', '27.3%'], desc: 'The documented control set: what each control does, who performs it, how often, and the evidence it produces.', items: ['Risk & Control Matrix', 'Owners, preparers & reviewers', 'Control workflows', 'Version control'], icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>' },
  ai: { name: 'AI in Controls', group: 'Controls', color: '#6F5A9E', tint: '#ECE8F4', href: '#ai', at: ['18.7%', '27.3%'], desc: 'Every AI agent or model used in control execution, and who owns it.', items: ['AI inventory', 'Owners'], icon: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>' },
  sy: { name: 'IT Systems', group: 'Technology', color: '#3F6C9E', tint: '#E4ECF6', href: '#landscape', at: ['32.6%', '82.8%'], desc: 'The applications behind financial reporting, the interfaces between them and how they fit together.', items: ['IT systems inventory', 'Interfaces', 'IT systems flowchart'], icon: '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/>' },
  dp: { name: 'IT Dependencies', group: 'Technology', color: '#4E6683', tint: '#E4E9EF', href: '#erp', at: ['67.4%', '82.8%'], desc: 'What controls rely on in IT: reports (IPE), automated controls and BOTs.', items: ['Reports (IPE)', 'Automated controls', 'BOTs'], icon: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>' },
  da: { name: 'Data Architecture', group: 'Technology', color: '#A0563B', tint: '#F5E6DF', href: null, at: ['11%', '58.1%'], desc: 'What financial data exists, where it comes from and what each data element means.', items: ['Data inventory', 'Data sources', 'Data dictionary'], icon: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>' }
}
const ORDER: A[] = ['fl', 'so', 'ct', 'ai', 'sy', 'dp', 'da']
const PT: Record<A, [number, number]> = { fl: [500, 60], ct: [812.7, 120.2], so: [890, 255.6], dp: [673.6, 364.2], sy: [326.4, 364.2], da: [110, 255.6], ai: [187.3, 120.2] }
// Each link: the two areas, what they share, the curve between them, and where its label sits.
const LINKS: [A, A, string, string, number, number][] = [
  ['fl', 'ct', 'controls placed on each process step', 'M500.0 60.0 Q742.8 18.3 812.7 120.2', 70.0, 12.3],
  ['fl', 'sy', 'systems behind each process step', 'M500.0 60.0 Q196.8 192.3 326.4 364.2', 30.5, 46.0],
  ['ct', 'dp', 'reports and automated controls each control relies on', 'M812.7 120.2 Q865.2 253.3 673.6 364.2', 80.4, 56.3],
  ['ct', 'ai', 'AI steps in control execution', 'M812.7 120.2 Q500.0 70.2 187.3 120.2', 50.0, 21.6],
  ['so', 'ct', 'CUECs mapped to controls', 'M890.0 255.6 Q1045.6 170.2 812.7 120.2', 90.0, 40.7],
  ['sy', 'dp', 'reports each system produces', 'M326.4 364.2 Q500.0 443.8 673.6 364.2', 50.0, 91.8],
  ['da', 'sy', 'where each data set is stored', 'M110.0 255.6 Q62.5 359.6 326.4 364.2', 14.0, 76.1],
  ['dp', 'da', 'data behind each report', 'M673.6 364.2 Q337.5 355.0 110.0 255.6', 36.5, 72.0],
  ['ai', 'da', 'data the AI agents read', 'M187.3 120.2 Q-45.6 170.2 110.0 255.6', 10.0, 40.7],
  ['sy', 'so', 'systems hosted by service organisations', 'M326.4 364.2 Q662.5 355.0 890.0 255.6', 63.5, 72.0],
  ['fl', 'so', 'process steps performed by service organisations', 'M500.0 60.0 Q760.0 230.0 890.0 255.6', 72, 34],
  ['sy', 'ai', 'systems the AI agents run on', 'M326.4 364.2 Q134.8 253.3 187.3 120.2', 19.6, 56.3],
  ['fl', 'dp', 'reports and automated controls used in each process', 'M500.0 60.0 Q600.0 170.0 673.6 364.2', 60, 50],
  ['fl', 'ai', 'AI used within each process', 'M500.0 60.0 Q257.2 18.3 187.3 120.2', 30, 12.3],
  ['ct', 'sy', 'systems each control relies on', 'M812.7 120.2 Q620.0 330.0 326.4 364.2', 58, 64],
  ['ct', 'da', 'data each control uses', 'M812.7 120.2 Q460.0 90.0 110.0 255.6', 42, 34]]
const Ic = ({ d, s = 22 }: { d: string, s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
const DOC = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'
const open = (href: string | null, name: string) => { if (href) location.hash = href.slice(1); else dispatchEvent(new CustomEvent('demo-miss', { detail: `${name} isn’t part of the demo.` })) }

export function DocumentationHome () {
  const [sel, setSel] = useState<A | null>(null)
  const [hov, setHov] = useState<number | null>(null)
  const focus = hov !== null || !!sel
  const isOn = (i: number) => hov !== null ? hov === i : !!sel && (LINKS[i][0] === sel || LINKS[i][1] === sel)
  const linked = new Set<A>(); LINKS.forEach((l, i) => { if (isOn(i)) { linked.add(l[0]); linked.add(l[1]) } })
  const cls = (i: number) => isOn(i) ? ' on' : focus ? ' dim' : ''
  const pick = (a: A) => { setHov(null); setSel(sel === a ? null : a) }
  const pills = hov === null ? [] : LINKS.map((l, i) => ({ l, i })).filter(x => isOn(x.i)).map(({ l }) => ({
    x: Math.min(91, Math.max(9, l[4])) + '%', y: l[5] + '%', text: l[2],
    head: hov !== null ? `${AREA[l[0]].name} ↔ ${AREA[l[1]].name}:` : `${(l[0] === sel ? AREA[l[1]] : AREA[l[0]]).name}:` }))
  const ar = sel ? AREA[sel] : null
  const conns = sel ? LINKS.filter(l => l[0] === sel || l[1] === sel).map(l => { const o = l[0] === sel ? l[1] : l[0]; return { o, how: l[2] } }) : []
  return <div className="dc">
    <section className="dc-head">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <a href="#start" className="back"><Ic s={18} d='<path d="M19 12H5M11 6l-6 6 6 6"/>' />Back to home</a>
        <button type="button" className="back" style={{ padding: '0 16px' }} onClick={() => open(null, 'How the areas connect')}>How the areas connect <span aria-hidden="true">→</span></button>
      </div>
      <div className="dc-title"><span><Ic s={28} d='<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>' /></span>
        <div><small>SOURCE OF TRUTH</small><h1>Documentation Centre</h1></div></div>
      <p className="dc-lead">Connected areas describe how processes run, which controls cover them and the technology and data behind them.</p>
    </section>

    <section className="dc-body" aria-label="Documentation network">
      <div className="stage">
        <div className="mn-legend"><span>Process</span><span>Controls</span><span>Technology</span><span className="mn-hint">Hover a line · click an area</span></div>
        <div className="mn" onMouseLeave={() => setHov(null)}>
          <svg className="mn-svg" viewBox="0 0 1000 440" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {ORDER.map(a => <line key={a} className={'mspk' + (focus ? (sel === a ? ' on' : ' dim') : '')} x1="500" y1="220" x2={PT[a][0]} y2={PT[a][1]} />)}
            {LINKS.map((l, i) => <path key={'l' + i} className={'mlk' + cls(i)} d={l[3]} />)}
            {LINKS.map((l, i) => <path key={'p' + i} className={'mpl' + cls(i)} pathLength={100} d={l[3]} style={{ animationDelay: `-${(i < 12 ? i * 0.3 : (i - 10) * 3).toFixed(1)}s` }} />)}
            {LINKS.map((l, i) => <path key={'h' + i} className="mn-hit" d={l[3]} onMouseEnter={() => setHov(i)} />)}
          </svg>
          <button type="button" className="mcore" onClick={() => { setSel(null); setHov(null) }}><Ic s={20} d={DOC} /><span>Source of truth</span></button>
          {ORDER.map(a => { const x = AREA[a]
            return <button key={a} type="button" className={'mnode' + (sel === a ? ' on' : focus ? (linked.has(a) ? ' lk' : ' dim') : '')} onClick={() => pick(a)}
              style={{ left: x.at[0], top: x.at[1], ['--ac' as any]: x.color, ['--tint' as any]: x.tint }}>
              <span className="mn-orb"><Ic d={x.icon} /></span><span className="mn-name">{x.name}</span><span className="mn-grp">{x.group}</span></button> })}
          {pills.map((p, i) => <span key={i} className="mn-pill" style={{ left: p.x, top: p.y }}><b>{p.head}</b> {p.text}</span>)}
        </div>
      </div>

      <aside className="panel" aria-live="polite">
        {!ar && <>
          <span className="lbl">Areas</span>
          {ORDER.map(a => <button key={a} type="button" className="mbtn" onClick={() => pick(a)}>
            <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span className="dot" style={{ background: AREA[a].color, width: 14, height: 14 }} />
              <span><strong style={{ fontWeight: 600 }}>{AREA[a].name}</strong><span style={{ display: 'block', fontSize: 12, color: '#66726F', marginTop: 2 }}>{AREA[a].group}</span></span></span>
            <span aria-hidden="true" style={{ color: '#8A9592' }}>→</span></button>)}
        </>}
        {ar && <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 44, height: 7, borderRadius: 4, background: ar.color }} /><span className="lbl" style={{ color: '#4F5B58' }}>{ar.group}</span></span>
            <button type="button" className="ghost" onClick={() => setSel(null)}>All areas</button></div>
          <h2 style={{ margin: 0, fontSize: 28, fontWeight: 600, lineHeight: 1.15, letterSpacing: '-.01em' }}>{ar.name}</h2>
          <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.6, color: '#2A3634' }}>{ar.desc}</p>
          <h3 className="lbl">What is documented here</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{ar.items.map(m => <span key={m} className="item">{m}</span>)}</div>
          <h3 className="lbl">Linked areas</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{conns.map(c => <button key={c.o + c.how} type="button" className="mbtn" onClick={() => pick(c.o)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="dot" style={{ background: AREA[c.o].color }} />
              <span><strong style={{ fontWeight: 600 }}>{AREA[c.o].name}</strong><span style={{ display: 'block', fontSize: 13, color: '#4F5B58', marginTop: 2 }}>{c.how}</span></span></span>
            <span aria-hidden="true" style={{ color: '#8A9592' }}>→</span></button>)}</div>
          <button type="button" className="cta" style={{ background: ar.color }} onClick={() => open(ar.href, ar.name)}>Open {ar.name} →</button>
        </>}
      </aside>
    </section>
  </div>
}
