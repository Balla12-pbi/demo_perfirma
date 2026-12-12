import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { lineName } from '@/lib/api/view'
import { firstLineViews } from '@/lib/api/firstLineViews'
import { CONTROL_TABS, FirstLineTabs } from '@/components/FirstLineTabs'

const STATUS: Record<string, [string, string]> = { draft: ['Draft', 'later'], in_review: ['Being signed off', 'next'], approved: ['Approved', 'done'] }

// First line · Flowcharts: the processes my controls are in, or that my team has a lane in, and who has signed.
export default async function MyFlowcharts ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [v, line] = await Promise.all([firstLineViews(c), lineName(c)])
  const at = (p: string) => `/app/${orgId}${p}`
  return (
    <div className="fl">
      <FirstLineTabs orgId={orgId} tabs={CONTROL_TABS} on="/my/flowcharts" />
      <header className="fl-head"><div>
        <span className="fl-eyebrow">{line} · controls</span>
        <h1>Flowcharts</h1>
        <p>The processes your controls are part of, or that your team has a lane in. Each team signs off its own lane; open a flowchart to read it or sign.</p>
      </div></header>
      {!v.who ? <div className="notice">You are not in the company directory yet, so no flowcharts are linked to you.</div>
        : !v.flowcharts.length ? <p className="muted">None of your controls, or your team’s, is on a flowchart yet, and no flowchart has a lane for your team.</p>
        : <ul className="fl-cards">{v.flowcharts.map(f => { const toSign = f.lanes.filter(l => l.whose && !l.signed); const signed = f.lanes.filter(l => l.signed).length
          return <li key={f.id} className="fl-card">
            <div className="fl-cardtop"><span className="fl-ref">{f.ref}</span><span className="fl-role">version {f.version}</span></div>
            <b className="fl-name">{f.title}</b>
            <div className="fl-meta">{f.why}</div>
            <div className="fl-tags"><span className={'su-tag ' + (STATUS[f.status]?.[1] ?? 'later')}>{STATUS[f.status]?.[0] ?? f.status}</span>
              <span className={'su-tag ' + (signed === f.lanes.length ? 'done' : 'next')}>{signed} of {f.lanes.length} teams signed</span></div>
            <ul className="fl-lanes">{f.lanes.map(l => <li key={l.id} className={l.whose ? 'ours' : ''}><span className={l.signed ? 'ok' : 'no'} aria-hidden="true">{l.signed ? '✓' : '○'}</span>{l.team}
              {l.whose && <em>{l.whose === 'mine' ? 'your team' : 'a team you manage'}</em>}<span className="muted">{l.signed ? 'signed' : 'not signed yet'}</span></li>)}</ul>
            <div className="fl-actions"><Link className={'fl-btn' + (toSign.length && f.status !== 'draft' ? '' : ' ghost')} href={at(`/chart/${f.id}`)}>{toSign.length && f.status !== 'draft' ? 'Open and sign' : 'Open the flowchart'}</Link></div>
          </li> })}</ul>}
    </div>
  )
}
