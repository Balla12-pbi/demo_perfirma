import { Landscape } from '@/components/FirstLineLandscape'

// First line · IT landscape: IT systems.
export default async function MyIt ({ params }: { params: Promise<{ orgId: string }> }) {
  return <Landscape orgId={(await params).orgId} tab="" />
}
