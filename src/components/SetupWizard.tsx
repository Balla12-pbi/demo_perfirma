'use client'
// Set-up, in four steps: the company; its files, all at once; check and fix, with an assistant so nobody
// goes back to a file; invite the team. The files are read in the browser, and nothing is saved until
// the load. A change of wording is suggested here and made only when the 2nd line approves it.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/lib/ui/api'
import { KIND_LABEL, ORDER, partsOf, readPart, type Fix, type Kind, type Part, type Sheet } from '@/lib/import/bundle'
import { PARSERS, readSheets, type ImportKind, type Problem } from '@/lib/import/parse'
import { agreedTerms, findIssues, joinedUp, summaryOf, termSuggestions, type Action, type Known, type Read } from '@/lib/domain/setupCheck'
import { applyMaps, TERM_LABEL, type Field, type Maps } from '@/lib/domain/taxonomy'
import { SAMPLES, TEMPLATES, type Tab } from '@/lib/import/templates'
import { SetupAssistant } from './SetupAssistant'
import { SetupInvite } from './SetupInvite'

type Added = { id: string, file: File, sheets: Sheet[], force: Kind | null, parts: Part[], later: string | null }
type Plan = { steps: { key: string, title: string, why: string, href: string, done: boolean, count?: { done: number, of: number } }[], completed_at: string | null }
const STEPS = ['Your company', 'Your files', 'Check and fix', 'Invite your team']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MAX = 4 * 1024 * 1024
const lc = (v: string) => v.trim().toLowerCase()
const NONE: Known = { entities: [], processes: [], fslis: [], accounts: [], people: [], terms: [], controls: 0 }
const SETS: { title: string, text: string, kinds: [Kind, string][] }[] = [
  { title: 'The words you agree to use', text: 'Your agreed terms: which name is right when your files use several, such as Order to Cash or Revenue & Receivables.', kinds: [['terms', 'Business processes, FSLIs, segments and regions, with the other names each goes by · from compliance']] },
  { title: 'The documents you already have', text: 'As they come out of your tools. Perfirma checks them against the agreed terms and suggests what to change; you approve each change.',
    kinds: [['structure', 'Entities, segments, regions · from finance'], ['fsli_matrix', 'FSLIs × accounts × business processes · from finance'], ['directory', 'People, teams, managers · from HR or IT'], ['rcm', 'Controls · from your GRC tool']] }
]

async function saveBook (name: string, tabs: Tab[]) {
  const X = await import('xlsx'); const wb = X.utils.book_new()
  tabs.forEach(t => { const s = X.utils.aoa_to_sheet(t.rows); s['!cols'] = (t.rows[0] ?? []).map(h => ({ wch: Math.max(14, Math.min(40, h.length + 4)) })); X.utils.book_append_sheet(wb, s, t.name) })
  X.writeFile(wb, name)
}

/** Every file read, with its fixes made. Several RCM files are one RCM: a control in two of them is a repeat. */
function readAll (files: Added[], fixes: Record<string, Fix[]>): Read[] {
  const out: Read[] = []; const rcm: { f: Added, part: Part }[] = []
  const cells = (f: Added) => (sheet: string, row: number) => f.sheets.find(s => s.name === sheet)?.rows[row - 1] ?? []
  for (const f of files) for (const part of f.parts) {
    if (part.kind === 'rcm') rcm.push({ f, part })
    const p = readPart(part, f.sheets, fixes[f.id] ?? [])
    out.push({ file: f.id, fileName: f.file.name, kind: part.kind, rows: p.rows, errors: p.errors, warnings: p.warnings, cell: cells(f) })
  }
  if (rcm.length > 1) {
    const fixed = rcm.flatMap(({ f, part }) => f.sheets.filter(s => part.sheets.includes(s.name)).map(s => ({ f, s })))
    const all = PARSERS.rcm(fixed.map(({ f, s }) => { const mine = (fixes[f.id] ?? []).filter(x => x.sheet === s.name)
      const rows = s.rows.map((r, i) => mine.some(x => x.row === i + 1 && x.drop) ? [] : mine.filter(x => x.row === i + 1 && x.col !== undefined).reduce((n, x) => { const m = [...n]; while (m.length <= x.col!) m.push(''); m[x.col!] = x.value ?? ''; return m }, r))
      return { name: `${f.id}::${s.name}`, rows } }))
    const reads = out.filter(r => r.kind === 'rcm')
    reads.forEach((r, i) => { r.rows = i ? [] : all.rows
      const extra: Problem[] = all.errors.filter(e => e.sheet?.startsWith(r.file + '::')).map(e => ({ ...e, sheet: e.sheet!.slice(r.file.length + 2) })).filter(e => !r.errors.some(x => x.row === e.row && x.sheet === e.sheet))
      r.errors = [...r.errors, ...extra] })
  }
  return out
}

