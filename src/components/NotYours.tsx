import Link from 'next/link'

/** In the first-line view, a control that is not the person's or their team's. */
export function NotYours ({ orgId }: { orgId: string }) {
  return <div className="stack" style={{ maxWidth: 640 }}>
    <h1>Not one of your controls</h1>
    <p className="lead">The 1st line view shows the controls you own, prepare or review, and those your team owns. This one belongs to someone else.</p>
    <div className="row"><Link className="btn primary" href={`/app/${orgId}/my/controls`}>Back to my controls</Link></div>
  </div>
}
