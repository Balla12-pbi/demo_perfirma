import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Mark } from '@/components/Mark'
import { createClient } from '@/lib/supabase/server'

export default async function Home () {
  let signedIn = false
  try { const s = await createClient(); signedIn = !!(await s.auth.getUser()).data.user } catch { /* not configured yet */ }
  if (signedIn) redirect('/app')
  return (
    <main className="auth">
      <div className="card stack">
        <div className="brand"><Mark /> perfirma</div>
        <h1>SOX data governance on your own sources of truth</h1>
        <p className="lead">Master data from your GRC, directory and ERP; scope, flowcharts, the RCM and the IT landscape built on it; every record approved by a second person.</p>
        <div className="row"><Link className="btn primary" href="/login">Sign in</Link></div>
      </div>
    </main>
  )
}
