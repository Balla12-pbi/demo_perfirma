import Link from 'next/link'
import { canEdit, fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { InterfaceLibrary } from '@/components/InterfaceLibrary'
import { ResourceView } from '@/components/ResourceView'
import { interfaceRows } from '@/lib/domain/interfaceLibrary'

// Interfaces, with the IT systems they connect (the platform blueprint's "IT systems & interfaces"):
// the library (a map, what needs attention, filters), then the records to add or import.
export default async function Interfaces ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [data, extra] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)),
    c.supabase.from('interfaces').select('id, external_source, external_target, nature, frequency, uses_middleware, middleware, it_owner_person_id, business_owner_person_id, config_url').eq('org_id', c.org.id).limit(5000).then(r => (r.data ?? []) as any[])])
  const more = new Map(extra.map(x => [x.id, x]))
  const rows = interfaceRows({ ...data, interfaces: data.interfaces.map((i: any) => ({ ...i, ...more.get(i.id) })) } as any)
  return <div className="stack"><div className="small"><Link href={`/app/${orgId}/it-systems`}>← IT systems &amp; interfaces</Link></div>
    <InterfaceLibrary orgId={orgId} rows={rows} /><ResourceView orgId={orgId} resourceKey="interfaces" canWrite={canEdit(c)} embedded /></div>
}
