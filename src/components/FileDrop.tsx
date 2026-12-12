'use client'
// Adding a file: choose it, hide anything sensitive (images: draw boxes over it;
// other files: confirm there is nothing to hide), then it goes to the company's
// private storage. A marked-up image is saved again from the browser, which also
// drops its hidden data (camera, place, software).
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ACCEPT, canRedact, checkFile, storagePath } from '@/lib/domain/files'
import { COMMON_LABELS, findingLabel, scanText, suggestBoxes, type Finding, type Word } from '@/lib/domain/redact'
import { api } from '@/lib/ui/api'

export type Uploaded = { path: string, name: string, size: number, mime: string, cleared: true }
type Box = { x: number, y: number, w: number, h: number }

export function FileDrop ({ orgId, folder, label = 'Add a file', onUploaded }: { orgId: string, folder: string, label?: string, onUploaded: (f: Uploaded) => Promise<void> | void }) {
  const [file, setFile] = useState<File | null>(null); const [cleared, setCleared] = useState(false); const [boxes, setBoxes] = useState<Box[]>([])
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const input = useRef<HTMLInputElement>(null)
  // A document with text is checked automatically, in this browser, before it goes up.
  const [scan, setScan] = useState<null | 'reading' | 'unreadable' | Finding[]>(null)
  const reset = () => { setFile(null); setCleared(false); setBoxes([]); setScan(null); if (input.current) input.current.value = '' }

  function choose (f: File | undefined) {
    setErr(''); setBoxes([]); setCleared(false)
    if (!f) return setFile(null)
    const why = checkFile(f); if (why) { setErr(why); setFile(null); return }
    setFile(f); setScan(null)
    if (!canRedact(f.type)) { setScan('reading'); readText(f).then(async t => setScan(t == null ? 'unreadable' : scanText(t, await heldNames(orgId)))).catch(() => setScan('unreadable')) }
  }

  async function upload () {
    if (!file) return
    setBusy(true); setErr('')
    try {
      // An image is always redrawn: the boxes are burnt in, and nothing hidden in the file survives.
      const blob = canRedact(file.type) ? await redraw(file, boxes) : file
      const mime = canRedact(file.type) ? 'image/png' : file.type
      const name = canRedact(file.type) ? file.name.replace(/\.[^.]+$/, '') + '.png' : file.name
      const path = storagePath(orgId, folder, name, crypto.randomUUID())
      const { error } = await createClient().storage.from('evidence').upload(path, blob, { contentType: mime, upsert: false })
      if (error) throw new Error(error.message.includes('row-level') ? 'You do not have permission to add files here.' : `The upload failed: ${error.message}`)
      await onUploaded({ path, name, size: blob.size, mime, cleared: true })
      reset()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <label className="field small">{label}<input ref={input} type="file" accept={Object.keys(ACCEPT).join(',')} disabled={busy} onChange={e => choose(e.target.files?.[0])} /></label>
      {file && canRedact(file.type) && <Suggest orgId={orgId} file={file} onBoxes={b => setBoxes([...boxes, ...b])} />}
      {file && canRedact(file.type) && <Redact file={file} boxes={boxes} setBoxes={setBoxes} />}
      {file && !canRedact(file.type) && scan && <div className={'notice small ' + (Array.isArray(scan) ? (scan.length ? 'warn' : 'good') : '')} role="status">
        {scan === 'reading' ? 'Checking the file for sensitive data…'
          : scan === 'unreadable' ? 'This type of file cannot be checked automatically. Look through it yourself before adding it.'
          : scan.length ? <><b>Checked automatically: this file may hold sensitive data.</b> Found {scan.map(findingLabel).join(', ')} (for example {scan.flatMap(x => x.examples).slice(0, 3).join(', ')}). Remove what is not needed for the control, then add the file again.</>
          : <><b>Checked automatically:</b> no email addresses, bank or card details, ID numbers or names of people the company holds were found.</>}</div>}
      {file && <label className="row small" style={{ alignItems: 'flex-start', gap: 8 }}><input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={cleared} onChange={e => setCleared(e.target.checked)} />
        <span>{canRedact(file.type) ? 'I have covered names, account numbers, amounts and anything else sensitive that is not needed.' : (Array.isArray(scan) && scan.length ? 'I have checked what was found and it is needed for the control.' : 'This file holds no sensitive data that is not needed.') + ' (Only images can be marked up here; edit other files before adding them.)'}</span></label>}
      {file && <div className="row"><button type="button" className="btn sm primary" disabled={busy || !cleared} onClick={upload}>{busy ? 'Uploading…' : 'Upload'}</button><button type="button" className="btn sm" disabled={busy} onClick={reset}>Cancel</button></div>}
      {err && <div className="notice bad small">{err}</div>}
    </div>)
}

// A document's text, read in this browser: plain text as it is, a Word file unpacked. Null when it cannot be read here (a PDF, a spreadsheet).
async function readText (f: File): Promise<string | null> {
  const n = f.name.toLowerCase()
  if (/\.(txt|md|csv|vtt|srt)$/.test(n)) return f.text()
  if (!n.endsWith('.docx')) return null
  const XLSX = await import('xlsx')
  const zip = XLSX.CFB.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' })
  const entry = XLSX.CFB.find(zip, '/word/document.xml')
  if (!entry?.content) return null
  const xml = new TextDecoder().decode(entry.content as Uint8Array)
  return xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
}

// Names the company holds, to look for on screens: people and entities.
let held: Promise<string[]> | null = null
const heldNames = (orgId: string) => held ??= Promise.all(['people', 'entities'].map(k => api(`/api/orgs/${orgId}/r/${k}?limit=500`).then(d => d.rows as any[]).catch(() => [])))
  .then(([people, entities]) => [...people.map(p => p.full_name), ...entities.flatMap(e => [e.name])].filter(Boolean))

/** Read the image's words in this browser, and suggest boxes. The image is not sent anywhere for this. */
export function Suggest ({ orgId, file, onBoxes }: { orgId: string, file: File, onBoxes: (b: Box[]) => void }) {
  const [mode, setMode] = useState<'sensitive' | 'keep_labels'>('sensitive'); const [state, setState] = useState(''); const [busy, setBusy] = useState(false)
  async function run () {
    setBusy(true); setState('Reading the text in the image…')
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('eng')
      const { data } = await worker.recognize(file, {}, { blocks: true })
      await worker.terminate()
      const words: Word[] = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))).filter(w => w.confidence > 30).map(w => ({ text: w.text, ...w.bbox }))
      const found = suggestBoxes(words, { mode, names: mode === 'sensitive' ? await heldNames(orgId) : [], keep: COMMON_LABELS })
      onBoxes(found.map(({ x, y, w, h }) => ({ x, y, w, h })))
      setState(found.length ? `${found.length} boxes suggested from ${words.length} words. Check them, add any missed, and undo any not needed.` : `Nothing found among ${words.length} words. Check the image yourself.`)
    } catch (e: any) { setState(`Suggestions are not available: ${e.message ?? 'the reader did not load'}. Cover the image by hand.`) } finally { setBusy(false) }
  }
  return <div className="row small"><select aria-label="What to suggest" value={mode} onChange={e => setMode(e.target.value as any)} style={{ width: 'auto' }} disabled={busy}>
    <option value="sensitive">Suggest: names, emails, bank and card details, amounts, IDs, web addresses</option><option value="keep_labels">Suggest: cover everything except labels and headers</option></select>
    <button type="button" className="btn sm" disabled={busy} onClick={run}>{busy ? 'Reading…' : 'Suggest boxes'}</button>{state && <span className="muted">{state}</span>}</div>
}

