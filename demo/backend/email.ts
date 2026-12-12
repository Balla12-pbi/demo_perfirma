// Email in the demo: never sent. The platform's notifications run, find email not set up, and send nothing.
export type Mail = { to: string[], subject: string, text: string, replyToken?: string | null }
export const emailConfigured = () => false
export const replyAddress = (_t: string | null | undefined) => null
export const appUrl = (path = '') => path
export async function sendEmail (_m: Mail): Promise<number> { return 0 }
export function replyText (body: string) { return body.trim().slice(0, 5000) }
export const tokenOf = (_a: string) => null
