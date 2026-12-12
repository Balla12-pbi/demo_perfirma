import { redirect } from 'next/navigation'

// The page moved to the first line: /due.
export default async function Moved ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<Record<string, string>> }) {
  const { orgId } = await params
  const q = new URLSearchParams(await searchParams).toString()
  redirect(`/app/${orgId}/due${q ? '?' + q : ''}`)
}
