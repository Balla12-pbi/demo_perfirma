// GET   the import history
// POST  multipart: kind (structure | fsli_matrix | directory | rcm | scoping), mode (preview | commit), file, fy (scoping)
//
// Set-up loads several files at once. It sends a plan beside the file: the tabs to read, the fixes its
// assistant made to the rows, and the wording and matches the 2nd line approved (with the agreed terms
// they came from). An RCM spread over several files arrives as several files, and is one load.
//
// A preview reads and checks the file and says what would change; nothing is
// saved. A commit saves it, unless the file has blocking errors.
import { z } from 'zod'
import { fiscalYear, isSteward, orgContext, require_, requireCentre } from '@/lib/api/context'
import { FiscalYear, HttpError, must, ok, route } from '@/lib/api/http'
import { allRows, loadHistory } from '@/lib/api/queries'
import { replaceScope } from '@/lib/api/scope'
import { commit, preview, rcmReview } from '@/lib/import/commit'
import { PARSERS, readSheets, type ImportKind, type RcmRow } from '@/lib/import/parse'
import { parseScoping, resolveScoping } from '@/lib/import/scoping'
import { applyFixes, type Sheet } from '@/lib/import/bundle'
import { applyMaps, type Maps } from '@/lib/domain/taxonomy'
import { removable, snapshot } from '@/lib/import/undo'
import { storagePath } from '@/lib/domain/files'

type P = { params: Promise<{ orgId: string }> }
const MAX = 10 * 1024 * 1024
export const runtime = 'nodejs'
export const maxDuration = 60

const Words = z.record(z.string().max(300), z.string().trim().min(1).max(300))
const Plan = z.object({
  files: z.array(z.object({ sheets: z.array(z.string().max(200)).max(100), fixes: z.array(z.object({ sheet: z.string().max(200), row: z.number().int().min(1).max(50_000), drop: z.boolean().optional(),
    col: z.number().int().min(0).max(500).optional(), value: z.string().max(2000).optional() })).max(5000) })).min(1).max(20),
  maps: z.object({ process: Words, fsli: Words, segment: Words, region: Words, person: Words, entity: Words }).partial().default({})
})

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  // Whether each load still has its copy is all the list needs; the copy itself stays on the server.
  const loads = await loadHistory(c, 'id, kind, file_name, rows_in, summary, created_at, created_by, undone_at, undone_by, file_path', 200)
  return ok({ imports: loads.map(r => { const v = removable(r, loads); const { undo, file_path, ...rest } = r
    return { ...rest, has_file: !!file_path, removable: isSteward(c) && v.ok, exact: v.ok ? v.exact : undefined, why_not: v.ok ? undefined : v.why } }) })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Master data and scope are loaded by the second line or an administrator.')
  if (Number(req.headers.get('content-length') ?? 0) > MAX + 64 * 1024) throw new HttpError(413, 'The file is over 10 MB.')
  const form = await req.formData()
  const { kind, mode, fy } = z.object({
    kind: z.enum(['structure', 'fsli_matrix', 'directory', 'rcm', 'scoping']), mode: z.enum(['preview', 'commit']),
    fy: FiscalYear.optional()
  }).parse({ kind: form.get('kind'), mode: form.get('mode') ?? 'preview', fy: form.get('fy') ?? undefined })
  const files = form.getAll('file')
  if (!files.length || !files.every((f): f is File => f instanceof File)) throw new HttpError(400, 'Attach the file.')
  if (files.reduce((n, f) => n + f.size, 0) > MAX) throw new HttpError(413, 'The file is over 10 MB.')
  if (!files.every(f => /\.(xlsx|xlsm|xls|csv)$/i.test(f.name))) throw new HttpError(400, 'Upload an Excel workbook or a CSV file.')
  const file = files[0]
  let plan: z.infer<typeof Plan> | null = null
  if (form.has('plan')) { try { plan = Plan.parse(JSON.parse(String(form.get('plan')))) } catch { throw new HttpError(400, 'The fixes sent with the file could not be read.') } }
  if (files.length > 1 && (kind !== 'rcm' || plan?.files.length !== files.length)) throw new HttpError(400, 'Load one file at a time.')

  let sheets: Sheet[] = []
  try { for (const [i, f] of files.entries()) { const read = readSheets(new Uint8Array(await f.arrayBuffer())); const p = plan?.files[i]
    sheets.push(...(p ? applyFixes(read.filter(s => p.sheets.includes(s.name)), p.fixes) : read)) } } catch { throw new HttpError(400, 'The file could not be read as a spreadsheet.') }

  if (kind === 'scoping') return scoping(c, sheets, mode, fy ?? fiscalYear(c.org.fiscal_year_end_month), file.name, file)

  const parsed = PARSERS[kind as ImportKind](sheets)
  const maps: Maps = plan?.maps ?? {}
  if (plan) parsed.rows = applyMaps(kind, parsed.rows, maps) as typeof parsed.rows
  const changes = parsed.rows.length ? await preview(c, kind as ImportKind, parsed.rows) : []
  const review = kind === 'rcm' && parsed.rows.length ? await rcmReview(c, parsed.rows as RcmRow[], parsed.reportRows ?? []) : null
  const result = { kind, sheet: parsed.sheet, rows: parsed.rows.length, errors: parsed.errors.slice(0, 200), warnings: [...(review?.warnings ?? []), ...parsed.warnings].slice(0, 200), it: review?.it.summary ?? null,
    changes: { added: changes.filter(x => x.type === 'added').length, changed: changes.filter(x => x.type === 'changed').length,
      removed: changes.filter(x => x.type === 'removed').length, sample: changes.slice(0, 50) } }
  if (mode === 'preview') return ok(result)

  if (parsed.errors.length) throw new HttpError(400, 'Fix the blocking errors in the file before loading it.', result)
  if (!parsed.rows.length) throw new HttpError(400, 'The file has no rows to load.', result)
  // The load says which wording was changed and who approved it: the user, who is second line.
  const fixed = plan?.files.reduce((n, f) => n + f.fixes.length, 0) ?? 0
  const saved = await commit(c, kind as ImportKind, parsed.rows, files.map(f => f.name).join(' + ').slice(0, 200), changes, parsed.reportRows ?? [],
    plan ? { ...(Object.values(maps).some(m => Object.keys(m ?? {}).length) ? { wording: maps } : {}), ...(fixed ? { fixed } : {}) } : {})
  await keepOriginal(c, (saved as any).id, file)
  return ok({ ...result, import: saved }, 201)
})

