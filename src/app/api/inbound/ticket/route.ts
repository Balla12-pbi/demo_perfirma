// POST  an update from the company's ticketing tool:
//   { company, ref, external_ref?, status?: "open" | "closed", comment? }
// with the header X-Perfirma-Secret: the secret shown once under Settings, Integrations.
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { anonClient } from '@/lib/server/anon'

const Body = z.object({ company: z.string().uuid(), ref: z.string().trim().min(1).max(40), external_ref: z.string().trim().max(100).optional(),
  status: z.enum(['open', 'closed']).optional(), comment: z.string().trim().max(5000).optional() })

export async function POST (req: Request) {
  const secret = req.headers.get('x-perfirma-secret') ?? ''
  if (!secret) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Not valid.' }, { status: 400 })
  const b = parsed.data
  const { data, error } = await anonClient().rpc('ticket_event', { p_org: b.company, p_secret: secret, p_ref: b.ref, p_external_ref: b.external_ref ?? null, p_status: b.status ?? null, p_comment: b.comment ?? null })
  if (error) { console.error('Ticket update', error.message); return NextResponse.json({ error: 'Something went wrong on our side.' }, { status: 500 }) }
  return data ? NextResponse.json({ updated: true }) : NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
}
