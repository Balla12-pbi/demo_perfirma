// POST  an emailed reply, forwarded by the email provider's inbound webhook.
// The provider is set to send the header X-Perfirma-Secret: <INBOUND_EMAIL_SECRET>.
// Reads the common field names (Resend, Postmark, Mailgun, SendGrid); the reply's
// token in the To address decides the conversation, the sender must be a member.
import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { anonClient } from '@/lib/server/anon'
import { replyText, tokenOf } from '@/lib/server/email'

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const first = (o: any, keys: string[]) => { for (const k of keys) { const v = k.split('.').reduce((x, p) => x?.[p], o); if (v) return Array.isArray(v) ? v.join(',') : String(v) } return '' }
const address = (v: string) => (v.match(/<([^>]+)>/)?.[1] ?? v).trim()

export async function POST (req: Request) {
  const secret = process.env.INBOUND_EMAIL_SECRET
  const given = req.headers.get('x-perfirma-secret') ?? ''
  if (!secret || !given || !same(given, secret)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  const text = await req.text()
  if (text.length > 1_000_000) return NextResponse.json({ error: 'Too large.' }, { status: 413 })
  let body: any
  try { body = req.headers.get('content-type')?.includes('json') ? JSON.parse(text) : Object.fromEntries(new URLSearchParams(text)) } catch { return NextResponse.json({ error: 'Not valid.' }, { status: 400 }) }
  const msg = body?.data ?? body
  const to = first(msg, ['to', 'To', 'recipient', 'OriginalRecipient', 'envelope.to'])
  const token = to.split(',').map(tokenOf).find(Boolean)
  const from = address(first(msg, ['from', 'From', 'sender', 'FromFull.Email', 'envelope.from']))
  const reply = replyText(first(msg, ['StrippedTextReply', 'stripped-text', 'text', 'TextBody', 'body-plain', 'plain']))
  if (!token || !from || !reply) return NextResponse.json({ accepted: false })
  const { data, error } = await anonClient().rpc('post_by_email', { p_token: token, p_from: from, p_body: reply })
  if (error) { console.error('Inbound email', error.message); return NextResponse.json({ accepted: false }, { status: 500 }) }
  return NextResponse.json({ accepted: !!data })
}
