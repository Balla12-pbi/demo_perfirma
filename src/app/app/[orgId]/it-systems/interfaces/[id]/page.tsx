import { notFound } from 'next/navigation'
import { uuid } from '@/lib/api/http'
import { DependencyRecord } from '@/components/DependencyRecord'

// One interface: its own record, with the IT systems.
export default async function InterfacePage ({ params, searchParams }: { params: Promise<{ orgId: string, id: string }>, searchParams: Promise<{ edit?: string, tab?: string }> }) {
  const { orgId, id } = await params
  if (!uuid.safeParse(id).success) notFound()
  return <DependencyRecord orgId={orgId} type="interfaces" id={id} sp={await searchParams} />
}
