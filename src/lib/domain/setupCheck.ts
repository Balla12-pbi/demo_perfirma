// Set-up's checks: each file on its own, and the files against each other and what is already loaded.
// Every problem comes with the ways to put it right here, which the assistant offers one at a time, so
// nobody goes back to the file. Pure, so it can be tested without a page.
import type { Fix, Kind } from '@/lib/import/bundle'
import { KIND_LABEL } from '@/lib/import/bundle'
import type { Problem, DirectoryRow, MatrixRow, RcmRow, StructureRow } from '@/lib/import/parse'
import { alike, likelyPerson, suggestTerms, usesOf, type Field, type Maps, type Person, type Suggestion, type Term, type TermType } from './taxonomy'

export type Action = { fixes?: { file: string, fix: Fix }[], map?: { field: Field, from: string, to: string }, later?: true }
export type Option = { label: string, sub?: string, action: Action }
export type Issue = { id: string, blocking: boolean, title: string, ask: string, where: string, options: Option[]
  /** What may be typed instead, and what typing it does. */
  input?: { placeholder: string, list?: string[], make: (v: string) => Action } }
export type Read = { file: string, fileName: string, kind: Kind, rows: any[], errors: Problem[], warnings: Problem[], cell: (sheet: string, row: number) => string[] }
/** What is loaded already, from an earlier visit. */
export type Known = { entities: { code: string, name: string }[], processes: { name: string, code: string | null }[], fslis: string[], accounts: string[], people: Person[], terms: Term[], controls: number }

const lc = (v: string | null | undefined) => (v ?? '').trim().toLowerCase()
const FREQ = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Semi-annual', 'Annual', 'Continuous', 'When it happens']
const LATER: Option = { label: 'Leave it for now', sub: 'It loads as it is, and you can put it right in Perfirma later', action: { later: true } }

export function allRows<T> (reads: Read[], kind: Kind): T[] { return reads.filter(r => r.kind === kind).flatMap(r => r.rows) as T[] }

/** The agreed terms, from a file just added, else those agreed before. */
export function agreedTerms (reads: Read[], known: Known): Term[] { const now = allRows<Term>(reads, 'terms'); return now.length ? now : known.terms }

/** Where the files use other words than the agreed ones. `reads` are as read: before any change is made. */
export function termSuggestions (reads: Read[], known: Known): Suggestion[] {
  const s = allRows<StructureRow>(reads, 'structure'), m = allRows<MatrixRow>(reads, 'fsli_matrix'), c = allRows<RcmRow>(reads, 'rcm')
  const found: { type: TermType, value: string | null, where: string }[] = []
  // Each word of the matrix once: a process is on many of its lines.
  const once = (vs: (string | null)[]) => [...new Map(vs.filter(Boolean).map(v => [lc(v), v])).values()]
  // A control that gives the process's code means the process.
  const codes = new Set([...m.map(x => lc(x.process_code)), ...known.processes.map(x => lc(x.code))].filter(Boolean))
  found.push(...s.flatMap(x => [{ type: 'segment' as const, value: x.segment, where: 'Group structure' }, { type: 'region' as const, value: x.region, where: 'Group structure' }]))
  found.push(...once(m.map(x => x.process)).map(value => ({ type: 'process' as const, value, where: 'FSLI matrix' })), ...once(m.map(x => x.fsli)).map(value => ({ type: 'fsli' as const, value, where: 'FSLI matrix' })))
  if (!m.length) found.push(...known.processes.map(x => ({ type: 'process' as const, value: x.name, where: 'FSLI matrix' })))
  found.push(...c.flatMap(x => [{ type: 'process' as const, value: x.process && codes.has(lc(x.process)) ? null : x.process, where: 'RCM' }, { type: 'segment' as const, value: x.segment, where: 'RCM' },
    ...x.fslis.map(value => ({ type: 'fsli' as const, value, where: 'RCM' }))]))
  return suggestTerms(agreedTerms(reads, known), usesOf(found))
}

