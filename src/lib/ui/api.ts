// The browser's way to the API: JSON in, JSON out, the server's sentence on failure.
export class ApiError extends Error {
  constructor (public status: number, message: string, public body: any) { super(message) }
}

export async function api<T = any> (path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  const res = await fetch(path, {
    ...rest,
    headers: json !== undefined ? { 'Content-Type': 'application/json', ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.error ?? `The request failed (${res.status}).`, body)
  return body as T
}
