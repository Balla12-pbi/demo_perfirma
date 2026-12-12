import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// A form post, not a link: another site cannot sign you out.
export async function POST (request: Request) {
  const supabase = await createClient()
  await supabase.auth.signOut()
  return NextResponse.redirect(new URL('/login', request.url), { status: 303 })
}