/** Keep the file a load came from, so it can be downloaded again. A load never fails because this does. */
async function keepOriginal (c: Awaited<ReturnType<typeof orgContext>>, id: string | undefined, file: File) {
  if (!id) return
  try {
    const path = storagePath(c.org.id, 'loads', file.name, id)
    const type = file.type || (/\.csv$/i.test(file.name) ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    const { error } = await c.supabase.storage.from('evidence').upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: type, upsert: false })
    if (error) { console.warn('load file not kept', id, error.message); return }
    await c.supabase.from('imports').update({ file_path: path }).eq('org_id', c.org.id).eq('id', id)
  } catch (e) { console.warn('load file not kept', id, (e as Error).message) }
}

async function scoping (c: Awaited<ReturnType<typeof orgContext>>, sheets: ReturnType<typeof readSheets>, mode: string, fy: number, fileName: string, file?: File) {
  requireCentre(c, 'scope_risk')
  const parsed = parseScoping(sheets)
  const [entities, fslis, accounts] = await Promise.all([allRows(c, 'entities', 'id, code, name, segment, region, country'), allRows(c, 'fslis', 'id, name'), allRows(c, 'accounts', 'id, number, fsli_id')])
  const resolved = resolveScoping(parsed.rows, entities, fslis, accounts)
  const errors = [...parsed.errors, ...resolved.errors.map(message => ({ row: null, message }))]
  const result = { kind: 'scoping', fiscal_year: fy, sheet: parsed.sheet, rows: parsed.rows.length, errors: errors.slice(0, 200), warnings: [],
    changes: { added: resolved.cells.length, changed: resolved.accounts.length, removed: 0, sample: [] }, cells: resolved.cells.length, accounts: resolved.accounts.length }
  if (mode === 'preview') return ok(result)
  if (errors.length) throw new HttpError(400, 'Fix the blocking errors in the file before loading it.', result)
  if (!resolved.cells.length) throw new HttpError(400, 'Nothing in the file is in scope.', result)
  const undo = await snapshot(c, 'scoping', fy)
  await replaceScope(c, fy, resolved.cells, resolved.accounts)
  const saved = must(await c.supabase.from('imports').insert({ org_id: c.org.id, kind: 'scoping', file_name: fileName.slice(0, 200), rows_in: parsed.rows.length,
    summary: { fiscal_year: fy, cells: resolved.cells.length, accounts: resolved.accounts.length }, changes: [], created_by: c.user.id, undo }).select('id, kind, rows_in, summary, created_at').single())
  if (file) await keepOriginal(c, (saved as any).id, file)
  return ok({ ...result, import: saved }, 201)
}
