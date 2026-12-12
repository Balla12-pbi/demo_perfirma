// Lookups built once, so code that checks every record against another list stays
// linear as a company grows, instead of searching that list again for each record.

/** One item per key (the first one seen). */
export function indexBy<T> (list: readonly T[], key: (x: T) => string | null | undefined): Map<string, T> {
  const m = new Map<string, T>()
  for (const x of list) { const k = key(x); if (k != null && !m.has(k)) m.set(k, x) }
  return m
}

/** Every item per key, in the order seen. */
export function groupBy<T> (list: readonly T[], key: (x: T) => string | null | undefined): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of list) { const k = key(x); if (k == null) continue; const g = m.get(k); if (g) g.push(x); else m.set(k, [x]) }
  return m
}

/** A key from several parts, for lookups on more than one column. */
export const k = (...parts: unknown[]) => parts.map(p => p ?? '').join('\u0001')