/** Everything to put right, worst first. `reads` are with the fixes and the approved changes made. */
export function findIssues (reads: Read[], known: Known): Issue[] {
  const out: Issue[] = []
  for (const r of reads) {
    const at = (p: Problem) => `${r.fileName}${p.sheet ? ` · ${p.sheet}` : ''}${p.row ? ` · row ${p.row}` : ''}`
    const peek = (p: Problem) => p.sheet && p.row ? r.cell(p.sheet, p.row).filter(Boolean).slice(0, 4).map(x => x.slice(0, 60)).join(' · ') : ''
    const fix = (p: Problem, f: Omit<Fix, 'sheet' | 'row'>): Action => ({ fixes: (p.rows ?? []).map(row => ({ file: r.file, fix: { sheet: p.sheet!, row, ...f } })) })
    const left = (p: Problem, sub?: string): Option => ({ label: `Leave row ${p.rows![0]} out`, sub, action: fix(p, { drop: true }) })
    const typed = (p: Problem) => ({ placeholder: `Type the ${p.what}`, make: (v: string) => fix(p, { col: p.col, value: v }) })
    const id = (p: Problem) => [r.file, r.kind, p.sheet, p.code, p.row ?? '', p.what ?? '', (p.rows ?? []).join(',')].join('|')
    for (const p of r.errors) {
      if (p.sheet && p.rows?.length && p.code === 'choose') out.push({ id: id(p), blocking: true, where: at(p), title: p.message, ask: `${p.message} Which is right? I’ll change every row it is on.`,
        options: p.choices!.map(c => ({ label: c, action: fix(p, { col: p.col, value: c }) })) })
      else if (p.sheet && p.rows?.length && p.code) out.push({ id: id(p), blocking: true, where: at(p), title: p.message, ask: `${p.message}${peek(p) ? ` The row reads: ${peek(p)}.` : ''} ${p.code === 'duplicate' ? `Give this one its own ${p.what}, or leave the row out.` : `What is its ${p.what}?`}`,
        options: [left(p)], ...(p.col !== undefined ? { input: typed(p) } : {}) })
      else out.push({ id: id(p) + p.message, blocking: true, where: at(p), title: p.message, ask: `${p.message} Go back to your files and change what this file is, or take it out.`, options: [] })
    }
    // Rows with no ID are said one by one; blanks are asked once for each column.
    for (const p of r.warnings.filter(p => p.code === 'missing')) out.push({ id: id(p), blocking: false, where: at(p), title: p.message, ask: `Row ${p.row} looks like a control but has no control ID. It reads: ${peek(p)}. Type its ID to load it, or leave it out.`,
      options: [left(p)], input: typed(p) })
    const blank = r.warnings.filter(p => p.code === 'blank' && p.cols)
    for (const [f, name] of [['frequency', 'how often it runs'], ['owner', 'owner']] as const) {
      const ps = blank.filter(p => p.cols![f] !== undefined); if (!ps.length) continue
      const set = (v: string): Action => ({ fixes: ps.map(p => ({ file: r.file, fix: { sheet: p.sheet!, row: p.row!, col: p.cols![f], value: v } })) })
      const n = ps.length; const refs = ps.slice(0, 6).map(p => p.what).join(', ') + (n > 6 ? ` and ${n - 6} more` : '')
      out.push({ id: `${r.file}|blank|${f}`, blocking: false, where: r.fileName, title: `${n} control${n === 1 ? '' : 's'} without ${f === 'frequency' ? 'a frequency' : 'an owner'}`,
        ask: `${refs} ${n === 1 ? 'doesn’t' : 'don’t'} say ${f === 'frequency' ? name : `who the ${name} is`}. ${n === 1 ? 'What should it be?' : 'Shall I give them all the same, or leave them for later?'}`,
        options: [...(f === 'frequency' ? FREQ.map(v => ({ label: v, action: set(v) })) : []), LATER],
        ...(f === 'owner' ? { input: { placeholder: 'Type the owner’s name or email', make: set } } : {}) })
    }
  }

  // Across the files: the RCM against the rest.
  const rcm = allRows<RcmRow>(reads, 'rcm')
  if (!rcm.length) return sort(out)
  const people: Person[] = [...allRows<DirectoryRow>(reads, 'directory'), ...known.people]
  const ents = [...allRows<StructureRow>(reads, 'structure'), ...known.entities]
  const matrix = allRows<MatrixRow>(reads, 'fsli_matrix')
  const fslis = [...matrix.map(x => x.fsli), ...known.fslis]
  const procs = [...matrix.flatMap(x => x.process ? [{ name: x.process, code: x.process_code }] : []), ...known.processes, ...agreedTerms(reads, known).filter(t => t.type === 'process').map(t => ({ name: t.term, code: null }))]
  const count = (vs: string[]) => { const m = new Map<string, { v: string, n: number }>(); vs.forEach(v => { const x = m.get(lc(v)); if (x) x.n++; else m.set(lc(v), { v, n: 1 }) }); return [...m.values()] }
  const ctl = (n: number) => `${n} control${n === 1 ? '' : 's'}`
  const match = (field: Field, v: string, n: number, what: string, list: string, choices: { label: string, to: string }[], top: { label: string, to: string } | null, all: { label: string, to: string }[]) =>
    out.push({ id: `${field}|${lc(v)}`, blocking: false, where: `RCM × ${list}`, title: `${what} “${v}” is not in the ${list}`,
      ask: `“${v}” is on ${ctl(n)} in the RCM, but not in the ${list}. ${top ? `I think it is ${top.label}. Is that right?` : 'Which should it be?'}`,
      options: [...(top ? [{ label: `Yes, ${top.label}`, action: { map: { field, from: v, to: top.to } } }] : []), ...choices.filter(c => c.to !== top?.to).map(c => ({ label: c.label, action: { map: { field, from: v, to: c.to } } })), LATER],
      input: { placeholder: field === 'person' ? 'Or type a name from the directory' : 'Or type the right one', list: all.map(a => a.label),
        make: t => { const k = lc(t); const hit = all.find(a => lc(a.label) === k || lc(a.to) === k) ?? one(all.filter(a => k.length > 2 && lc(a.label).includes(k))); return hit ? { map: { field, from: v, to: hit.to } } : {} } } })
  if (people.length) {
    const known_ = (v: string) => people.some(p => [p.email, p.employee_id, p.full_name].some(x => lc(x) === lc(v)))
    // Held by name where only one person has it, so the record reads well; else by email or ID.
    const named = new Map<string, number>(); for (const id of new Set(people.map(p => p.employee_id))) { const k = lc(people.find(p => p.employee_id === id)!.full_name); named.set(k, (named.get(k) ?? 0) + 1) }
    const ref = (p: Person) => named.get(lc(p.full_name)) === 1 ? p.full_name : p.email ?? p.employee_id
    const all = [...new Map(people.map(p => [p.employee_id, { label: p.full_name + (p.team ? ` · ${p.team}` : ''), to: ref(p) }])).values()]
    const names = rcm.flatMap(x => [...new Set([x.owner, ...x.preparers.map(p => p.name), ...x.reviewers.map(p => p.name)].filter((v): v is string => !!v && !/^multiple$/i.test(v)))])
    for (const { v, n } of count(names)) { if (known_(v)) continue; const p = likelyPerson(v, people)
      match('person', v, n, '', 'directory', [], p ? { label: p.full_name + (p.team ? ` in ${p.team}` : ''), to: ref(p) } : null, all) }
  }
  if (ents.length) for (const { v, n } of count(rcm.flatMap(x => x.entities))) { if (ents.some(e => lc(e.code) === lc(v) || lc(e.name) === lc(v))) continue
    const near = closest(v, ents.map(e => e.name)); match('entity', v, n, 'Entity', 'group structure', [], near ? { label: near, to: near } : null, ents.map(e => ({ label: e.name, to: e.name }))) }
  if (fslis.length) for (const { v, n } of count(rcm.flatMap(x => x.fslis))) { if (fslis.some(f => lc(f) === lc(v))) continue
    const near = closest(v, fslis); match('fsli', v, n, 'FSLI', 'FSLI matrix', [], near ? { label: near, to: near } : null, uniq(fslis).map(f => ({ label: f, to: f }))) }
  if (procs.length) for (const { v, n } of count(rcm.map(x => x.process).filter((x): x is string => !!x))) { if (procs.some(p => lc(p.name) === lc(v) || lc(p.code) === lc(v))) continue
    match('process', v, n, 'Process', 'FSLI matrix', uniq(procs.map(p => p.name)).slice(0, 6).map(x => ({ label: x, to: x })), null, uniq(procs.map(p => p.name)).map(x => ({ label: x, to: x }))) }
  return sort(out)
}
const uniq = (vs: string[]) => [...new Map(vs.map(v => [lc(v), v])).values()]
const one = <T>(xs: T[]) => xs.length === 1 ? xs[0] : undefined
const closest = (v: string, list: string[]) => uniq(list).map(x => ({ x, n: alike(v, x) })).filter(y => y.n >= 0.5).sort((a, b) => b.n - a.n)[0]?.x ?? null
const sort = (xs: Issue[]) => [...xs].map(x => ({ ...x, title: x.title.trim() })).sort((a, b) => Number(b.blocking) - Number(a.blocking))

