// For uptime checks and to confirm which build is live.
export const dynamic = 'force-dynamic'

export function GET () {
  return Response.json({ ok: true, commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local', supabase: !!process.env.NEXT_PUBLIC_SUPABASE_URL })
}
