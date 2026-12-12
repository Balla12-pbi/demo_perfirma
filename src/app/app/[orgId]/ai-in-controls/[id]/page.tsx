import { notFound } from 'next/navigation'
import { uuid } from '@/lib/api/http'
import { DependencyRecord } from '@/components/DependencyRecord'

// One AI use in controls: its own record, under AI in controls.
export default async function AiUsePage ({ params, searchParams }: { params: Promise<{ orgId: string, id: string }>, searchParams: Promise<{ edit?: string, tab?: string }> }) {
  const { orgId, id } = await params
  if (!uuid.safeParse(id).success) notFound()
  return <DependencyRecord orgId={orgId} type="ai-uses" id={id} sp={await searchParams} />
}
