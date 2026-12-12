// Shared plumbing for the API routes: one error shape, Postgres errors turned
// into answers a person can act on, and bodies read with a size limit.
import { NextResponse } from 'next/server'
import { z } from 'zod'

export class HttpError extends Error {
  constructor (public status: number, message: string, public detail?: unknown) { super(message) }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status })

type PgError = { code?: string, message?: string, details?: string }
const PG: Record<string, [number, string]> = {
  '23505': [409, 'That already exists: the key must be unique within the company.'],
  '23503': [400, 'It points to a record that does not exist, or is still used by another record.'],
  '23514': [400, 'A value is not allowed.'],
  '23502': [400, 'A required value is missing.'],
  '22P02': [400, 'A value is in the wrong format.'],
  '42501': [403, 'You do not have permission to do that.'],
  P0001: [400, ''],
  // The database has not been set up: a table or function is missing.
  PGRST205: [503, 'The database is not set up yet: run supabase/setup_all.sql in the Supabase SQL editor.'],
  PGRST202: [503, 'The database is not set up yet: run supabase/setup_all.sql in the Supabase SQL editor.'],
  '42P01': [503, 'The database is not set up yet: run supabase/setup_all.sql in the Supabase SQL editor.']
}

/** Wrap a route handler: every thrown error becomes a JSON answer. */
export function route<A extends unknown[]> (fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args)
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, detail: e.detail }, { status: e.status })
      if (e instanceof z.ZodError) return NextResponse.json({ error: 'Some values are not valid.', fields: z.flattenError(e).fieldErrors }, { status: 400 })
      const pg = e as PgError
      if (pg && pg.code && PG[pg.code]) {
        const [status, text] = PG[pg.code]
        // A raised exception from our own triggers carries the sentence to show.
        return NextResponse.json({ error: text || pg.message }, { status: pg.code === '42501' && pg.message ? 403 : status })
      }
      console.error(e)
      return NextResponse.json({ error: 'Something went wrong on our side.' }, { status: 500 })
    }
  }
}

/** Throw the Supabase error if there is one, else return the data. */
export function must<T> (res: { data: T, error: PgError | null }): T {
  if (res.error) throw res.error
  return res.data
}

/** A JSON body, refused past 512 KB before it is parsed. */
export async function jsonBody (req: Request, limit = 512 * 1024): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > limit) throw new HttpError(413, 'That is too large to send in one go.')
  const text = await req.text()
  if (text.length > limit) throw new HttpError(413, 'That is too large to send in one go.')
  if (!text) return {}
  try { return JSON.parse(text) } catch { throw new HttpError(400, 'The request is not valid JSON.') }
}

/** A fiscal year, from a query string, form or body. */
export const FiscalYear = z.coerce.number().int().min(2000).max(2100)

/** ?limit= for a list: 100 unless asked, never under 1 or over 500. */
export const pageLimit = (u: URLSearchParams) => Math.min(Math.max(Number(u.get('limit')) || 100, 1), 500)

export const uuid = z.string().uuid()
export function param (value: string, name = 'id') {
  if (!uuid.safeParse(value).success) throw new HttpError(404, `No such ${name}.`)
  return value
}
