// The welcome: untangle the threads. Entering the demo at Home shows a knot of coloured threads, scattered
// governance: controls, reports, systems, owners. Sweeping the pointer (or a finger) across them straightens them
// into tidy lanes; once most are straight the rest follow, and the threads gather into the four centres with
// "Welcome to Perfirma". Enter goes in. Space or Enter untangles everything at once, Esc or Skip goes straight in,
// and with reduced motion it shows the finished picture.
import { useEffect, useRef, useState } from 'react'
import { Mark } from '@/components/Mark'

type Props = { onDone: () => void }
const CENTRES = [
  { k: 'gov', name: 'Governance', c: '#2F4A43', x: 0.5, y: 0.43 },
  { k: 'exe', name: 'Control Execution', c: '#6F8F6A', x: 0.24, y: 0.72 },
  { k: 'doc', name: 'Documentation', c: '#4D6A61', x: 0.5, y: 0.76 },
  { k: 'ana', name: 'Analytics & Strategy', c: '#9C7A2A', x: 0.76, y: 0.72 }
]
const PER = 11, PTS = 28, DONE_AT = 0.75
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
type Thread = { ci: number, lane: number, t: number, go: boolean, ph: number[], fr: number[], am: number[] }

export function Welcome ({ onDone }: Props) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [pct, setPct] = useState(0)
  const [phase, setPhase] = useState<'knot' | 'gather' | 'ready'>(() => still() ? 'ready' : 'knot')
  const [out, setOut] = useState(false)
  const st = useRef({ phase: phase as string, u: phase === 'ready' ? 1 : 0, px: -999, py: -999, all: false })
  const close = () => { setOut(true); setTimeout(onDone, still() ? 0 : 380) }
  const untangleAll = () => { st.current.all = true }

  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!
    const r = (a: number, b: number) => a + Math.random() * (b - a)
    const threads: Thread[] = CENTRES.flatMap((_, ci) => Array.from({ length: PER }, (_, lane) => ({
      ci, lane, t: 0, go: false, ph: [r(0, 6.3), r(0, 6.3), r(0, 6.3), r(0, 6.3)], fr: [r(0.6, 1.8), r(1.5, 3.4), r(0.4, 1.4), r(1.2, 2.8)], am: [r(0.12, 0.3), r(0.05, 0.14), r(0.1, 0.28), r(0.04, 0.12)]
    })))
    if (st.current.phase === 'ready') threads.forEach(th => { th.t = 1; th.go = true })
    let W = 0, H = 0, raf = 0, last = performance.now(), wob = 0, hold = 0
    const size = () => { const d = devicePixelRatio || 1; W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    size(); addEventListener('resize', size)
    // Three shapes per thread: the knot, its straight lane, and its ring around a centre.
    const knot = (th: Thread, s: number): [number, number] => {
      const w = Math.sin(wob + th.ph[0]) * 0.02
      return [W * (0.5 + th.am[0] * Math.sin(th.fr[0] * s * 6.28 + th.ph[0]) * 1.6 + th.am[1] * Math.sin(th.fr[1] * s * 6.28 + th.ph[1]) + (s - 0.5) * 0.5 + w),
        H * (0.5 + th.am[2] * Math.sin(th.fr[2] * s * 6.28 + th.ph[2]) * 1.4 + th.am[3] * Math.cos(th.fr[3] * s * 6.28 + th.ph[3]) + w)]
    }
    const lane = (th: Thread, s: number): [number, number] => [W * (0.1 + 0.8 * s), H * (0.3 + th.ci * 0.12) + (th.lane - PER / 2) * 5]
    const ring = (th: Thread, s: number): [number, number] => {
      const C = CENTRES[th.ci], rad = Math.min(W, H) * 0.045 + th.lane * 1.6, a = s * 6.2832 - 1.5708 + th.lane * 0.07
      return [W * C.x + Math.cos(a) * rad, H * C.y + Math.sin(a) * rad]
    }
    const at = (th: Thread, s: number, u: number): [number, number] => {
      const k = knot(th, s), l = lane(th, s), e = ease(th.t), p: [number, number] = [k[0] + (l[0] - k[0]) * e, k[1] + (l[1] - k[1]) * e]
      if (!u) return p
      const q = ring(th, s), f = ease(Math.min(1, Math.max(0, u * 1.25 - (th.ci * 0.06 + th.lane * 0.004))))
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
    }
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; wob += dt * 0.8
      const S = st.current
      for (const th of threads) {
        if (!th.go && (S.all || S.phase !== 'knot')) th.go = true
        if (!th.go && S.px > -900) for (let i = 0; i <= PTS; i += 2) { const [x, y] = at(th, i / PTS, 0); if ((x - S.px) ** 2 + (y - S.py) ** 2 < 38 * 38) { th.go = true; break } }
        if (th.go && th.t < 1) th.t = Math.min(1, th.t + dt * 1.7)
      }
      const done = threads.filter(th => th.go).length / threads.length
      if (S.phase === 'knot') { setPct(Math.round(done * 100)); if (done >= DONE_AT) { S.phase = 'gather'; setPhase('gather') } }
      if (S.phase !== 'knot' && threads.every(th => th.t >= 1) && (hold += dt) > 0.6) { S.u = Math.min(1, S.u + dt * 0.7); if (S.u >= 1 && S.phase === 'gather') { S.phase = 'ready'; setPhase('ready') } }
      g.clearRect(0, 0, W, H)
      // Once gathered, the links between the centres draw in faintly behind the rings.
      if (S.u > 0.6) {
        g.globalAlpha = (S.u - 0.6) / 0.4 * 0.5; g.strokeStyle = '#A8B9A0'; g.lineWidth = 1.5; g.setLineDash([4, 6])
        // From the edge of one ring to the edge of the other.
        const R = Math.min(W, H) * 0.045 + PER * 1.6 + 6
        for (const [a, b] of [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3]]) {
          const ax = W * CENTRES[a].x, ay = H * CENTRES[a].y, bx = W * CENTRES[b].x, by = H * CENTRES[b].y, d = Math.hypot(bx - ax, by - ay)
          g.beginPath(); g.moveTo(ax + (bx - ax) / d * R, ay + (by - ay) / d * R); g.lineTo(bx - (bx - ax) / d * R, by - (by - ay) / d * R); g.stroke()
        }
        g.setLineDash([])
      }
      for (const th of threads) {
        g.globalAlpha = 0.35 + 0.45 * ease(th.t); g.strokeStyle = CENTRES[th.ci].c; g.lineWidth = 1.6 + ease(th.t) * 0.6
        g.beginPath(); for (let i = 0; i <= PTS; i++) { const [x, y] = at(th, i / PTS, S.u); i ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke()
      }
      g.globalAlpha = 1
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const mv = (e: PointerEvent) => { const b = c.getBoundingClientRect(); st.current.px = e.clientX - b.left; st.current.py = e.clientY - b.top }
    const lv = () => { st.current.px = -999 }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (st.current.phase === 'ready') close(); else untangleAll() } }
    c.addEventListener('pointermove', mv); c.addEventListener('pointerdown', mv); c.addEventListener('pointerleave', lv); addEventListener('keydown', key)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerdown', mv); c.removeEventListener('pointerleave', lv); removeEventListener('keydown', key) }
  }, [])

  return <div className={'wl wl-' + phase + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-labelledby="wl-h">
    <canvas ref={cv} className="wl-cv" aria-hidden="true" />
    <button type="button" className="wl-skip" onClick={close}>Skip <kbd>Esc</kbd></button>
    <div className="wl-top">
      <div className="wl-mark"><Mark /> perfirma</div>
      <p className="wl-q">Controls, reports, systems, owners… <span>scattered everywhere.</span></p>
      <p className="wl-hint">Sweep across the threads to untangle them</p>
      <div className="wl-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Untangled"><i style={{ width: Math.min(100, pct / DONE_AT) + '%' }} /></div>
      <button type="button" className="wl-all" onClick={untangleAll}>or untangle them all at once <kbd>Space</kbd></button>
    </div>
    <div className="wl-end">
      <h1 id="wl-h">Welcome to Perfirma</h1>
      <p>Everything in its place.</p>
      <button type="button" className="wl-enter" onClick={close}>Enter Perfirma <span aria-hidden="true">→</span></button>
    </div>
    <ul className="wl-labels" aria-hidden="true">{CENTRES.map(c => <li key={c.k} style={{ left: c.x * 100 + '%', top: `calc(${c.y * 100}% + min(4.5vw, 4.5vh) + 36px)`, color: c.c }}>{c.name}</li>)}</ul>
  </div>
}
