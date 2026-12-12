// Keeps the session fresh on every request, and sends anyone not signed in
// to the sign-in page (pages) or a 401 (API).
import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'

// The two webhooks have no signed-in user: each checks its own secret or token.
const PUBLIC = [/^\/$/, /^\/login/, /^\/auth\//, /^\/api\/health$/, /^\/api\/inbound\/(email|ticket)$/]

export async function updateSession (request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll () { return request.cookies.getAll() },
      setAll (cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      }
    }
  })

  // getUser() checks the token with Supabase and refreshes it: do not remove.
  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname
  if (!user && !PUBLIC.some(re => re.test(path))) {
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
    const to = request.nextUrl.clone(); to.pathname = '/login'; to.searchParams.set('next', path)
    return NextResponse.redirect(to)
  }
  return response
}
