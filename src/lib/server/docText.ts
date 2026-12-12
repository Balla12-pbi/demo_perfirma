// What a stored document says, for drafting steps from it: plain text files as they
// are, Word files unpacked to their paragraphs, PDFs passed on whole (only AI reads them).
import * as XLSX from 'xlsx'
import type { SupabaseClient } from '@supabase/supabase-js'

export type DocSource = { text: string } | { pdf: string } | { none: string }

const TEXT = /\.(txt|md|csv|vtt|srt)$/i
const MAX_PDF = 24 * 1024 * 1024

const entities = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')

/** The paragraphs of a .docx; numbered and bulleted ones start with "- " so they read as steps. */
export function docxText (buf: Buffer): string {
  const zip = XLSX.CFB.read(buf, { type: 'buffer' })
  const entry = XLSX.CFB.find(zip, '/word/document.xml')
  if (!entry?.content) return ''
  const xml = Buffer.from(entry.content as Uint8Array).toString('utf8')
  return xml.split(/<\/w:p>/).map(p => {
    const t = entities(p.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, '')).trim()
    return t && /<w:numPr[\s/>]/.test(p) ? `- ${t}` : t
  }).filter(Boolean).join('\n')
}

/**
 * A .docx as simple markdown, so its structure can be read: headings as "#", "##"; numbered lists as
 * "1."; bullets as "-"; bold as **…**; each table row as "| a | b |". Used to fill a workflow from a procedure.
 */
export function docxMarkdown (buf: Buffer): string {
  const zip = XLSX.CFB.read(buf, { type: 'buffer' })
  const read = (n: string) => { const e = XLSX.CFB.find(zip, n); return e?.content ? Buffer.from(e.content as Uint8Array).toString('utf8') : '' }
  const xml = read('/word/document.xml'); if (!xml) return ''
  // Which lists are numbered: numId → abstractNumId → its first level's format.
  const numbering = read('/word/numbering.xml'); const fmt: Record<string, string> = {}; const absFmt: Record<string, string> = {}
  for (const m of numbering.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[\s\S]*?<w:numFmt w:val="(\w+)"/g)) absFmt[m[1]] = m[2]
  for (const m of numbering.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>[\s\S]*?<w:abstractNumId w:val="(\d+)"/g)) fmt[m[1]] = absFmt[m[2]] ?? 'bullet'
  // Heading styles by id: built-in Heading1… and Title, or any style with an outline level.
  const styles = read('/word/styles.xml'); const level: Record<string, number> = { Title: 1 }
  for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const o = /<w:outlineLvl w:val="(\d)"/.exec(m[2]); if (o) level[m[1]] = Number(o[1]) + 1
    const h = /^heading(\d)$/i.exec(m[1]); if (h) level[m[1]] = Number(h[1])
  }
  const runs = (p: string) => [...p.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)].map(r => {
    const t = entities(r[1].replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, ' ').replace(/<w:rPr>[\s\S]*?<\/w:rPr>/, '').replace(/<[^>]+>/g, ''))
    const bold = /<w:b\/>|<w:b w:val="(1|true)"\/>/.test(r[1].match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? '')
    return bold && t.trim() ? `**${t}**` : t
  }).join('').replace(/\*\*\*\*/g, '').trim()
  const para = (p: string) => {
    const t = runs(p); if (!t) return ''
    const style = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1]; const lv = style ? level[style] : undefined
    if (lv) return '#'.repeat(Math.min(lv, 3)) + ' ' + t.replace(/\*\*/g, '')
    const num = /<w:numPr>[\s\S]*?<w:numId w:val="(\d+)"/.exec(p)?.[1]
    if (num) return (fmt[num] && fmt[num] !== 'bullet' ? '1. ' : '- ') + t
    return t
  }
  const out: string[] = []
  // Tables first become one line per row; the paragraphs around them stay in order.
  for (const part of xml.split(/(<w:tbl>[\s\S]*?<\/w:tbl>)/)) {
    if (part.startsWith('<w:tbl>')) {
      for (const row of part.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) ?? []) out.push('| ' + (row.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) ?? []).map(c => (c.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? []).map(runs).join(' ').replace(/\*\*/g, '').replace(/\|/g, '/')).join(' | ') + ' |')
    } else for (const p of part.match(/<w:p\b[\s\S]*?<\/w:p>|<w:p\/>/g) ?? []) { const t = para(p); if (t) out.push(t) }
  }
  return out.join('\n')
}

export async function documentSource (supabase: SupabaseClient, path: string, name?: string | null, markdown = false): Promise<DocSource> {
  const file = (name || path).toLowerCase()
  const kind = TEXT.test(file) ? 'text' : file.endsWith('.docx') ? 'docx' : file.endsWith('.pdf') ? 'pdf' : null
  if (!kind) return { none: 'Steps can be drafted from a PDF, a Word file or a text file. For anything else, paste its text under “Link or text”.' }
  const { data, error } = await supabase.storage.from('evidence').download(path)
  if (error || !data) return { none: 'That file could not be read from storage.' }
  const buf = Buffer.from(await data.arrayBuffer())
  if (kind === 'text') return { text: buf.toString('utf8') }
  if (kind === 'docx') {
    try { const text = markdown ? docxMarkdown(buf) : docxText(buf); return text.trim() ? { text } : { none: 'No text was found in that Word file.' } } catch { return { none: 'That Word file could not be opened.' } }
  }
  if (buf.length > MAX_PDF) return { none: 'That PDF is too large to draft from. Keep the pages about this control and upload it again.' }
  return { pdf: buf.toString('base64') }
}
