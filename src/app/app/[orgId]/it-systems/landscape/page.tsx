import { redirect } from 'next/navigation'

// The landscape is now the IT Systems page itself.
export default async function Landscape ({ params }: { params: Promise<{ orgId: string }> }) {
  redirect(`/app/${(await params).orgId}/it-systems`)
}
