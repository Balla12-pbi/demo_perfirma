import { redirect } from 'next/navigation'

// Control performance moved to Analytics & Strategy.
export default async function Moved ({ params }: { params: Promise<{ orgId: string }> }) {
  redirect(`/app/${(await params).orgId}/analytics/performance`)
}
