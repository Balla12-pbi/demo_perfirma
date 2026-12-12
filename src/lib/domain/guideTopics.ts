// GuideMate's training as a company keeps it: Perfirma's standard guides, with the 2nd line's own wording,
// its own guides, and the ones it has hidden. A guide is edited as plain text: "# " starts a heading,
// "- " a bullet and "| " a table row of up to three columns; anything else is a paragraph.
import { z } from 'zod'
import { TOPICS, type Block, type Topic } from './guideBasics'

export const GuideInput = z.object({
  key: z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/), title: z.string().trim().min(1).max(120), short: z.string().trim().max(300).default(''),
  cat: z.enum(['SOX', 'Controls', 'Audit']), text: z.string().max(20000).default(''), hidden: z.boolean().default(false)
})
const line = z.string().max(20000)
const BlockSchema = z.union([line, z.object({ h: line }).strict(), z.object({ list: z.array(line) }).strict(), z.object({ table: z.array(z.tuple([line, line, line])) }).strict()])
export type GuideRow = { key: string, title: string, short: string, cat: string, body: unknown, hidden: boolean, updated_at?: string | null }
/** A guide as the 2nd line sees it: where it came from, and whether the 1st line sees it. */
export type ManagedTopic = Topic & { from: 'standard' | 'edited' | 'own', hidden: boolean, updatedAt: string | null }

export function bodyToText (body: Block[]): string {
  return body.map(b => typeof b === 'string' ? b : 'h' in b ? `# ${b.h}` : 'list' in b ? b.list.map(x => `- ${x}`).join('\n') : b.table.map(r => `| ${r.join(' | ')}`).join('\n')).join('\n\n')
}
export function textToBody (text: string): Block[] {
  const out: Block[] = []; let para: string[] = []; let gap = true
  const flush = () => { if (para.length) out.push(para.join(' ')); para = [] }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const l = raw.trim()
    if (!l) { flush(); gap = true; continue }
    if (/^#+\s/.test(l)) { flush(); out.push({ h: l.replace(/^#+\s+/, '') }) }
    else if (/^[-*•]\s/.test(l)) {
      flush(); const x = l.replace(/^[-*•]\s+/, ''); const last = out[out.length - 1]
      if (!gap && last && typeof last === 'object' && 'list' in last) last.list.push(x); else out.push({ list: [x] })
    } else if (l.startsWith('|')) {
      flush(); const c = l.replace(/^\||\|$/g, '').split('|').map(x => x.trim()); const r: [string, string, string] = [c[0] ?? '', c[1] ?? '', c.slice(2).join(', ')]; const last = out[out.length - 1]
      if (!gap && last && typeof last === 'object' && 'table' in last) last.table.push(r); else out.push({ table: [r] })
    } else para.push(l)
    gap = false
  }
  flush(); return out
}
const read = (body: unknown): Block[] => { const p = z.array(BlockSchema).safeParse(body); return p.success ? p.data as Block[] : [] }

/** Every guide, with the company's changes over the standard ones. */
export function managedTopics (rows: GuideRow[]): ManagedTopic[] {
  const R = new Map(rows.map(r => [r.key, r])); const std = new Set(TOPICS.map(t => t.id))
  const cat = (c: string) => (c === 'SOX' || c === 'Audit' ? c : 'Controls') as Topic['cat']
  return [...TOPICS.map((t): ManagedTopic => { const r = R.get(t.id)
    return r ? { ...t, title: r.title, short: r.short, cat: cat(r.cat), body: read(r.body), from: 'edited', hidden: r.hidden, updatedAt: r.updated_at ?? null } : { ...t, from: 'standard', hidden: false, updatedAt: null } }),
  ...rows.filter(r => !std.has(r.key)).map((r): ManagedTopic => ({ id: r.key, title: r.title, short: r.short, cat: cat(r.cat), icon: 'book', related: [], body: read(r.body), from: 'own', hidden: r.hidden, updatedAt: r.updated_at ?? null }))]
}
/** The guides the 1st line sees. */
export const shownTopics = (rows: GuideRow[]): Topic[] => managedTopics(rows).filter(t => !t.hidden).map(({ from: _f, hidden: _h, updatedAt: _u, ...t }) => t)
/** A key for a new guide that none other uses. */
export function newKey (title: string, taken: string[]) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'guide'
  let k = base; for (let i = 2; taken.includes(k); i++) k = `${base}-${i}`
  return k
}
