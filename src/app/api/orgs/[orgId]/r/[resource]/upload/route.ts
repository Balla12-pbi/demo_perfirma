// POST multipart: file, mode (plan | apply), mapping (JSON: column index → field, or null to leave it out),
//                 decisions (JSON, for apply: [{ n, action: update | new | skip, match_id? }])
//
// A company's own inventory, uploaded into the one Perfirma drafted. A plan reads the file and suggests what
// each column is, which record each row is and which controls use it; nothing is saved. Apply saves what was
// accepted: a matched record has its blanks filled in (nothing is overwritten), a new one starts as a draft,
// and each control the file names is linked as a suggestion for its owner to confirm.
import { z } from 'zod'
import { HttpError, must, ok, route } from '@/lib/api/http'
import { requireWrite, resourceContext } from '@/lib/api/resources'
import { allRows } from '@/lib/api/queries'
import { readSheets } from '@/lib/import/parse'
import { schemaFor, selectColumns } from '@/lib/domain/resources'
import { canUpload, fillValues, newRecord, planUpload, type Existing } from '@/lib/domain/inventoryUpload'

type P = { params: Promise<{ orgId: string, resource: string }> }
const MAX = 10 * 1024 * 1024
export const runtime = 'nodejs'

const Mapping = z.record(z.string().regex(/^\d{1,3}$/), z.string().max(60).nullable())
const Decisions = z.array(z.object({ n: z.number().int().min(1), action: z.enum(['update', 'new', 'skip']), match_id: z.string().uuid().nullish() })).max(5000)
const json = (v: FormDataEntryValue | null, fallback: unknown) => { if (typeof v !== 'string' || !v) return fallback; try { return JSON.parse(v) } catch { throw new HttpError(400, 'The choices could not be read.') } }
const short = (e: unknown) => e instanceof z.ZodError ? e.issues.map(i => i.message).slice(0, 2).join(' ') : (e as any)?.message ?? String(e)

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, resource } = await params
  const { c, r } = await resourceContext(orgId, resource)
  if (!canUpload(r.key)) throw new HttpError(404, `${r.label} cannot be uploaded from a file.`)
  requireWrite(c, r)
  if (Number(req.headers.get('content-length') ?? 0) > MAX + 64 * 1024) throw new HttpError(413, 'The file is over 10 MB.')
  const form = await req.formData()
  const file = form.get('file')
  if (!(file instanceof File)) throw new HttpError(400, 'Attach the file.')
  if (file.size > MAX) throw new HttpError(413, 'The file is over 10 MB.')
  if (!/\.(xlsx|xlsm|xls|csv)$/i.test(file.name)) throw new HttpError(400, 'Upload an Excel workbook or a CSV file.')
  const mode = z.enum(['plan', 'apply']).parse(form.get('mode') ?? 'plan')
  const mapping = Object.fromEntries(Object.entries(Mapping.parse(json(form.get('mapping'), {}))).map(([k, v]) => [Number(k), v]))

  let sheets
  try { sheets = readSheets(new Uint8Array(await file.arrayBuffer())) } catch { throw new HttpError(400, 'The file could not be read as a spreadsheet.') }
  const [existing, people, systems, controls] = await Promise.all([
    allRows<Existing>(c, r.table, selectColumns(r)), allRows<any>(c, 'people', 'id, full_name, email'),
    allRows<any>(c, 'it_systems', 'id, ref, name, technical_name'), allRows<any>(c, 'rcm_controls', 'id, control_ref, name, segment, status')])
  const plan = planUpload(r, sheets, existing, { people, systems, controls: controls.filter(x => x.status === 'active') }, mapping)
  if (!plan.columns.length) throw new HttpError(400, 'No table found in the file: it needs a row of column headings with rows under it.')

  if (mode === 'plan') {
    return ok({ plan: { ...plan, rows: plan.rows.slice(0, 2000) }, records: existing.map(e => ({ id: e.id, ref: e.ref, name: e.name ?? e.ref, status: e.status ?? null })),
      truncated: plan.rows.length > 2000 })
  }

  // Apply what was accepted, row by row: one row that cannot be saved does not stop the others.
  const decided = new Map(Decisions.parse(json(form.get('decisions'), [])).map(d => [d.n, d]))
  const byId = new Map(existing.map(e => [e.id, e])); const refs = new Set(existing.map(e => String(e.ref).toLowerCase()))
  const deps = r.dependencyKind ? await allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id') : []
  const linked = new Set(deps.filter(d => d.kind === r.dependencyKind).map(d => `${d.control_id}|${d.target_id}`))
  const out = { updated: 0, added: 0, linked: 0, skipped: 0, backToDraft: 0, errors: [] as { n: number, message: string }[] }
  for (const row of plan.rows) {
    const d = decided.get(row.n) ?? { n: row.n, action: row.action, match_id: row.match?.id }
    if (d.action === 'skip') { out.skipped++; continue }
    try {
      let id: string
      if (d.action === 'update') {
        const rec = byId.get(d.match_id ?? row.match?.id ?? '')
        if (!rec) throw new Error('Choose which record it is.')
        const values = schemaFor(r, 'update').parse(fillValues(r, row.values, rec)); id = rec.id
        if (Object.keys(values).length) {
          const saved = must(await c.supabase.from(r.table).update(values).eq('org_id', c.org.id).eq('id', id).select('id').maybeSingle())
          if (!saved) throw new Error('You may not change this record.')
          out.updated++; if (rec.status && rec.status !== 'draft') out.backToDraft++
        }
      } else {
        const values = schemaFor(r, 'create').parse(newRecord(r, row, refs))
        id = (must(await c.supabase.from(r.table).insert({ ...values, org_id: c.org.id }).select('id').single()) as any).id
        out.added++
      }
      for (const ctl of row.controls) {
        if (!r.dependencyKind || linked.has(`${ctl.id}|${id}`)) continue
        must(await c.supabase.from('control_dependencies').insert({ org_id: c.org.id, control_id: ctl.id, kind: r.dependencyKind, target_id: id, source: 'file',
          owner_status: 'suggested', how_used: `Named in ${file.name.slice(0, 120)}, row ${row.n}.` }))
        linked.add(`${ctl.id}|${id}`); out.linked++
      }
    } catch (e) { out.errors.push({ n: row.n, message: short(e) }) }
  }
  return ok(out, out.added || out.updated || out.linked ? 201 : 200)
})
