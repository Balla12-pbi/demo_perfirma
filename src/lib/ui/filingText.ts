// The text of a filing, read in the browser so a large PDF never has to be uploaded: a PDF line by line
// as it reads on the page, a Word file's paragraphs and table rows, a spreadsheet's rows.
import * as XLSX from 'xlsx'

/** A PDF's lines: pieces of text at the same height are one line, left to right. */
export async function pdfLines (data: ArrayBuffer, maxPages = 500): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist')
  // Read on this page, not in a separate worker: pdf.js uses the worker module when it is loaded like this.
  if (!(globalThis as any).pdfjsWorker) (globalThis as any).pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.min.mjs')
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise
  const out: string[] = []
  try {
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n)
      const { items } = await page.getTextContent()
      const rows = new Map<number, { x: number, s: string }[]>()
      for (const it of items as any[]) {
        if (!it.str?.trim()) continue
        const y = Math.round(it.transform[5] / 2) * 2
        const row = rows.get(y) ?? []; row.push({ x: it.transform[4], s: it.str }); rows.set(y, row)
      }
      for (const y of [...rows.keys()].sort((a, b) => b - a)) out.push(rows.get(y)!.sort((a, b) => a.x - b.x).map(p => p.s.trim()).join(' ').replace(/\s+/g, ' ').trim())
      page.cleanup()
    }
  } finally { await doc.destroy() }
  return out
}

const entities = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')
const textOf = (xml: string) => entities(xml.replace(/<w:tab\/>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()

/** A Word file's lines: each paragraph, and each table row with its cells side by side. */
export function docxLines (data: ArrayBuffer): string[] {
  const zip = XLSX.CFB.read(new Uint8Array(data), { type: 'array' })
  const entry = XLSX.CFB.find(zip, '/word/document.xml')
  if (!entry?.content) return []
  let xml = new TextDecoder().decode(entry.content as Uint8Array)
  xml = xml.replace(/<w:tr\b[\s\S]*?<\/w:tr>/g, tr => `<w:p><w:t>${tr.split(/<\/w:tc>/).map(textOf).filter(Boolean).join(' ').replace(/</g, '&lt;')}</w:t></w:p>`)
  return xml.split(/<\/w:p>/).map(textOf).filter(Boolean)
}

/** A spreadsheet's rows, every tab after the other. */
export function sheetRows (data: ArrayBuffer): string[][] {
  const wb = XLSX.read(new Uint8Array(data), { type: 'array' })
  return wb.SheetNames.filter(n => !/^read ?me$/i.test(n.trim())).flatMap(n => XLSX.utils.sheet_to_json<string[]>(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(r => r.map(c => String(c ?? ''))))
}
