// The welcome: entering the demo at Home asks who is here today. Two seats, the 2nd line (the controls team) and
// the 1st line (control owners), each with the people in it. Hovering a seat wakes its centres in the background;
// choosing a person grows their seat to fill the screen and opens their home. Skip, or Esc, keeps whoever was
// chosen last. With reduced motion it opens straight away.
import { useEffect, useRef, useState } from 'react'
import { Mark } from '@/components/Mark'
import type { View } from './routes'

export type Seat = { id: string, name: string, team: string, line: View }
type Props = { people: Seat[], onPick: (id: string) => void, onDone: () => void }

const SEATS: { line: View, title: string, sub: string, what: string, wakes: string[] }[] = [
  { line: 'second', title: '2nd line', sub: 'Controls team', what: 'The control framework across the company: four centres, every control, every sign-off.', wakes: ['gov', 'ana'] },
  { line: 'first', title: '1st line', sub: 'Control owners', what: 'Your own controls, what is due this week, and the sign-offs waiting for you.', wakes: ['exe', 'doc'] }
]
const ORBS: [string, string][] = [['gov', 'Governance'], ['doc', 'Documentation'], ['exe', 'Control Execution'], ['ana', 'Analytics & Strategy']]
const initials = (n: string) => n.split(' ').map(w => w[0]).join('').slice(0, 2)
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function Welcome ({ people, onPick, onDone }: Props) {
  const [hot, setHot] = useState<View | null>(null)
  const [grow, setGrow] = useState<{ name: string, r: DOMRect, full: boolean } | null>(null)
  const [out, setOut] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const close = () => { setOut(true); setTimeout(onDone, still() ? 0 : 320) }
  useEffect(() => {
    first.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  const pick = (p: Seat, el: HTMLElement) => {
    if (grow) return
    if (still()) { onPick(p.id); onDone(); return }
    setGrow({ name: p.name.split(' ')[0], r: el.closest('.wl-seat')!.getBoundingClientRect(), full: false })
    requestAnimationFrame(() => requestAnimationFrame(() => setGrow(g => g && { ...g, full: true })))
    setTimeout(() => { onPick(p.id); close() }, 900)
  }
  const box = grow && (grow.full ? { left: 0, top: 0, width: innerWidth, height: innerHeight, borderRadius: 0 } : { left: grow.r.left, top: grow.r.top, width: grow.r.width, height: grow.r.height })
  return <div className={'wl' + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-labelledby="wl-h">
    <div className="wl-orbs" aria-hidden="true">{ORBS.map(([k, n]) =>
      <div key={k} className={'wl-orb o-' + k + (hot && SEATS.find(s => s.line === hot)!.wakes.includes(k) ? ' on' : '')}><i /><span>{n}</span></div>)}</div>
    <button type="button" className="wl-skip" onClick={close}>Skip <kbd>Esc</kbd></button>
    <div className="wl-in">
      <div className="wl-mark"><Mark /> perfirma</div>
      <h1 id="wl-h">Welcome to Perfirma</h1>
      <p className="wl-lead">Who’s here today?</p>
      <div className="wl-seats">{SEATS.map((s, si) => {
        const list = people.filter(p => p.line === s.line)
        return <section key={s.line} className={'wl-seat' + (hot === s.line ? ' hot' : '')} style={{ ['--d' as any]: (0.25 + si * 0.12) + 's' }}
          onMouseEnter={() => setHot(s.line)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(s.line)}>
          <header><b>{s.title}</b><span>{s.sub}</span></header>
          <p>{s.what}</p>
          <ul>{list.map((p, i) => <li key={p.id || 'me'} style={{ ['--i' as any]: i }}>
            <button type="button" ref={si === 0 && i === 0 ? first : undefined} onClick={e => pick(p, e.currentTarget)}>
              <span className="wl-face">{initials(p.name)}</span><span className="wl-who"><b>{p.name}</b><small>{p.team}</small></span><span className="wl-go" aria-hidden="true">→</span>
            </button></li>)}</ul>
        </section>
      })}</div>
      <p className="wl-foot">Made-up company, made-up people. Anything you do lasts until the page reloads.</p>
    </div>
    {grow && <div className="wl-grow" style={box!}><span>Welcome, {grow.name}</span></div>}
  </div>
}
