import { notFound } from 'next/navigation'
import { fiscalYear, isAdmin, isSteward, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { MasterDataView, type Check, type Tab } from '@/components/MasterDataView'

// Master data maintenance: each list the other centres rely on, kept here record by
// record, with checks that point at what needs fixing. Files can still be loaded in bulk.
export default async function MasterData ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ tab?: string }> }) {
  const { orgId } = await params
  const { tab } = await searchParams
  const c = await orgContext(orgId)
  if (!c.centres.includes('master_data')) notFound()
  const d = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true)
  const active = d.controls.filter(x => x.status === 'active')
  const left = new Set(d.people.filter(p => !p.active).map(p => p.id))
  const mappedF = new Set(d.fsliProcess.map(x => x.fsli_id)); const mappedP = new Set(d.fsliProcess.map(x => x.process_id))
  // The company's own regulations (the standard list is Perfirma's). Zero if the table is not there yet.
  const regs = await c.supabase.from('regulations').select('id', { count: 'exact', head: true }).eq('org_id', c.org.id)
  const tabs: Tab[] = [
    { key: 'entities', label: 'Group structure', count: d.entities.length, about: 'Entities, each with a unique code, and their segment, business unit, region and country. Scope, the control form and the owners page read them from here.' },
    { key: 'fslis', label: 'FSLIs', count: d.fslis.length, about: 'The financial statement line items. The matrix maps each to accounts and business processes.' },
    { key: 'accounts', label: 'Chart of accounts', count: d.accounts.length, about: 'Every account, and the FSLI it rolls up to.' },
    { key: 'processes', label: 'Business processes', count: d.processes.length, about: 'The processes controls belong to.' },
    { key: 'filed-fslis', label: 'FSLIs as filed', count: (d.filedFslis ?? []).length, about: 'The FSLIs as they appear in the 10-K, 10-Q, 20-F or annual report, so the matrix can be checked against the filing. Upload the filing and they are read from it.' },
    { key: 'people', label: 'Directory', count: d.people.length, about: 'Everyone who owns, performs or reviews a control, with their team and manager. Control owners are matched to it.' },
    { key: 'regulations', label: 'Regulations', count: regs.count ?? 0, about: 'Regulations a control can support, beyond SOX: for example Fraud or a sector rule. Perfirma’s standard list (SOX, Provision 29, GDPR, DORA and others) is always offered; add your own here. Control owners pick from both.' }
  ]
  const checks: Check[] = [
    { tab: 'entities', label: 'Entities without a country or region', n: d.entities.filter(e => !e.country || !e.region).length },
    { tab: 'accounts', label: 'Accounts not mapped to an FSLI', n: d.accounts.filter(a => !a.fsli_id).length },
    { tab: 'fslis', label: 'FSLIs with no business process in the matrix', n: d.fslis.filter(f => !mappedF.has(f.id)).length },
    { tab: 'processes', label: 'Processes with no FSLI in the matrix', n: d.processes.filter(p => !mappedP.has(p.id)).length },
    { tab: 'people', label: 'People who have left but still own controls', n: new Set(active.filter(x => x.owner_person_id && left.has(x.owner_person_id)).map(x => x.owner_person_id)).size },
    { tab: 'people', label: 'People without an email', n: d.people.filter(p => p.active && !p.email).length },
    { tab: 'controls', label: 'Controls whose owner is not in the directory', n: active.filter(x => !x.owner_person_id).length }
  ]
  return <MasterDataView orgId={orgId} tabs={tabs} checks={checks} start={tabs.some(t => t.key === tab) ? tab! : 'entities'} canWrite={isSteward(c)} isAdmin={isAdmin(c)} />
}
