'use client'
// GuideMate · The basics: short guides as cards, filtered by area, with the chosen one open beside
// them: its reading time, what is in it, the guide itself, related guides, and where to ask.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORIES, readMinutes, type Topic } from '@/lib/domain/guideBasics'

const ICON: Record<string, string> = {
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  layers: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  stack: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  scale: '<path d="M12 3v18M5 21h14M3 7h18"/><path d="m6 7-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>',
  server: '<rect x="3" y="3" width="18" height="7" rx="1.5"/><rect x="3" y="14" width="18" height="7" rx="1.5"/><path d="M7 6.5h.01M7 17.5h.01"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  mark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'
}
const I = ({ n, s = 18 }: { n: string, s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[n] ?? ICON.doc }} />
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const KEY = 'perfirma:guide-saved'

export function GuideBasics ({ orgId, topics: TOPICS }: { orgId: string, topics: Topic[] }) {
  const [cat, setCat] = useState<string>('All')
  const [sel, setSel] = useState<string>(TOPICS[0]?.id ?? '')
  const [saved, setSaved] = useState<string[]>([])
  const panel = useRef<HTMLElement>(null)
  // A link to /guide/basics#ipe opens that guide.
  useEffect(() => {
    const fromHash = () => { const h = location.hash.slice(1); if (TOPICS.some(t => t.id === h)) setSel(h) }
    fromHash(); window.addEventListener('hashchange', fromHash)
    try { setSaved(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { setSaved([]) }
    return () => window.removeEventListener('hashchange', fromHash)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => TOPICS.filter(t => cat === 'All' || (cat === 'Saved' ? saved.includes(t.id) : t.cat === cat)), [cat, saved, TOPICS])
  const t = TOPICS.find(x => x.id === sel) ?? TOPICS[0]
  if (!t) return <p className="muted">No guides here yet.</p>
  const open = (id: string) => {
    setSel(id); try { history.replaceState(null, '', '#' + id) } catch {}
    // On a narrow screen the guide is below the cards: bring it into view.
    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const toggleSave = () => setSaved(s => { const n = s.includes(t.id) ? s.filter(x => x !== t.id) : [...s, t.id]; try { localStorage.setItem(KEY, JSON.stringify(n)) } catch {} return n })
  const heads = t.body.filter((b): b is { h: string } => typeof b === 'object' && 'h' in b).map(b => b.h)
  return <div className="gbx">
    <div className="gbx-left">
      <div className="gbx-chips" role="group" aria-label="Filter the guides">
        {['All', ...CATEGORIES, ...(saved.length ? ['Saved'] : [])].map(c => <button key={c} type="button" className={'gbx-chip' + (cat === c ? ' on' : '')} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}{c === 'Saved' ? ` (${saved.length})` : ''}</button>)}
      </div>
      <ul className="gbx-cards">{shown.map(x => <li key={x.id}>
        <button type="button" className={'gbx-card' + (x.id === t.id ? ' on' : '')} aria-current={x.id === t.id ? 'true' : undefined} onClick={() => open(x.id)}>
          <span className="gbx-ct"><span className="gbx-ic"><I n={x.icon} s={20} /></span><b>{x.title}</b></span>
          <span className="gbx-cs">{x.short}</span>
          <span className="gbx-pill"><I n="clock" s={14} />{readMinutes(x)} min</span>
        </button></li>)}</ul>
      {!shown.length && <p className="muted small">No guides here yet.</p>}
    </div>
    <article ref={panel} className="gbx-panel" aria-labelledby="gbx-title">
      <header className="gbx-ph"><span className="gbx-big"><I n={t.icon} s={26} /></span>
        <div><h2 id="gbx-title">{t.title}</h2><div className="gbx-tags"><span className="gbx-pill"><I n="clock" s={14} />{readMinutes(t)} min read</span><span className="gbx-pill cat">{t.cat}</span></div></div></header>
      <div className="gbx-pb">
        <p className="gbx-lead">{t.short}</p>
        {heads.length > 0 && <><h3 className="gbx-label"><I n="doc" s={15} />In this guide</h3>
          <div className="gbx-in">{heads.map(h => <a key={h} href={`#${t.id}--${slug(h)}`} onClick={e => { e.preventDefault(); document.getElementById(`${t.id}--${slug(h)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{h}</a>)}</div></>}
        <GuideBody t={t} />
        {t.related.length > 0 && <><h3 className="gbx-label"><I n="book" s={15} />Related</h3>
          <div className="gbx-rel">{t.related.map(id => TOPICS.find(x => x.id === id)).filter((x): x is Topic => !!x).map(x => <button key={x.id} type="button" onClick={() => open(x.id)}>{x.title}</button>)}</div></>}
      </div>
      <footer className="gbx-pf"><span>Still unsure?</span>
        <span className="gbx-act"><Link className="gbx-btn" href={`/app/${orgId}/guide/ask`}><I n="chat" s={16} />Ask a question</Link>
          <button type="button" className={'gbx-btn' + (saved.includes(t.id) ? ' on' : '')} aria-pressed={saved.includes(t.id)} onClick={toggleSave}><I n="mark" s={16} />{saved.includes(t.id) ? 'Saved' : 'Save'}</button></span></footer>
    </article>
  </div>
}

export function GuideBody ({ t }: { t: Topic }) {
  return <div className="gbx-body">{t.body.map((b, i) => typeof b === 'string' ? <p key={i}>{b}</p>
    : 'h' in b ? <h4 key={i} id={`${t.id}--${slug(b.h)}`}>{b.h}</h4>
    : 'list' in b ? <ul key={i}>{b.list.map((x, j) => <li key={j}>{x}</li>)}</ul>
    : <div key={i} className="gbx-tw"><table><tbody>{b.table.map((r, j) => <tr key={j}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table></div>)}</div>
}
