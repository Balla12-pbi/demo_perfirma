import Link from 'next/link'
import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { lineName } from '@/lib/api/view'
import { firstLineViews } from '@/lib/api/firstLineViews'
import { recordPath } from '@/lib/domain/navigation'
import type { LandKind } from '@/lib/domain/firstLineViews'
import { FirstLineTabs, IT_TABS } from '@/components/FirstLineTabs'

const TAB: Record<string, { kind: LandKind, path: string, title: string, lead: string, none: string }> = {
  '': { kind: 'system', path: '/my/it', title: 'IT systems', lead: 'The systems you or your team own, and those your controls run on.', none: 'No IT system is linked to you, your team or your controls yet.' },
  reports: { kind: 'report', path: '/my/it/reports', title: 'Reports', lead: 'The reports (IPE) your controls rely on, and those you or your team own. Open one to see how to use it in a control.', none: 'No report is linked to you, your team or your controls yet.' },
  ai: { kind: 'ai_use', path: '/my/it/ai', title: 'AI agents', lead: 'The AI agents and AI-assisted steps your controls use, and those you or your team own. Open one to see whether you can rely on it.', none: 'No AI is linked to you, your team or your controls yet.' }
}
const STATUS: Record<string, [string, string]> = { draft: ['Being recorded', 'later'], in_review: ['In review', 'next'], approved: ['Validated', 'done'] }

// First line · IT landscape: the systems, reports and AI agents someone or their team owns or relies on.
export async function Landscape ({ orgId, tab }: { orgId: string, tab: string }) {
  const t = TAB[tab]; if (!t) notFound()
  const c = await orgContext(orgId)
  const [v, line] = await Promise.all([firstLineViews(c), lineName(c)])
  const items = v.landscape[t.kind]
  const at = (p: string) => `/app/${orgId}${p}`
  // Owners open the full record; everyone else, what operators see.
  const href = (x: typeof items[number]) => x.rank < 3 || t.kind === 'system' ? at(recordPath({ system: 'systems', report: 'reports', ai_use: 'ai-uses' }[t.kind], x.id)) : at(`/guide/${t.kind === 'report' ? 'report' : 'ai'}/${x.id}`)
  return (
    <div className="fl">
      <FirstLineTabs orgId={orgId} tabs={IT_TABS} on={t.path} />
      <header className="fl-head"><div>
        <span className="fl-eyebrow">{line} · IT landscape</span>
        <h1>{t.title}</h1><p>{t.lead}</p>
      </div></header>
      {t.kind === 'system' && <Link className="mx-ex" href={at('/it-systems/example/erp')}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See a completed IT system</b><small>The ERP the example control AR-REC-01 runs in: its owners, ITGC scope, service organisation and the controls that rely on it.</small></span><span className="go">Open the example →</span></Link>}
      {!v.who ? <div className="notice">You are not in the company directory yet, so nothing is linked to you.</div>
        : !items.length ? <p className="muted">{t.none}</p>
        : <ul className="fl-cards">{items.map(x => <li key={x.id} className="fl-card">
          <div className="fl-cardtop"><span className="fl-ref">{x.ref}</span><span className="fl-role">{x.relation}</span></div>
          <b className="fl-name">{x.name}</b>
          <div className="fl-meta">{x.controls.length ? `Used in ${x.controls.join(', ')}` : 'Not used in your controls'}</div>
          <div className="fl-tags"><span className={'su-tag ' + (STATUS[x.status]?.[1] ?? 'later')}>{STATUS[x.status]?.[0] ?? x.status}</span></div>
          <div className="fl-actions"><Link className="fl-btn ghost" href={href(x)}>{x.rank < 3 || t.kind === 'system' ? 'Open the record' : 'How to use it'}</Link></div>
        </li>)}</ul>}
    </div>
  )
}
