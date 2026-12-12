import Link from 'next/link'

// Shown to a reader or preparer who opens the Governance Centre or Analytics & Strategy, which are for the
// 2nd line and administrators.
export function OversightOnly ({ orgId, centre }: { orgId: string, centre: string }) {
  return <div className="stack" style={{ maxWidth: 640 }}>
    <h1>{centre}</h1>
    <div className="notice">The {centre} is for the 2nd line and administrators. An administrator can change your role in User access if you need it.</div>
    <div><Link className="btn" href={`/app/${orgId}`}>← Home</Link></div>
  </div>
}
