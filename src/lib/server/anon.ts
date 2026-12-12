// A database client with no signed-in user, for the webhook routes. It can only
// call the two functions granted to it (post_by_email, ticket_event), whose own
// token or secret is the proof. No key that bypasses row-level security is used.
import { createClient } from '@supabase/supabase-js'

export const anonClient = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
