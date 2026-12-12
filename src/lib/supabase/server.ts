// Supabase for server code (route handlers, server components), acting as the
// signed-in user: every query runs under that user's row-level security.
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function supabaseEnv () {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.')
  return { url, key }
}

export async function createClient () {
  const cookieStore = await cookies()
  const { url, key } = supabaseEnv()
  return createServerClient(url, key, {
    cookies: {
      getAll () { return cookieStore.getAll() },
      setAll (cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a server component, which cannot set cookies: the
          // middleware refreshes the session instead.
        }
      }
    }
  })
}
