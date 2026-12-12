// Email out, through Resend's API. Nothing is sent unless RESEND_API_KEY and
// EMAIL_FROM are set on the server, and never while tests run.
// Replies come back to reply+<token>@EMAIL_REPLY_DOMAIN when that is set (see /api/inbound/email).

export type Mail = { to: string[], subject: string, text: string, replyToken?: string | null }

export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM && process.env.NODE_ENV !== 'test'
export const replyAddress = (token: string | null | undefined) => token && process.env.EMAIL_REPLY_DOMAIN ? `reply+${token}@${process.env.EMAIL_REPLY_DOMAIN}` : null
export const appUrl = (path = '') => `${(process.env.APP_URL ?? '').replace(/\/$/, '')}${path}`

/** Send one email to each address. Returns how many were accepted; failures are logged, never thrown. */
export async function sendEmail (m: Mail): Promise<number> {
  if (!emailConfigured()) return 0
  const to = [...new Set(m.to.map(x => x.trim().toLowerCase()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))].slice(0, 50)
  let sent = 0
  for (const address of to) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [address], subject: m.subject.slice(0, 200), text: m.text, ...(replyAddress(m.replyToken) ? { reply_to: replyAddress(m.replyToken) } : {}) })
      })
      if (res.ok) sent++; else console.error('Email not accepted', res.status)
    } catch (e) { console.error('Email failed', (e as Error).message) }
  }
  return sent
}

/** The new words of an emailed reply: what comes before the quoted message. */
export function replyText (body: string): string {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const cut = lines.findIndex(l => /^>/.test(l.trim()) || /^On .+ wrote:\s*$/i.test(l.trim()) || /^-{2,}\s*Original Message/i.test(l.trim()) || /^From: /i.test(l.trim()) || /^_{5,}$/.test(l.trim()))
  return (cut === -1 ? lines : lines.slice(0, cut)).join('\n').trim().slice(0, 5000)
}

/** The conversation token in an address such as reply+abc123@reply.example.com. */
export const tokenOf = (address: string) => address.match(/reply\+([0-9a-f]{32,})@/i)?.[1]?.toLowerCase() ?? null
