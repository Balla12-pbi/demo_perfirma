'use client'
// Upload the filing (10-K, 10-Q, 20-F or annual report) and the FSLIs as filed are read from its balance
// sheet and income statement, by rule. The file is read here in the browser and is not uploaded; the
// second line ticks what to add, and sees what the matrix has that the filing does not.
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import { readFiling, type Filing, type Read } from '@/lib/import/filedFslis'

const FILINGS: [Filing, string][] = [['10-K', '10-K'], ['10-Q', '10-Q'], ['20-F', '20-F'], ['annual_report', 'Annual report']]
const STATEMENT = { balance_sheet: 'Balance sheet', income: 'Income statement' } as const

export function FiledFslisUpload ({ orgId }: { orgId: string }) {
  const router = useRouter()
  const [read, setRead] = useState<Read | null>(null); const [file, setFile] = useState('')
  const [filing, setFiling] = useState<Filing>('annual_report'); const [names, setNames] = useState<string[]>([]); const [on, setOn] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')

  async function pick (f: File | undefined) {
    if (!f) return
    setErr(''); setMsg(''); setRead(null); setFile(f.name); setBusy('Reading ' + f.name + '…')
    try {
      const buf = await f.arrayBuffer(); const n = f.name.toLowerCase()
      const ctx: { matrix: string[], filed: string[] } = await api(`/api/orgs/${orgId}/filed-fslis`)
      const t = await import('@/lib/ui/filingText')
      const src = n.endsWith('.pdf') ? { text: (await t.pdfLines(buf)).join('\n') }
        : n.endsWith('.docx') ? { text: t.docxLines(buf).join('\n') }
        : /\.(xlsx|xlsm|xls|csv)$/.test(n) ? { rows: t.sheetRows(buf) }
        : /\.(txt|md)$/.test(n) ? { text: new TextDecoder().decode(buf) } : null
      if (!src) throw new Error('Upload the filing as a PDF or Word file, or a spreadsheet that lists the FSLIs.')
      const r = readFiling(src, ctx.matrix, ctx.filed)
      if (!r.found.length) throw new Error(ctx.filed.length
        ? 'Nothing new was found: every line item found is already in the list.'
        : 'No balance sheet or income statement was found in it. If it is a scan, it has no text to read: use a copy with text, or type the FSLIs in below.')
      setRead(r); setFiling(r.filing); setNames(r.found.map(x => x.name))
      setOn(new Set(r.found.flatMap((x, i) => x.total ? [] : [i])))
    } catch (e: any) { setErr(e.message || 'That file could not be read.') } finally { setBusy('') }
  }

  async function add () {
    const pickd = names.filter((_, i) => on.has(i)).map(s => s.trim()).filter(Boolean)
    setBusy('Adding…'); setErr('')
    try {
      const r: { added: number, skipped: number } = await api(`/api/orgs/${orgId}/filed-fslis`, { method: 'POST', json: { filing, names: pickd } })
      setMsg(`${r.added} FSLI${r.added === 1 ? '' : 's'} as filed added${r.skipped ? `, ${r.skipped} already there` : ''}.`); setRead(null)
      router.refresh()
    } catch (e: any) { setErr(e.message) } finally { setBusy('') }
  }

  const toggle = (i: number) => setOn(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n })
  const groups = read ? (['balance_sheet', 'income', null] as const).map(s => ({ s, rows: read.found.map((x, i) => ({ x, i })).filter(r => r.x.statement === s) })).filter(g => g.rows.length) : []

  return (
    <section className="card stack" style={{ marginBottom: 14 }}>
      <div><h3 style={{ margin: 0 }}>Read them from the filing</h3>
        <p className="small muted" style={{ margin: '4px 0 0' }}>Upload the 10-K, 10-Q, 20-F or annual report (PDF or Word), or a spreadsheet that lists them. The line items of the balance sheet and income statement are found and checked against the FSLI matrix. The file is read in your browser and is not uploaded.</p></div>
      <div className="row">
        <label className="btn">{file && read ? 'Choose another file' : 'Choose the filing'}
          <input type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} /></label>
        {busy && <span className="small muted">{busy}</span>}
      </div>
      {err && <div className="notice bad">{err}</div>}
      {msg && <div className="notice">{msg}</div>}
      {read && <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
          <span className="small">Found <b>{read.found.length}</b> line items in {file}{read.from === 'list' ? ' (a list)' : ''}. Untick any that are not FSLIs; totals and subtotals start unticked. Each name can be corrected.</span>
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><span>Filing</span>
            <select value={filing} onChange={e => setFiling(e.target.value as Filing)}>{FILINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        {groups.map(g => <div key={String(g.s)}>
          {g.s && <div className="small" style={{ fontWeight: 600, margin: '6px 0' }}>{STATEMENT[g.s]}</div>}
          <div className="table-wrap"><table><thead><tr><th style={{ width: 30 }} /><th>FSLI as filed</th><th>In the matrix as</th></tr></thead>
            <tbody>{g.rows.map(({ x, i }) => <tr key={i} style={on.has(i) ? undefined : { opacity: 0.55 }}>
              <td><input type="checkbox" checked={on.has(i)} onChange={() => toggle(i)} aria-label={`Add ${names[i]}`} /></td>
              <td><input value={names[i]} onChange={e => setNames(n => n.map((v, j) => j === i ? e.target.value : v))} style={{ width: '100%' }} aria-label="FSLI as filed" />
                {x.total && <span className="small muted"> total</span>}</td>
              <td className="small">{x.total ? '' : x.matrix ?? <span style={{ color: 'var(--warn, #9a6700)' }}>Not in the matrix</span>}</td>
            </tr>)}</tbody></table></div>
        </div>)}
        {read.notFiled.length > 0 && <div className="notice warn small">In the matrix but not found in the filing: {read.notFiled.join(', ')}.</div>}
        <div className="row">
          <button className="btn primary" disabled={!!busy || !on.size} onClick={add}>Add {on.size} FSLI{on.size === 1 ? '' : 's'} as filed</button>
          <button className="btn" disabled={!!busy} onClick={() => setRead(null)}>Cancel</button>
        </div>
      </div>}
    </section>)
}
