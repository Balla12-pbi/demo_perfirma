'use client'
// GuideMate's training, kept by the 2nd line: every guide the 1st line reads, its words to edit with how
// they will look beside them, guides to add, and ones to hide. Saved guides show to the 1st line at once.
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { GuideBody } from './GuideBasics'
import { CATEGORIES, readMinutes, type Topic } from '@/lib/domain/guideBasics'
import { bodyToText, newKey, textToBody, type ManagedTopic } from '@/lib/domain/guideTopics'

type Draft = { key: string, isNew: boolean, title: string, short: string, cat: Topic['cat'], text: string, hidden: boolean }
const FROM: Record<ManagedTopic['from'], string> = { standard: 'Standard', edited: 'Edited by you', own: 'Your own' }
const open = (t: ManagedTopic): Draft => ({ key: t.id, isNew: false, title: t.title, short: t.short, cat: t.cat, text: bodyToText(t.body), hidden: t.hidden })
const blank = (title = '', text = ''): Draft => ({ key: '', isNew: true, title, short: '', cat: 'Controls', text, hidden: false })

/** `start`: a new guide begun from an answered consultation. */
export function GuideTraining ({ orgId, topics, ready, start }: { orgId: string, topics: ManagedTopic[], ready: boolean, start: { title: string, text: string } | null }) {
  const router = useRouter()
  const [d, setD] = useState<Draft>(() => start ? blank(start.title, start.text) : topics[0] ? open(topics[0]) : blank())
  const [was, setWas] = useState(() => JSON.stringify(start ? null : d)); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  const t = topics.find(x => x.id === d.key); const dirty = JSON.stringify(d) !== was
  const body = useMemo(() => textToBody(d.text), [d.text])
  const show = (n: Draft) => { if (dirty && !window.confirm('Leave without saving your changes?')) return; setD(n); setWas(JSON.stringify(n)); setMsg(''); setErr('') }
  const set = (p: Partial<Draft>) => { setD({ ...d, ...p }); setMsg('') }
  const run = async (f: () => Promise<unknown>, done: string, after?: () => void) => { setBusy(true); setErr(''); setMsg(''); try { await f(); setMsg(done); after?.(); router.refresh() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  const save = (hidden = d.hidden) => { const key = d.isNew ? newKey(d.title, topics.map(x => x.id)) : d.key; const n = { ...d, key, isNew: false, hidden }
    return run(() => api(`/api/orgs/${orgId}/guide-topics`, { method: 'PUT', json: { key, title: d.title, short: d.short, cat: d.cat, text: d.text, hidden } }), hidden ? 'Hidden from the 1st line.' : 'Saved. The 1st line sees it now.', () => { setD(n); setWas(JSON.stringify(n)) }) }
  const drop = () => { const own = t?.from === 'own'
    if (!window.confirm(own ? `Delete “${d.title}”? The 1st line will no longer see it.` : `Put “${d.title}” back to the standard wording? Your wording will be lost.`)) return
    run(() => api(`/api/orgs/${orgId}/guide-topics?key=${encodeURIComponent(d.key)}`, { method: 'DELETE' }), own ? 'Deleted.' : 'Back to the standard wording.', () => { const n = blank(); setD(n); setWas(JSON.stringify(n)) }) }
  return <div className="gt">
    <div className="gt-list"><button type="button" className="btn primary" onClick={() => show(blank())}>+ Add a guide</button>
      <ul>{topics.map(x => <li key={x.id}><button type="button" aria-pressed={x.id === d.key && !d.isNew} onClick={() => show(open(x))}><b>{x.title}</b><span className="small muted">{x.cat} · {readMinutes(x)} min · {FROM[x.from]}</span>{x.hidden && <span className="su-tag later">Hidden</span>}</button></li>)}</ul></div>
    <section className="card stack gt-edit" aria-label={d.isNew ? 'A new guide' : d.title}>
      {!ready && <div className="notice warn">You can read the guides, but not save changes yet. An administrator needs to run the database update <b>0032_guide_topics.sql</b> first.</div>}
      <div className="gt-top"><h2>{d.isNew ? 'A new guide' : 'Edit this guide'}</h2>{t?.updatedAt && <span className="small muted">Changed {new Date(t.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}</div>
      <div className="gt-fields"><label className="field">Title<input value={d.title} maxLength={120} onChange={e => set({ title: e.target.value })} placeholder="For example: Closing a reconciliation late" /></label>
        <label className="field">Where it goes<select value={d.cat} onChange={e => set({ cat: e.target.value as Topic['cat'] })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="field wide">In one line<input value={d.short} maxLength={300} onChange={e => set({ short: e.target.value })} /></label></div>
      <div className="gt-two"><label className="field">The guide<textarea rows={20} value={d.text} onChange={e => set({ text: e.target.value })} /><span className="small muted">Start a line with # for a heading, - for a bullet, or | for a table row.</span></label>
        <div className="gt-prev"><span className="small muted">How the 1st line sees it</span><h3>{d.title || 'Title'}</h3>{d.short && <p>{d.short}</p>}<GuideBody t={{ id: 'preview', title: d.title, short: d.short, cat: d.cat, icon: 'book', related: [], body }} /></div></div>
      {err && <div className="notice bad">{err}</div>}{msg && <div className="notice" aria-live="polite">{msg}</div>}
      <div className="row"><button type="button" className="btn primary" disabled={busy || !ready || !d.title.trim() || !body.length || (!dirty && !d.isNew)} onClick={() => save()}>{busy ? 'Saving…' : 'Save'}</button>
        {!d.isNew && <button type="button" className="btn" disabled={busy || !ready} onClick={() => save(!d.hidden)}>{d.hidden ? 'Show to the 1st line' : 'Hide from the 1st line'}</button>}
        {t && t.from !== 'standard' && <button type="button" className="btn" disabled={busy || !ready} onClick={drop}>{t.from === 'own' ? 'Delete' : 'Back to the standard wording'}</button>}</div>
    </section>
  </div>
}