/** Draw boxes over what must not be kept. */
function Redact ({ file, boxes, setBoxes, look = 'black' }: { file: File, boxes: Box[], setBoxes: (b: Box[]) => void, look?: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null); const [img, setImg] = useState<HTMLImageElement | null>(null); const start = useRef<{ x: number, y: number } | null>(null); const [live, setLive] = useState<Box | null>(null)
  useEffect(() => { const url = URL.createObjectURL(file); const i = new Image(); i.onload = () => setImg(i); i.src = url; return () => URL.revokeObjectURL(url) }, [file])
  useEffect(() => {
    const cv = canvas.current; if (!cv || !img) return
    cv.width = img.naturalWidth; cv.height = img.naturalHeight
    const ctx = cv.getContext('2d')!; ctx.drawImage(img, 0, 0)
    cover(ctx, img, boxes, look)
    if (live) { ctx.strokeStyle = '#B42318'; ctx.lineWidth = Math.max(2, img.naturalWidth / 400); ctx.strokeRect(live.x, live.y, live.w, live.h) }
  }, [img, boxes, live, look])
  const at = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); const s = canvas.current!.width / r.width; return { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s } }
  const box = (a: { x: number, y: number }, b: { x: number, y: number }): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) })
  return <div className="stack" style={{ gap: 6 }}>
    <span className="small muted">Drag over anything sensitive to {look === 'blur' ? 'blur it' : 'cover it in black'}. The {look === 'blur' ? 'blurred' : 'covered'} parts are removed from the file, not just hidden.</span>
    <canvas ref={canvas} className="redact" aria-label="Image to mark up" style={{ touchAction: 'none' }}
      onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); start.current = at(e) }}
      onPointerMove={e => { if (start.current) setLive(box(start.current, at(e))) }}
      onPointerUp={e => { if (start.current) { const b = box(start.current, at(e)); if (b.w > 3 && b.h > 3) setBoxes([...boxes, b]) } start.current = null; setLive(null) }} />
    <div className="row small">{boxes.length} {look === 'blur' ? 'blurred' : 'covered'}{boxes.length > 0 && <button type="button" className="btn sm" onClick={() => setBoxes(boxes.slice(0, -1))}>Undo the last</button>}</div>
  </div>
}