export function SetupWizard ({ orgId, isAdmin, isSteward }: { orgId: string, isAdmin: boolean, isSteward: boolean }) {
  const base = `/app/${orgId}`
  const [org, setOrg] = useState<any>(null); const [plan, setPlan] = useState<Plan | null>(null); const [known, setKnown] = useState<Known>(NONE)
  const [step, setStep] = useState<number | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState('')
  const [files, setFiles] = useState<Added[]>([]); const [fixes, setFixes] = useState<Record<string, Fix[]>>({})
  const [maps, setMaps] = useState<Maps>({}); const [later, setLater] = useState<string[]>([])
  const [decided, setDecided] = useState<Record<string, string | null>>({}); const [picks, setPicks] = useState<Record<string, string>>({})
  const [past, setPast] = useState<{ fixes: Record<string, Fix[]>, maps: Maps, later: string[] }[]>([]); const [chat, setChat] = useState(false); const [focus, setFocus] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ kind: Kind, text: string }[]>([]); const [sure, setSure] = useState(false)
  // Kinds already in when a load stopped part-way: loading again carries on from there.
  const [partial, setPartial] = useState<Kind[]>([])
  const counter = useRef(0); const top = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    const [o, p, k] = await Promise.all([api(`/api/orgs/${orgId}`), api(`/api/orgs/${orgId}/setup`), isSteward ? api<Known>(`/api/orgs/${orgId}/setup/known`) : Promise.resolve(NONE)])
    setOrg(o.org); setPlan(p); setKnown(k); return k
  }, [orgId, isSteward])
  useEffect(() => { refresh().then(k => setStep(s => s ?? (k.controls ? 4 : 1))).catch(e => { setErr(e.message); setStep(s => s ?? 1) }) }, [refresh])
  const go = (n: number) => { setStep(n); setErr(''); setSure(false); top.current?.scrollIntoView({ block: 'start' }) }
  const saveOrg = async (json: Record<string, unknown>) => { setErr(''); try { await api(`/api/orgs/${orgId}`, { method: 'PATCH', json }); setOrg((x: any) => ({ ...x, ...json })) } catch (e: any) { setErr(e.message) } }

  const add = async (list: File[]) => {
    const bad: string[] = []; const ready: Added[] = []; setBusy('Reading your files…'); setErr(''); setPartial([])
    for (const file of list) {
      if (!/\.(xlsx|xlsm|xls|csv)$/i.test(file.name)) { bad.push(`${file.name} is not an Excel workbook or a CSV file.`); continue }
      if (file.size > MAX) { bad.push(`${file.name} is over 4 MB. Split it, or save it without pictures.`); continue }
      try { const sheets = readSheets(new Uint8Array(await file.arrayBuffer())); ready.push({ id: `f${++counter.current}`, file, sheets, force: null, ...partsOf(sheets) }) } catch { bad.push(`${file.name} could not be read as a spreadsheet.`) }
    }
    // A file dropped again replaces the one with its name, and starts clean.
    setFixes(x => Object.fromEntries(Object.entries(x).filter(([id]) => !files.some(f => f.id === id && ready.some(r => r.file.name === f.file.name)))))
    setFiles(fs => [...fs.filter(f => !ready.some(r => r.file.name === f.file.name)), ...ready]); setBusy(''); if (bad.length) setErr(bad.join(' '))
  }
  const remove = (id: string) => { setFiles(fs => fs.filter(f => f.id !== id)); setFixes(({ [id]: _, ...x }) => x) }
  const retype = (id: string, v: string) => { setFixes(({ [id]: _, ...x }) => x)
    setFiles(fs => fs.map(f => f.id !== id ? f : v === 'none' ? { ...f, force: null, parts: [], later: 'left out: you chose not to load it' } : { ...f, force: v === 'auto' ? null : v as Kind, ...partsOf(f.sheets, v === 'auto' ? null : v as Kind) })) }

  const raw = useMemo(() => readAll(files, fixes), [files, fixes])
  const suggestions = useMemo(() => termSuggestions(raw, known), [raw, known])
  const key = (s: { type: string, from: string }) => `${s.type}|${lc(s.from)}`
  const all: Maps = useMemo(() => { const m: Maps = Object.fromEntries(Object.entries(maps).map(([f, w]) => [f, { ...w }]))
    for (const s of suggestions) { const to = decided[key(s)]; if (to) m[s.type] = { ...m[s.type], [s.from]: to } } return m }, [maps, suggestions, decided])
  const reads = useMemo(() => raw.map(r => ({ ...r, rows: applyMaps(r.kind, r.rows, all) })), [raw, all])
  const open = suggestions.filter(s => decided[key(s)] === undefined)
  const asked = new Set(suggestions.map(key))
  const issues = useMemo(() => findIssues(reads, known).filter(i => !later.includes(i.id) && !asked.has(i.id)), [reads, known, later, suggestions]) // eslint-disable-line react-hooks/exhaustive-deps
  const blocking = issues.filter(i => i.blocking); const ticks = useMemo(() => joinedUp(reads, known), [reads, known])
  const queue = focus ? [...issues.filter(i => i.id.startsWith(focus + '|')), ...issues.filter(i => !i.id.startsWith(focus + '|'))] : issues

  const act = (a: Action, id: string) => {
    setPast(p => [...p, { fixes, maps, later }])
    if (a.fixes) setFixes(x => { const n = { ...x }; a.fixes!.forEach(f => { n[f.file] = [...(n[f.file] ?? []), f.fix] }); return n })
    if (a.map) { const m = a.map; setMaps(x => ({ ...x, [m.field]: { ...x[m.field as Field], [m.from]: m.to } })) }
    if (a.later) setLater(x => [...x, id])
  }
  const undo = () => { const p = past[past.length - 1]; if (!p) return; setFixes(p.fixes); setMaps(p.maps); setLater(p.later); setPast(past.slice(0, -1)) }
  const talk = (file?: string) => { setFocus(file ?? null); setChat(true) }
  const load = async () => {
    if (open.length && !sure) { setSure(true); return }
    setErr(''); const done: { kind: Kind, text: string }[] = []
    try {
      const terms = agreedTerms(raw, known); const approved = suggestions.flatMap(s => { const to = decided[key(s)]; return to ? [{ type: s.type, from: s.from, to }] : [] })
      if (terms.length || approved.length) { setBusy('Keeping the agreed terms…'); await api(`/api/orgs/${orgId}/setup/terms`, { method: 'POST', json: { terms, approved } }) }
      for (const kind of ORDER) {
        const mine = files.flatMap(f => f.parts.filter(p => p.kind === kind).map(part => ({ f, part }))); if (!mine.length || partial.includes(kind)) continue
        setBusy(`Loading the ${KIND_LABEL[kind]}…`)
        for (const g of kind === 'rcm' ? [mine] : mine.map(m => [m])) {
          if (g.reduce((n, x) => n + x.f.file.size, 0) > MAX) throw new Error('Together the RCM files are over 4 MB. Put the controls in one smaller file.')
          const form = new FormData(); form.set('kind', kind); form.set('mode', 'commit'); g.forEach(x => form.append('file', x.f.file))
          form.set('plan', JSON.stringify({ files: g.map(x => ({ sheets: x.part.sheets, fixes: fixes[x.f.id] ?? [] })), maps: all }))
          await api(`/api/orgs/${orgId}/imports`, { method: 'POST', body: form })
        }
        done.push({ kind, text: summaryOf(kind, reads.filter(r => r.kind === kind).flatMap(r => r.rows)) })
      }
      setLoaded(x => [...x, ...done]); await refresh(); setFiles([]); setFixes({}); setMaps({}); setDecided({}); setPast([]); setPartial([]); setLater([]); setChat(false); go(4)
    } catch (e: any) { setLoaded(x => [...x, ...done]); setPartial(x => [...x, ...done.map(d => d.kind)]); setErr(`${e.message}${done.length ? ` Already loaded: ${done.map(d => KIND_LABEL[d.kind]).join(', ')}. Load again to carry on from there.` : ''}`) } finally { setBusy('') }
  }

  if (!isSteward) return <div className="sw"><h1>Set-up</h1><p className="lead">The 2nd line and administrators set the company up. Nothing is needed from you here.</p></div>
  if (step === null) return <div className="sw"><p className="muted">Loading…</p></div>
  const has = (k: Kind) => files.some(f => f.parts.some(p => p.kind === k))
  const was = (k: Kind) => ({ terms: known.terms.length, structure: known.entities.length, fsli_matrix: known.fslis.length, directory: known.people.length, rcm: known.controls })[k] > 0
  const kinds = [...new Set(reads.map(r => r.kind))]
  return (
    <div className="sw" ref={top}>
      <div className="sw-moderow"><ol className="sw-steps" aria-label="Set-up steps">{STEPS.map((s, i) => { const n = i + 1; return <li key={s}><button type="button" className={n === step ? 'on' : n < step ? 'done' : ''} aria-current={n === step ? 'step' : undefined} disabled={!!busy || (n === 3 && !reads.length)} onClick={() => go(n)}>{n < step ? '✓' : n} {s}</button></li> })}</ol></div>
      {err && <div className="notice bad" role="alert">{err}</div>}{busy && <div className="notice" role="status">{busy}</div>}

      {step === 1 && org && <>
        <header><h1>Let’s set up {org.name}</h1><p className="lead">Tell us about the company, then add your files: all of them at once. Perfirma works out what each file is, checks how they join up, and loads them in the right order. No financial data: no balances, no transactions.</p></header>
        <div className="sw-cols">
          <section className="card stack sw-grow"><h2>Your company</h2>
            <label className="field">Company name<input key={org.name} defaultValue={org.name} disabled={!isAdmin} maxLength={120} onBlur={e => { const v = e.target.value.trim(); if (v.length > 1 && v !== org.name) saveOrg({ name: v }) }} /></label>
            <label className="field">Financial year ends<select value={org.fiscal_year_end_month ?? 12} disabled={!isAdmin} onChange={e => saveOrg({ fiscal_year_end_month: Number(e.target.value) })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
            <fieldset className="sw-radios"><legend>Who approves changes</legend>{([['enforced', 'A second person approves', 'Recommended. Whoever prepares a change never approves it: segregation of duties.'], ['single_admin', 'I do it all, for a pilot', 'One administrator. Self-approvals are marked as such, and you can switch later.']] as const).map(([v, t, d]) =>
              <label key={v} className={org.sod_mode === v ? 'on' : ''}><input type="radio" name="sod" checked={org.sod_mode === v} disabled={!isAdmin} onChange={() => saveOrg({ sod_mode: v })} /><span><b>{t}</b><span>{d}</span></span></label>)}</fieldset>
            <p className="small muted">{isAdmin ? 'You can change all of this later, in Settings.' : 'An administrator can change these.'}</p>
            <div><button type="button" className="btn primary" onClick={() => go(2)}>Continue to your files →</button></div>
          </section>
          <section className="card stack sw-side"><h2>What to have ready</h2>
            {SETS.map((s, i) => <div key={s.title} className="sw-set"><b>{i + 1}. {s.title}</b><p>{s.text}</p><ul>{s.kinds.map(([k, d]) => <li key={k}><b>{KIND_LABEL[k]}</b><span>{d}</span></li>)}</ul></div>)}
            <div className="row"><button type="button" className="btn sm" onClick={() => saveBook('Perfirma set-up templates.xlsx', TEMPLATES)}>Download the templates</button></div>
            <p className="small muted">Missing one? Add what you have now and the rest later. Without agreed terms, Perfirma finds names that mean the same and asks which to use.</p>
          </section>
        </div>
      </>}

      {step === 2 && <>
        <header><h1>Add your files, all at once</h1><p className="lead">Drop several files, or one workbook with a tab each. Perfirma reads the headings and works out what each one is. Nothing is saved until you check and load.</p></header>
        <div className="sw-cols">
          <div className="stack sw-grow">
            <Drop busy={!!busy} onFiles={add} />
            <div className="row small"><span className="muted">Want to see how it works first?</span><button type="button" className="oc-lnk" onClick={async () => { for (const s of SAMPLES) await saveBook(s.file, s.tabs) }}>Download five sample files</button></div>
            {files.map(f => <FileCard key={f.id} f={f} reads={raw.filter(r => r.file === f.id)} onType={v => retype(f.id, v)} onRemove={() => remove(f.id)} onFix={() => { go(3); talk(f.id) }} />)}
          </div>
          <aside className="card stack sw-side">
            {SETS.map(s => <div key={s.title}><h3>{s.title}</h3><ul className="sw-ticks">{s.kinds.map(([k]) => <li key={k} className={has(k) ? 'yes' : was(k) ? 'was' : ''}><i aria-hidden="true">{has(k) || was(k) ? '✓' : '○'}</i><span>{KIND_LABEL[k]}</span><em>{has(k) ? files.filter(f => f.parts.some(p => p.kind === k)).map(f => f.file.name).join(', ') : was(k) ? 'Loaded already' : k === 'terms' ? 'Optional' : 'To add'}</em></li>)}</ul></div>)}
            {known.controls > 0 && has('rcm') && <p className="notice warn small">Controls are loaded already. This RCM replaces that list: a control that is not in it will be marked as removed.</p>}
            <button type="button" className="btn primary" disabled={!reads.length || !!busy} onClick={() => go(3)}>Check {reads.length ? `my file${files.length === 1 ? '' : 's'}` : 'the files'} →</button>
            <button type="button" className="oc-lnk" onClick={() => go(4)}>Skip for now</button>
          </aside>
        </div>
      </>}

      {step === 3 && <>
        <header><h1>How your files join up</h1><p className="lead">Each file was checked on its own, against your agreed terms and against the others. Put things right here: you don’t need to go back to your files. Nothing is saved yet.</p></header>
        <div className="sw-cols">
          <div className="stack sw-grow">
            <div className="sw-nums">{kinds.map(k => <div key={k} className="card"><span>{KIND_LABEL[k]}</span><b>{summaryOf(k, reads.filter(r => r.kind === k).flatMap(r => r.rows))}</b></div>)}</div>
            {suggestions.length > 0 && <section className="card stack"><div className="sw-head"><div><h2>Agreed terms: changes to approve</h2><p className="small muted">Your files use other words than the agreed ones. Nothing changes until you, as the 2nd line, approve it.</p></div>
              {open.some(s => s.to) && <button type="button" className="btn sm" onClick={() => setDecided(d => ({ ...d, ...Object.fromEntries(open.filter(s => picks[key(s)] ?? s.to).map(s => [key(s), picks[key(s)] ?? s.to])) }))}>Approve all {open.filter(s => picks[key(s)] ?? s.to).length}</button>}</div>
              <div className="table-wrap"><table><thead><tr><th>In your files</th><th>Change to</th><th>Why</th><th></th></tr></thead><tbody>{suggestions.map(s => { const k = key(s); const d = decided[k]; const to = picks[k] ?? s.to ?? ''
                return <tr key={k}><td><b>{s.from}</b><div className="small muted">{TERM_LABEL[s.type]} · {s.uses} use{s.uses === 1 ? '' : 's'} in {s.where.join(', ')}</div></td>
                  <td>{d === undefined ? <select aria-label={`Change ${s.from} to`} value={to} onChange={e => setPicks(p => ({ ...p, [k]: e.target.value }))}><option value="">Choose…</option>{[...new Set([...(s.to ? [s.to] : []), ...s.choices])].filter(c => lc(c) !== lc(s.from)).map(c => <option key={c}>{c}</option>)}</select> : d ? <b>{d}</b> : <span className="muted">Kept as it is</span>}</td>
                  <td className="small">{s.why}</td>
                  <td>{d === undefined ? <span className="sw-acts"><button type="button" className="btn sm primary" disabled={!to} onClick={() => setDecided(x => ({ ...x, [k]: to }))}>Approve</button><button type="button" className="btn sm" onClick={() => setDecided(x => ({ ...x, [k]: null }))}>Keep as it is</button></span>
                    : <span className="sw-acts"><span className={'badge ' + (d ? 'approved' : 'draft')}>{d ? 'Approved' : 'Kept'}</span><button type="button" className="oc-lnk" onClick={() => setDecided(({ [k]: _, ...x }) => x)}>Change</button></span>}</td></tr> })}</tbody></table></div></section>}
            {chat ? <SetupAssistant issues={queue} onAct={act} onUndo={past.length ? undo : undefined} onClose={() => setChat(false)} />
              : <section className="card stack"><div className="sw-head"><h2>{issues.length ? `To put right · ${issues.length}` : 'Nothing to put right'}</h2>{issues.length > 0 && <button type="button" className="btn primary sm" onClick={() => talk()}>Fix with the assistant</button>}</div>
                {issues.length > 0 ? <ul className="sw-issues">{issues.slice(0, 8).map(i => <li key={i.id}><span className={'badge ' + (i.blocking ? 'blocking' : 'warning')}>{i.blocking ? 'Needed' : 'Can wait'}</span><span><b>{i.title}</b><span className="small muted">{i.where}</span></span></li>)}{issues.length > 8 && <li className="small muted">and {issues.length - 8} more</li>}</ul> : <p className="muted">{later.length ? `${later.length} left for later.` : 'Every file reads cleanly.'}</p>}</section>}
            {ticks.length > 0 && <section className="card"><h2>Joined up</h2><ul className="sw-ticks">{ticks.map(t => <li key={t} className="yes"><i aria-hidden="true">✓</i><span>{t}</span></li>)}</ul></section>}
          </div>
          <aside className="card stack sw-side"><h2>Ready to load</h2>
            <ol className="sw-load">{ORDER.filter(k => kinds.includes(k)).map(k => <li key={k}><b>{KIND_LABEL[k as ImportKind]}</b> · {partial.includes(k) ? 'loaded' : summaryOf(k, reads.filter(r => r.kind === k).flatMap(r => r.rows))}</li>)}</ol>
            {sure && open.length > 0 && <p className="notice warn small">{open.length} change{open.length === 1 ? '' : 's'} of wording {open.length === 1 ? 'is' : 'are'} not approved yet. Those words load as they are in the files.</p>}
            {blocking.length ? <><p className="notice bad small">{blocking.length} thing{blocking.length === 1 ? '' : 's'} to fix first.</p><button type="button" className="btn primary" onClick={() => talk()}>Fix with the assistant</button></>
              : <button type="button" className="btn primary" disabled={!!busy || !ORDER.some(k => kinds.includes(k))} onClick={load}>{busy || (sure && open.length ? 'Load anyway →' : 'Load →')}</button>}
            <p className="small muted">{issues.length && !blocking.length ? 'What is left doesn’t stop the load. ' : ''}Every load can be undone from Master data.</p>
            <button type="button" className="oc-lnk" onClick={() => go(2)}>← Back to your files</button>
          </aside>
        </div>
      </>}

      {step === 4 && <>
        {loaded.length > 0 && <div className="notice good"><b>{org?.name}’s files are in.</b> {loaded.map(l => l.text).join(' · ')}.</div>}
        <header><h1>Invite your team</h1><p className="lead">Found in your files, so you don’t have to type anyone in. See exactly what each person will receive before anything is sent.</p></header>
        {known.controls ? <SetupInvite orgId={orgId} company={org?.name ?? ''} /> : <div className="card stack"><p>There is nobody to invite yet: the people come from the directory and the RCM.</p><div><button type="button" className="btn primary" onClick={() => go(2)}>Add your files</button></div></div>}
        {plan && <section className="card stack"><div className="sw-head"><div><h2>What comes next, centre by centre</h2><p className="small muted">Each centre’s own register goes in when you reach it, and fills in what the RCM left blank.</p></div>
          {isAdmin && (plan.completed_at ? <span className="badge approved">Set-up finished</span> : <button type="button" className="btn sm" onClick={async () => { try { await api(`/api/orgs/${orgId}/setup`, { method: 'POST', json: { complete: true } }); await refresh() } catch (e: any) { setErr(e.message) } }}>Mark set-up finished</button>)}</div>
          <ul className="sw-next">{plan.steps.filter(s => !['structure', 'matrix', 'directory', 'rcm'].includes(s.key)).map(s => <li key={s.key} className={s.done ? 'done' : ''}><i aria-hidden="true">{s.done ? '✓' : '○'}</i><span><Link href={s.href}><b>{s.title}</b></Link><span className="small muted">{s.why}{s.count?.of ? ` ${s.count.done} of ${s.count.of} done.` : ''}</span></span></li>)}</ul>
          <div><Link className="btn primary" href={base}>Go to my home →</Link></div></section>}
      </>}
    </div>
  )
}

