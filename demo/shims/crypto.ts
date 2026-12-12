// node:crypto in the demo: only random bytes are needed (a new webhook secret), from the browser's own generator.
export function randomBytes (n: number) { const b = crypto.getRandomValues(new Uint8Array(n)); return { toString: (_enc?: string) => [...b].map(x => x.toString(16).padStart(2, '0')).join('') } }