/** What already joins up, to say so. */
export function joinedUp (reads: Read[], known: Known): string[] {
  const rcm = allRows<RcmRow>(reads, 'rcm'); const out: string[] = []
  const matrix = allRows<MatrixRow>(reads, 'fsli_matrix'); const people = [...allRows<DirectoryRow>(reads, 'directory'), ...known.people]; const ents = [...allRows<StructureRow>(reads, 'structure'), ...known.entities]
  const every = (vs: (string | null)[], ok: string[]) => { const s = new Set(ok.map(lc)); return vs.length > 0 && vs.every(v => !v || s.has(lc(v))) }
  if (rcm.length && (matrix.length || known.processes.length) && every(rcm.map(x => x.process), [...matrix.flatMap(x => [x.process ?? '', x.process_code ?? '']), ...known.processes.flatMap(x => [x.name, x.code ?? ''])])) out.push('Every control’s business process is in the FSLI matrix')
  if (rcm.length && people.length && every(rcm.map(x => x.owner), people.flatMap(p => [p.full_name, p.email ?? '', p.employee_id]))) out.push('Every control owner is in the directory')
  if (rcm.some(x => x.entities.length) && ents.length && every(rcm.flatMap(x => x.entities), ents.flatMap(e => [e.code, e.name]))) out.push('Every entity in the RCM is in the group structure')
  const accts = [...matrix.map(x => x.account_number ?? ''), ...known.accounts]
  if (rcm.some(x => x.accounts.length) && accts.some(Boolean) && every(rcm.flatMap(x => x.accounts), accts)) out.push('Every account in the RCM is in the chart of accounts')
  return out
}

