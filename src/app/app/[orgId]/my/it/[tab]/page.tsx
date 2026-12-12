import { Landscape } from '@/components/FirstLineLandscape'

// First line · IT landscape: reports or AI agents.
export default async function MyItTab ({ params }: { params: Promise<{ orgId: string, tab: string }> }) {
  const { orgId, tab } = await params
  return <Landscape orgId={orgId} tab={tab} />
}
