// GET  the file a load came from, as it was uploaded. A load from before files were kept
//      gives a workbook of what it changed instead (added, changed, removed, by key).
import { NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, must, param, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string, id: string }> }
export const runtime = 'nodejs'

const KIND: Record<string, string> = { structure: 'Group structure', fsli_matrix: 'FSLI matrix', directory: 'Active Directory', rcm: 'RCM extract', scoping: 'Scoping' }
const CHANGE: Record<string, string> = { added: 'Added', changed: 'Changed', removed: 'Removed' }

export const GET = route(async (_req: Request, { params }: P) => {
  const { orgId, id } = await params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Loads are for those who prepare and review.')
  param(id, 'load')
  const l = must(await c.supabase.from('imports').select('id, kind, file_name, file_path, rows_in, summary, changes, created_at').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as any
  if (!l) throw new HttpError(404, 'No such load.')

  if (l.file_path) {
    const { data, error } = await c.supabase.storage.from('evidence').createSignedUrl(l.file_path, 60, { download: l.file_name || 'load.xlsx' })
    if (error || !data) throw new HttpError(404, 'The file of this load is no longer in storage.')
    return NextResponse.redirect(data.signedUrl, 302)
  }

  // Not kept: what the load changed, which the history does hold.
  const when = new Date(l.created_at).toLocaleString('en-GB', { timeZone: 'Europe/London' })
  const changes = (Array.isArray(l.changes) ? l.changes : []) as { type: string, key: string, fields?: string[] }[]
  const rows: (string | number)[][] = [
    [`${KIND[l.kind] ?? l.kind} loaded on ${when}${l.file_name ? ` from ${l.file_name}` : ''}`],
    ['The file itself was not kept for loads made before downloads were added. This lists what the load changed.'],
    [],
    ['Change', 'Record', 'Fields changed'],
    ...changes.map(x => [CHANGE[x.type] ?? x.type, x.key, (x.fields ?? []).join(', ')])
  ]
  if (!changes.length) rows.push(['', `${l.rows_in} rows were loaded; no list of changes was recorded.`, ''])
  const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 12 }, { wch: 40 }, { wch: 60 }]
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'What the load changed')
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  const name = `${(l.file_name || KIND[l.kind] || 'load').replace(/\.[^.]+$/, '')} - changes.xlsx`.replace(/[^\w .()-]/g, '_')
  return new NextResponse(new Uint8Array(buf), { headers: {
    'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store' } })
})
