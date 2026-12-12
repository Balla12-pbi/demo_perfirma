// The browser's Supabase client in the demo: the same stand-in database as the pages read.
import { client } from './db'
export const createClient = () => client as any
