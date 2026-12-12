// GET  one archived year, as an Excel workbook (a sheet for each part) or as JSON (?format=json)
import { NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, must, route } from '@/lib/api/http'
import { archiveSheets, flatRow } from '@/lib/domain/yearArchive'

type P = { params: Promise<{ orgId: string, year: string }> }
export const runtime = 'nodejs'

export const GET = route(async (req: Request, { params }: P) => {
  const { orgId, year } = await params
  const c = await orgContext(orgId)
  require_(isSteward(c), 'Year-end archives are for the second line and administrators.')
  if (!/^\d{4}$/.test(year)) throw new HttpError(404, 'No such year.')
  const a = must(await c.supabase.from('year_archives').select('fiscal_year, period_start, period_end, archived_at, counts, snapshot').eq('org_id', c.org.id).eq('fiscal_year', +year).maybeSingle()) as any
  if (!a) throw new HttpError(404, `FY${year} is not archived.`)
  const name = `${c.org.name} FY${year} archive`.replace(/[^\w .-]/g, '')
  if (new URL(req.url).searchParams.get('format') === 'json')
    return new NextResponse(JSON.stringify(a), { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="${name}.json"` } })
  const wb = XLSX.utils.book_new()
  const sheets = archiveSheets(a.snapshot ?? {})
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Fiscal year', `FY${a.fiscal_year}`], ['From', a.period_start], ['To', a.period_end], ['Archived', a.archived_at], [],
    ['Part', 'Rows'], ...sheets.map(s => [s.name, s.rows.length])]), 'About')
  const used = new Set(['About'])
  for (const s of sheets) { let n = s.name; let i = 2; while (used.has(n)) n = `${s.name.slice(0, 28)} ${i++}`; used.add(n)
    XLSX.utils.book_append_sheet(wb, s.rows.length ? XLSX.utils.json_to_sheet(s.rows.map(flatRow)) : XLSX.utils.aoa_to_sheet([['Nothing in this part.']]), n) }
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="${name}.xlsx"` } })
})
