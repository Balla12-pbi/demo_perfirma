'use client'
// The controls as an org chart: the people who own them, and the managers above them, by reporting line
// across the company. Each card shows the person's controls; a branch can be folded away.
import { useMemo, useState } from 'react'
import { orgRoots, type ChartControl, type ChartPerson } from '@/lib/domain/ownerChart'

const DOT: Record<ChartControl['state'], string> = { confirmed: 'done', waiting: 'next', disputed: 'bad' }
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const count = (n: number) => `${n} ${n === 1 ? 'control' : 'controls'}`

export function OwnerChart ({ people, controls, pick, selected = null, company }: { people: ChartPerson[], controls: ChartControl[], pick: (id: string) => void, selected?: string | null, company: string }) {
  const { roots, kids, owned, total } = useMemo(() => orgRoots(people, controls), [people, controls])
  const [flip, setFlip] = useState<Set<string>>(new Set())
  if (!roots.length) return <p className="muted" style={{ margin: 0 }}>No control here has an owner in the directory.</p>
  const P = new Map(people.map(p => [p.id, p]))
  const card = (id: string, depth: number): React.ReactNode => {
    const p = P.get(id)!; const cs = owned.get(id) ?? []; const sub = kids.get(id) ?? []; const open = (depth < 2) !== flip.has(id)
    return <li key={id}><div className={'oc2-card' + (selected === id ? ' sel' : '')}><button type="button" className="oc2-who" aria-pressed={selected === id} onClick={() => pick(id)}><span className="ow-av" aria-hidden="true">{initials(p.name)}</span>
      <span><b>{p.name}</b><small>{[p.title, p.active === false ? 'has left' : null].filter(Boolean).join(', ') || p.team}</small></span></button>
      <div className="oc2-n"><b>{cs.length}</b> owned{sub.length > 0 && <> · <b>{total(id)}</b> with their team</>}</div>
      {cs.length > 0 && <ul className="oc2-c">{cs.slice(0, 3).map(c => <li key={c.id} title={c.name}><i className={DOT[c.state]} aria-hidden="true" /><b>{c.ref}</b><span>{c.name}</span></li>)}</ul>}
      {cs.length > 3 && <button type="button" className="fl-link" onClick={() => pick(id)}>and {cs.length - 3} more</button>}
      {sub.length > 0 && <button type="button" className="oc2-fold" aria-expanded={open} onClick={() => setFlip(f => { const n = new Set(f); if (n.has(id)) n.delete(id); else n.add(id); return n })}>{open ? '− Hide' : '+ Show'} {sub.length} {sub.length === 1 ? 'report' : 'reports'}</button>}</div>
      {open && sub.length > 0 && <ul className="oc2-sub">{sub.map(k => card(k, depth + 1))}</ul>}</li>
  }
  const one = roots.length === 1 ? P.get(roots[0])! : null
  const top = one ? kids.get(one.id) ?? [] : roots
  return <div className="oc2">
    <button type="button" className={'oc2-me' + (one && selected === one.id ? ' sel' : '')} disabled={!one} onClick={() => one && pick(one.id)}><span className="ow-av" aria-hidden="true">{initials(one?.name ?? company)}</span>
      <span><b>{one?.name ?? company}</b><small>{one ? [one.title, `${owned.get(one.id)?.length ?? 0} owned, ${total(one.id)} with their team`].filter(Boolean).join(' · ') : `${count(controls.filter(c => c.owner && P.has(c.owner)).length)} with an owner`}</small></span></button>
    {top.length > 0 && <ul className={'oc2-top' + (top.length > 5 ? ' many' : '')}>{top.map(id => card(id, 1))}</ul>}
    <div className="oc2-key"><span><i className="done" />Confirmed by the owner</span><span><i className="next" />Owner to confirm</span><span><i className="bad" />Ownership disputed</span><span>Choose a person to see their controls.</span></div>
  </div>
}