async function redraw (file: File, boxes: Box[], look: Look = 'black'): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error('That image could not be read.')); i.src = url })
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight
    const ctx = cv.getContext('2d')!; ctx.drawImage(img, 0, 0)
    cover(ctx, img, boxes, look)
    return await new Promise<Blob>((ok, fail) => cv.toBlob(b => b ? ok(b) : fail(new Error('That image could not be saved.')), 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}

type Look = 'black' | 'blur'
/** Cover each box: in black, or blurred so the shape of the screen still reads. Blurring is
 *  coarse pixels first, then softened: the text underneath cannot be read back. */
function cover (ctx: CanvasRenderingContext2D, img: HTMLImageElement, boxes: Box[], look: Look) {
  for (const b of boxes) {
    const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), w = Math.ceil(b.w), h = Math.ceil(b.h)
    if (w < 1 || h < 1) continue
    if (look === 'black') { ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h); continue }
    const block = Math.max(6, Math.round(Math.min(w, h) / 2.5))
    const small = document.createElement('canvas'); small.width = Math.max(1, Math.ceil(w / block)); small.height = Math.max(1, Math.ceil(h / block))
    small.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, small.width, small.height)
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
    ctx.imageSmoothingEnabled = true; ctx.filter = `blur(${Math.max(3, block / 2)}px)`
    ctx.drawImage(small, 0, 0, small.width, small.height, x - block, y - block, w + 2 * block, h + 2 * block)
    ctx.restore(); ctx.filter = 'none'
  }
}

/** The image, scaled down for the AI to read, as base64 JPEG, with the scale back to the original. */
async function forAi (file: File): Promise<{ data: string, w: number, h: number }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error('That image could not be read.')); i.src = url })
    const k = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight))
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k)
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
    return { data: cv.toDataURL('image/jpeg', 0.9).split(',')[1], w: img.naturalWidth, h: img.naturalHeight }
  } finally { URL.revokeObjectURL(url) }
}

/**
 * An example of good evidence for a workflow step: choose a screenshot, let AI (or the
 * in-browser reader) find what is sensitive, check and adjust the blurred areas, then save.
 * Only the blurred copy leaves the browser for storage; the AI sees the image to find the
 * boxes and keeps nothing.
 */
