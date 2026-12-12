// Where the sign-in email link lands: exchange the code for a session, then go on.
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET (request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const next = url.searchParams.get('next') ?? '/app'
  // Only ever back into this site.
  const safe = next.startsWith('/') && !next.startsWith('//') ? next : '/app'
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(safe, url.origin))
  }
  return NextResponse.redirect(new URL('/login?error=link', url.origin))
}
