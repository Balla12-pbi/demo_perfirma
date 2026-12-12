import { notFound, redirect } from 'next/navigation'
import { uuid } from '@/lib/api/http'
import { isDependencyType, recordPath } from '@/lib/domain/navigation'
import { DependencyRecord } from '@/components/DependencyRecord'

export default async function DependencyPage ({ params, searchParams }: { params: Promise<{ orgId: string, type: string, id: string }>, searchParams: Promise<{ edit?: string, tab?: string }> }) {
  const { orgId, type, id } = await params
  if (!isDependencyType(type) || !uuid.safeParse(id).success) notFound()
  // AI in controls, and interfaces (with the IT systems), have their own addresses now; an old link still arrives.
  if (type === 'ai-uses' || type === 'interfaces') { const sp = new URLSearchParams(await searchParams as Record<string, string>).toString(); redirect(`/app/${orgId}${recordPath(type, id)}${sp ? '?' + sp : ''}`) }
  return <DependencyRecord orgId={orgId} type={type} id={id} sp={await searchParams} />
}