export function EvidenceShot ({ orgId, controlId, stepNo, ai, onSaved }: { orgId: string, controlId: string, stepNo: number, ai: boolean, onSaved: (url: string) => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null); const [boxes, setBoxes] = useState<Box[]>([]); const [cleared, setCleared] = useState(false)
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const input = useRef<HTMLInputElement>(null)
  const reset = () => { setFile(null); setBoxes([]); setCleared(false); setNote(''); if (input.current) input.current.value = '' }
  function choose (f: File | undefined) {
    setErr(''); setNote(''); setBoxes([]); setCleared(false)
    if (!f) return setFile(null)
    if (!canRedact(f.type)) { setErr('Choose an image: PNG, JPEG or WebP.'); setFile(null); return }
    const why = checkFile(f); if (why) { setErr(why); setFile(null); return }
    setFile(f)
  }
  async function findWithAi () {
    if (!file) return
    setBusy(true); setErr(''); setNote('Claude is reading the image…')
    try {
      const img = await forAi(file)
      const r = await api(`/api/orgs/${orgId}/ai-redact`, { method: 'POST', json: { image: img.data, mime: 'image/jpeg' } })
      const found: Box[] = r.boxes.map((b: any) => ({ x: b.x / 1000 * img.w - 3, y: b.y / 1000 * img.h - 3, w: b.w / 1000 * img.w + 6, h: b.h / 1000 * img.h + 6 }))
      setBoxes(prev => [...prev, ...found])
      setNote(found.length ? `AI blurred ${found.length} ${found.length === 1 ? 'detail' : 'details'}: ${[...new Set(r.boxes.map((b: any) => b.what))].slice(0, 6).join(', ')}. Check every one, drag over anything missed, and undo any not needed.` : 'AI found nothing sensitive. Check the image yourself before saving.')
    } catch (e: any) { setNote(''); setErr(e.message) } finally { setBusy(false) }
  }
  async function save () {
    if (!file) return
    setBusy(true); setErr('')
    try {
      const blob = await redraw(file, boxes, 'blur')
      const name = file.name.replace(/\.[^.]+$/, '') + '-blurred.png'
      const path = storagePath(orgId, `documents/${controlId}`, name, crypto.randomUUID())
      const { error } = await createClient().storage.from('evidence').upload(path, blob, { contentType: 'image/png', upsert: false })
      if (error) throw new Error(error.message.includes('row-level') ? 'You do not have permission to add files here.' : `The upload failed: ${error.message}`)
      await api(`/api/orgs/${orgId}/workflows/${controlId}/documents`, { method: 'POST', json: { kind: 'other', title: `Evidence example, step ${stepNo}`, file: { path, name, size: blob.size, mime: 'image/png', cleared: true } } })
      await onSaved(`${window.location.origin}/api/orgs/${orgId}/files?inline=1&path=${encodeURIComponent(path)}`)
      reset()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <div className="stack evshot" style={{ gap: 8 }}>
    <label className="field small">Add a screenshot of good evidence<input ref={input} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => choose(e.target.files?.[0])} /></label>
    {file && <div className="row" style={{ gap: 8 }}>
      {ai && <button type="button" className="btn sm primary" disabled={busy} onClick={findWithAi}>✦ Blur sensitive details with AI</button>}
      <Suggest orgId={orgId} file={file} onBoxes={b => setBoxes(prev => [...prev, ...b])} />
    </div>}
    {file && !ai && <p className="small muted" style={{ margin: 0 }}>Blurring with AI is available when an administrator switches AI on under Settings. Meanwhile, suggest boxes or drag over what to blur.</p>}
    {note && <div className="notice small" role="status">{note}</div>}
    {file && <Redact file={file} boxes={boxes} setBoxes={setBoxes} look="blur" />}
    {file && <label className="row small" style={{ alignItems: 'flex-start', gap: 8 }}><input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={cleared} onChange={e => setCleared(e.target.checked)} />
      <span>I have checked the blurred image: no names, IDs, bank details or anything else sensitive can be read.</span></label>}
    {file && <div className="row"><button type="button" className="btn sm primary" disabled={busy || !cleared} onClick={save}>{busy ? 'Saving…' : 'Save as the evidence example'}</button><button type="button" className="btn sm" disabled={busy} onClick={reset}>Cancel</button></div>}
    {err && <div className="notice bad small">{err}</div>}
  </div>
}
