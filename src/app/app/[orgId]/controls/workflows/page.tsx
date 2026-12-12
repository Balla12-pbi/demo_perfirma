import { redirect } from 'next/navigation'

// Control workflows are a column of the control inventory, filtered to the controls that have one.
export default async function Workflows ({ params }: { params: Promise<{ orgId: string }> }) {
  redirect(`/app/${(await params).orgId}/controls/inventory?show=workflow`)
}
