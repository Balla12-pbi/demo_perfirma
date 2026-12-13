import { orgContext } from '@/lib/api/context'
import { lineName } from '@/lib/api/view'
import { firstLineViews } from '@/lib/api/firstLineViews'
import { FirstLineTasks } from '@/components/FirstLineTasks'

// First line · Tasks: what is waiting to be signed, by me and by my team.
export default async function MyTasks ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [v, line] = await Promise.all([firstLineViews(c), lineName(c)])
  return (
    <div className="fl">
      <header className="fl-head"><div>
        <span className="fl-eyebrow">{line} · tasks</span>
        <h1>Tasks</h1>
        <p>Controls, flowcharts, reports and AI agents waiting to be confirmed or signed off, by you and by the people in your team.</p>
      </div></header>
      {!v.who ? <div className="notice">You are not in the company directory yet, so nothing is waiting on you.</div>
        : <FirstLineTasks tasks={v.tasks} names={Object.fromEntries(v.names)} today={new Date().toISOString().slice(0, 10)} hasTeam={v.who.team.length > 0}
            org={v.f.people.filter(p => p.id === v.who!.me || v.who!.team.includes(p.id)).map(p => ({ id: p.id, name: p.name, title: p.title, team: p.team, manager: p.manager }))} />}
    </div>
  )
}
