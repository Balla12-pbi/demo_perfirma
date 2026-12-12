import { orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { mineOrTeam } from '@/lib/api/firstLine'
import { OwnerConfirm } from '@/components/OwnerConfirm'
import { NotYours } from '@/components/NotYours'

// The control owner confirms their control, one question at a time.
export default async function ConfirmControl ({ params }: { params: Promise<{ orgId: string, controlId: string }> }) {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  if (await currentView(c) === 'first' && !await mineOrTeam(c, controlId)) return <NotYours orgId={orgId} />
  return <OwnerConfirm orgId={orgId} controlId={controlId} />
}
