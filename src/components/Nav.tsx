'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { itemOf, OVERSIGHT, SECTIONS, sectionOf } from '@/lib/domain/navigation'

type AddOn = { key: string, name: string }

// An icon beside each entry of the sidebar, so the centres can be told apart at a glance.
const NAV_ICON: Record<string, string> = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  tasks: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  setup: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  governance: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  controls: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
  'it-systems': '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  'it-dependencies': '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  documentation: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  execution: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4"/>',
  analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  guide: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>', it: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  addon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M17.5 14v7M14 17.5h7"/>'
}
const Lab = ({ i, children }: { i: string, children: React.ReactNode }) => <span className="nav-l"><svg className="nav-i" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NAV_ICON[i] ?? NAV_ICON.addon }} />{children}</span>
type View = 'first' | 'second'

/** The 1st line / 2nd line switch: it changes what the app shows, and goes home. */
export function ViewSwitch ({ orgId, view }: { orgId: string, view: View }) {
  const router = useRouter()
  const pick = (v: View) => { document.cookie = `pf_view=${v}; path=/; max-age=31536000; samesite=lax`; router.push(`/app/${orgId}`); router.refresh() }
  return (
    <label className="viewswitch">
      <span>View</span>
      <select value={view} onChange={e => pick(e.target.value as View)} aria-label="Which view">
        <option value="second">2nd line · Compliance</option>
        <option value="first">1st line · Control owner</option>
      </select>
    </label>
  )
}

export type AsChoice = { id: string, name: string, team: string | null, group: 'owner' | 'preparer' | 'other' }
const AS_GROUP: [AsChoice['group'], string][] = [['owner', 'Control owners'], ['preparer', 'Preparers and reviewers'], ['other', 'Everyone else in the directory']]

/** See the app as someone in the directory, to test what they see. It changes what the app shows, not
 *  what anyone may do: actions still run with your own access. For the 2nd line and administrators. */
export function ViewAsSwitch ({ orgId, people, chosen }: { orgId: string, people: AsChoice[], chosen: string | null }) {
  const router = useRouter()
  const pick = (id: string) => {
    document.cookie = id ? `pf_as=${id}; path=/; max-age=31536000; samesite=lax` : 'pf_as=; path=/; max-age=0; samesite=lax'
    if (id) document.cookie = 'pf_view=first; path=/; max-age=31536000; samesite=lax'
    router.push(`/app/${orgId}`); router.refresh()
  }
  return (
    <label className="viewswitch">
      <span>See it as</span>
      <select value={chosen ?? ''} onChange={e => pick(e.target.value)} aria-label="See the app as someone else">
        <option value="">Myself</option>
        {AS_GROUP.map(([g, label]) => { const xs = people.filter(p => p.group === g); return xs.length ? <optgroup key={g} label={label}>{xs.map(p => <option key={p.id} value={p.id}>{p.name}{p.team ? ` · ${p.team}` : ''}</option>)}</optgroup> : null })}
      </select>
    </label>
  )
}

/** While seeing the app as someone else: who, and the way back. */
export function ViewAsBanner ({ orgId, name }: { orgId: string, name: string }) {
  const router = useRouter()
  const back = () => { document.cookie = 'pf_as=; path=/; max-age=0; samesite=lax'; router.push(`/app/${orgId}`); router.refresh() }
  return <div className="viewas-banner" role="status"><span>You are seeing what <b>{name}</b> sees. Anything you do still uses your own access.</span>
    <button type="button" className="btn sm" onClick={back}>Back to my view</button></div>
}

// Second line: Home, My tasks and Set-up, then the centres. First line: my controls and GuideMate.
export function Nav ({ orgId, addOns, showTasks, view, oversight = true }: { orgId: string, addOns: AddOn[], showTasks: boolean, view: View, oversight?: boolean }) {
  const path = usePathname()
  const base = `/app/${orgId}`
  const here = path.slice(base.length)
  const current = sectionOf(here)
  const isOn = (p: string) => here === p || here.startsWith(p + '/')
  if (view === 'first') {
    const areas: { name: string, path: string, match: string[], items: [string, string][] }[] = [
      // Control documentation and control performance are apart: what each control is and how it is done, then when it is due and done.
      { name: 'Control documentation', path: '/my/controls', match: ['/my/controls', '/my/flowcharts', '/my/assistant', '/control/', '/workflow/', '/chart/'], items: [['My controls', '/my/controls'], ['Flowcharts', '/my/flowcharts'], ['Build with the assistant', '/my/assistant']] },
      { name: 'Control execution', path: '/my/execution', match: ['/my/execution', '/due', '/controls/runs'], items: [['Confirm controls', '/my/execution'], ['Upcoming deadlines', '/due'], ['A completed example', '/my/execution/example']] },
      { name: 'IT landscape', path: '/my/it', match: ['/my/it'], items: [['IT systems', '/my/it'], ['Reports', '/my/it/reports'], ['AI agents', '/my/it/ai']] },
      { name: 'Tasks', path: '/my/tasks', match: ['/my/tasks'], items: [] },
      { name: 'GuideMate', path: '/guide', match: ['/guide'], items: [['Ask GuideMate', '/guide'], ['The basics', '/guide/basics'], ['Consult the second line', '/guide/consult']] }
    ]
    const inArea = (a: typeof areas[number]) => a.match.some(m => here === m || here.startsWith(m.endsWith('/') ? m : m + '/'))
    return (
      <nav>
        <Link className={here === '' ? 'on' : ''} href={base}><Lab i="home">Home</Lab></Link>
        {areas.map(a => <div key={a.path}>
          <Link className={here === a.path ? 'on' : inArea(a) ? 'within' : ''} href={base + a.path}><Lab i={({ '/my/controls': 'documentation', '/my/execution': 'execution', '/my/it': 'it', '/my/tasks': 'tasks', '/guide': 'guide' } as Record<string, string>)[a.path]}>{a.name}</Lab></Link>
          {inArea(a) && a.items.length > 0 && <div className="subnav">{a.items.map(([n, p]) => <Link key={p} className={here === p ? 'on' : ''} href={base + p}>{n}</Link>)}</div>}
        </div>)}
      </nav>
    )
  }
  return (
    <nav>
      <Link className={here === '' ? 'on' : ''} href={base}><Lab i="home">Home</Lab></Link>
      {showTasks && <Link className={here === '/tasks' ? 'on' : ''} href={base + '/tasks'}><Lab i="tasks">My tasks</Lab></Link>}
      <Link className={here === '/setup' ? 'on' : ''} href={base + '/setup'}><Lab i="setup">Set-up</Lab></Link>
      <div className="group">Centres</div>
      {SECTIONS.filter(s => oversight || !OVERSIGHT.has(s.key)).map(s => <div key={s.key}>
        <Link className={here === s.path ? 'on' : current === s.key ? 'within' : ''} href={base + s.path}><Lab i={s.key}>{s.name}</Lab></Link>
        {current === s.key && s.items.length > 0 && <div className="subnav">{s.items.map(i => <Link key={i.path} className={itemOf(here, s.items) === i.path ? 'on' : ''} href={base + i.path}>{i.name}</Link>)}</div>}
      </div>)}
      {addOns.length > 0 && <><div className="group">Add-ons</div>{addOns.map(a => <Link key={a.key} className={isOn('/' + a.key) ? 'on' : ''} href={`${base}/${a.key}`}><Lab i="addon">{a.name}</Lab></Link>)}</>}
    </nav>
  )
}
