// next/server in the static demo: the platform's API routes run in the browser, so a response is a plain Response.
export class NextResponse extends Response {
  static json (data: unknown, init?: ResponseInit) { return new Response(JSON.stringify(data), { ...init, headers: { 'content-type': 'application/json', ...(init?.headers as any) } }) }
  static redirect (url: string | URL) { return new Response(null, { status: 302, headers: { location: String(url) } }) }
  static next () { return new Response(null) }
}
export type NextRequest = Request
export const after = (fn: () => unknown) => { Promise.resolve().then(fn).catch(() => {}) }