/** What a typed answer means for the problem in hand. Nothing here is AI: it takes an option, or the value typed. */
export function answer (text: string, issue: Issue): { action: Action, said: string } | null {
  const t = text.trim(); const k = lc(t); if (!t) return null
  const pick = (o: Option) => ({ action: o.action, said: o.label })
  const exact = issue.options.find(o => lc(o.label) === k); if (exact) return pick(exact)
  if (/^\d$/.test(k) && issue.options[Number(k) - 1] && !issue.input) return pick(issue.options[Number(k) - 1])
  const out = issue.options.find(o => o.action.fixes?.some(f => f.fix.drop)); if (out && /^(leave|skip|drop|remove|delete|take)\b.*\bout\b|^(drop|remove|delete|skip)( it| the row| row \d+)?$/.test(k)) return pick(out)
  const later = issue.options.find(o => o.action.later); if (later && /^(later|skip|leave|not now|next|don'?t know|no idea|ignore)\b/.test(k)) return pick(later)
  if (/^(yes|y|yep|ok|okay|correct|that'?s right|right)$/.test(k)) { const yes = issue.options.find(o => /^yes/i.test(o.label)); return yes ? pick(yes) : null }
  if (/^(no|nope|n|wrong)$/.test(k)) return null
  if (issue.input) { const a = issue.input.make(t); if (a.fixes?.length || a.map) return { action: a, said: t }; return null }
  const near = issue.options.filter(o => lc(o.label).includes(k)); return near.length === 1 ? pick(near[0]) : null
}

export const summaryOf = (kind: Kind, rows: any[]): string => {
  const n = (v: number, w: string, ws = w + 's') => `${v} ${v === 1 ? w : ws}`; const d = (f: (x: any) => unknown) => new Set(rows.map(f).filter(Boolean)).size
  if (kind === 'structure') return [n(d(x => x.code), 'entity', 'entities'), d(x => x.segment) && n(d(x => x.segment), 'segment'), d(x => x.region) && n(d(x => x.region), 'region')].filter(Boolean).join(', ')
  if (kind === 'fsli_matrix') return [n(d(x => x.fsli), 'FSLI'), d(x => x.account_number) && n(d(x => x.account_number), 'account'), d(x => x.process) && n(d(x => x.process), 'business process', 'business processes')].filter(Boolean).join(', ')
  if (kind === 'directory') { const gone = rows.filter(x => !x.active).length; return n(rows.length, 'person', 'people') + (gone ? `, ${gone} who ${gone === 1 ? 'has' : 'have'} left` : '') }
  if (kind === 'rcm') return n(rows.length, 'control')
  return n(rows.length, 'agreed term')
}
export { KIND_LABEL }
export type { Maps }
