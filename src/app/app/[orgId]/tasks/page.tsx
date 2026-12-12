import { canEdit, orgContext } from '@/lib/api/context'
import { TasksView } from '@/components/TasksView'

export default async function Tasks ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!canEdit(c)) return <p className="muted">My tasks is for those who prepare and review.</p>
  return <TasksView orgId={orgId} />
}
