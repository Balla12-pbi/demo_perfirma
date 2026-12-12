import { isSteward, orgContext } from '@/lib/api/context'
import { OversightOnly } from '@/components/OversightOnly'

// The Analytics & Strategy centre is for the 2nd line and administrators.
export default async function Only ({ children, params }: { children: React.ReactNode, params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  return isSteward(c) ? <>{children}</> : <OversightOnly orgId={orgId} centre="Analytics & Strategy centre" />
}