function Drop ({ onFiles, busy }: { onFiles: (f: File[]) => void, busy: boolean }) {
  const [over, setOver] = useState(false)
  return <label className={'sw-drop' + (over ? ' over' : '')} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]) }}>
    <input type="file" multiple disabled={busy} accept=".xlsx,.xlsm,.xls,.csv" onChange={e => { onFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
    <b>Drop your files here, or <u>choose them</u></b><span>Excel or CSV · up to 4 MB each · as many as you like</span></label>
}

function FileCard ({ f, reads, onType, onRemove, onFix }: { f: Added, reads: Read[], onType: (v: string) => void, onRemove: () => void, onFix: () => void }) {
  const n = reads.reduce((x, r) => x + r.errors.length, 0); const w = reads.reduce((x, r) => x + r.warnings.filter(p => p.code === 'missing' || (p.code === 'blank' && (p.cols?.owner !== undefined || p.cols?.frequency !== undefined))).length, 0)
  const tone = !f.parts.length ? 'off' : n ? 'bad' : w ? 'warn' : 'good'
  return <div className={'card sw-file ' + tone}><i aria-hidden="true">{{ off: '?', bad: '!', warn: '!', good: '✓' }[tone]}</i>
    <div className="sw-fmain"><b>{f.file.name}</b><span className="small">{f.parts.length ? reads.map(r => `${KIND_LABEL[r.kind]}: ${r.rows.length ? summaryOf(r.kind, r.rows) : 'no rows'}`).join(' · ') : f.later ? `Not for set-up. It looks like ${f.later}.` : 'Perfirma can’t tell what this is. Choose below, or take it out.'}</span>
      {(n > 0 || w > 0) && <span className="sw-ffix"><span>{n ? `${n} to fix before loading` : `${w} to look at`}</span><button type="button" className="btn sm" onClick={onFix}>Fix it with the assistant</button></span>}</div>
    <select aria-label={`What ${f.file.name} is`} value={f.force ?? (f.parts.length ? 'auto' : f.later?.startsWith('left out') ? 'none' : '')} onChange={e => onType(e.target.value)}>
      {!f.parts.length && !f.later?.startsWith('left out') && <option value="" disabled>Choose what it is</option>}<option value="auto">{f.parts.length && !f.force ? [...new Set(f.parts.map(p => KIND_LABEL[p.kind]))].join(' + ') : 'Let Perfirma decide'}</option>{(Object.keys(KIND_LABEL) as Kind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}<option value="none">Don’t load it</option></select>
    <button type="button" className="oc-lnk" onClick={onRemove} aria-label={`Remove ${f.file.name}`}>Remove</button></div>
}
