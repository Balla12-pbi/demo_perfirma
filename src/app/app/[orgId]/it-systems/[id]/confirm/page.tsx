import { notFound } from 'next/navigation'
import { uuid } from '@/lib/api/http'
import { SystemConfirm } from '@/components/SystemConfirm'

// An IT system, confirmed one person at a time as a short conversation.
export default async function ConfirmSystem ({ params }: { params: Promise<{ orgId: string, id: string }> }) {
  const { orgId, id } = await params
  if (!uuid.safeParse(id).success) notFound()
  return <SystemConfirm orgId={orgId} systemId={id} />
}
