import { isAdmin, isSteward, orgContext } from '@/lib/api/context'
import { SetupWizard } from '@/components/SetupWizard'

export default async function Setup ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  return <SetupWizard orgId={orgId} isAdmin={isAdmin(c)} isSteward={isSteward(c)} />
}
