'use client'
import { RecordHistory } from './LogsView'
// One control: what the RCM says, and the form its owner confirms. Perfirma
// pre-fills what it can from the extract and the description; nothing counts
// until the owner confirms. IT systems are created from what they confirm.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { recordPath } from '@/lib/domain/navigation'
import { SENSITIVITY } from '@/lib/domain/review'
import { ControlOverview } from './ControlOverview'

type Item = { id: string, ref: string, name: string }

// What each question means, for people who do not meet these terms every day.
const INFO: Record<string, string> = {
  sensitivity: 'How sensitive the data this control uses is. It decides who may see the evidence and how carefully it is kept.',
  auto: 'The system performs the control by itself each time, with nobody doing it by hand. For example, a three-way match or an approval limit set in the ERP.',
  th: 'The control only looks at items above an amount or a percentage, for example differences over 5,000. The auditor tests how the threshold was set.',
  rep: 'Information produced by the entity (IPE): a report, query or spreadsheet the control relies on. Each one has to be shown to be complete and accurate.',
  int: 'The control checks that data moving between two systems arrives complete and unchanged. For example, the payroll file loaded into the general ledger.',
  bot: 'A software robot (RPA) does some of the control’s steps that a person would otherwise do.',
  ai: 'An AI tool helps with part of the control, for example matching or summarising. A person still reviews the result and signs off.',
  so: 'A third party runs part of the process or a system it relies on, for example an outsourced payroll provider. Their SOC 1 report is then needed.',
  sys: 'Any system the control relies on: an ERP, a cloud application, middleware or a ticketing tool. Its IT general controls then matter too.'
}
const Info = ({ k }: { k: string }) => <span className="qi" tabIndex={0} role="note" aria-label={INFO[k]}><span aria-hidden="true">i</span><span className="qi-tip" aria-hidden="true">{INFO[k]}</span></span>

// A dropdown from master data, keeping a value already held that is no longer on the list.
function ListSelect ({ id, value, options, onChange, disabled, empty }: { id: string, value: string, options: string[], onChange: (v: string) => void, disabled: boolean, empty: string }) {
  const all = value && !options.includes(value) ? [value, ...options] : options
  return <select id={id} value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
    <option value="">{options.length ? 'Choose…' : empty}</option>{all.map(o => <option key={o} value={o}>{o}{options.includes(o) ? '' : ' (not in master data)'}</option>)}</select>
}
const radio = { width: 'auto', margin: 0 }
const yn = (v: boolean, set: (v: boolean) => void, id: string, disabled: boolean) => <span className="row" style={{ gap: 12, flexWrap: 'nowrap' }}>
  <label className="row small" style={{ gap: 4, flexWrap: 'nowrap' }}><input type="radio" name={id} style={radio} checked={v} disabled={disabled} onChange={() => set(true)} /> Yes</label>
  <label className="row small" style={{ gap: 4, flexWrap: 'nowrap' }}><input type="radio" name={id} style={radio} checked={!v} disabled={disabled} onChange={() => set(false)} /> No</label></span>

// Choose from an inventory, or type a new one (created as a draft on confirming). Each says how it is used.
function Pick ({ id, items, picked, fresh, onPicked, onFresh, disabled, noun, how, onHow }: { id: string, items: Item[], picked: string[], fresh: string[], onPicked: (v: string[]) => void, onFresh: (v: string[]) => void, disabled: boolean, noun: string, how?: Record<string, string>, onHow?: (key: string, v: string) => void }) {
  const [text, setText] = useState('')
  const left = items.filter(x => !picked.includes(x.id))
  return <div className="stack" style={{ gap: 6 }}>
    <div className="row" style={{ gap: 6 }}>
      {picked.map(i => { const x = items.find(y => y.id === i); return <span key={i} className="badge">{x?.ref} {x && x.name !== x.ref ? `· ${x.name}` : ''}{!disabled && <button type="button" className="btn sm" style={{ marginLeft: 6, padding: '0 6px' }} aria-label={`Remove ${x?.ref}`} onClick={() => onPicked(picked.filter(y => y !== i))}>×</button>}</span> })}
      {fresh.map(n => <span key={n} className="badge in_review">New: {n}{!disabled && <button type="button" className="btn sm" style={{ marginLeft: 6, padding: '0 6px' }} aria-label={`Remove ${n}`} onClick={() => onFresh(fresh.filter(y => y !== n))}>×</button>}</span>)}
      {!picked.length && !fresh.length && <span className="small muted">None yet</span>}
    </div>
    {how && [...picked.map(k => [k, items.find(y => y.id === k)?.ref ?? '']), ...fresh.map(k => [k, k])].map(([k, label]) => <input key={k} id={`${id}-how-${k}`} aria-label={`How ${label} is used`} placeholder={`How is ${label} used in this control?`} value={how[k] ?? ''} disabled={disabled} onChange={e => onHow?.(k, e.target.value)} />)}
    {!disabled && <div className="row" style={{ gap: 6 }}>
      <select id={id + '-pick'} aria-label={`Choose a ${noun}`} value="" style={{ maxWidth: 280 }} onChange={e => e.target.value && onPicked([...picked, e.target.value])}><option value="">Choose from the inventory…</option>{left.map(x => <option key={x.id} value={x.id}>{x.ref}{x.name !== x.ref ? ` · ${x.name}` : ''}</option>)}</select>
      <input id={id + '-new'} placeholder={`Or add a new ${noun}`} value={text} onChange={e => setText(e.target.value)} style={{ maxWidth: 240 }} />
      <button type="button" className="btn sm" disabled={!text.trim()} onClick={() => { onFresh([...fresh, text.trim()]); setText('') }}>Add</button></div>}
  </div>
}
function People ({ id, directory, value, onChange, disabled }: { id: string, directory: { id: string, name: string }[], value: string[], onChange: (v: string[]) => void, disabled: boolean }) {
  return <div className="stack" style={{ gap: 6 }}><div className="row" style={{ gap: 6 }}>{value.map(v => <span key={v} className="badge">{v}{!disabled && <button type="button" className="btn sm" style={{ marginLeft: 6, padding: '0 6px' }} aria-label={`Remove ${v}`} onClick={() => onChange(value.filter(x => x !== v))}>×</button>}</span>)}{!value.length && <span className="small muted">None yet</span>}</div>
    {!disabled && <select id={id} aria-label={id} value="" style={{ maxWidth: 320 }} onChange={e => e.target.value && onChange([...value, e.target.value])}><option value="">Choose from the directory…</option><option value="Multiple">Multiple (several people perform it)</option>{directory.filter(x => !value.includes(x.name)).map(x => <option key={x.id} value={x.name}>{x.name}</option>)}</select>}</div>
}

export function ControlPage ({ orgId, controlId }: { orgId: string, controlId: string }) {
  const url = `/api/orgs/${orgId}/controls/${controlId}`
  const [editing, setEditing] = useState(false); const [d, setD] = useState<any>(null); const [f, setF] = useState<any>(null); const [err, setErr] = useState(''); const [done, setDone] = useState(''); const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    try {
      const x = await api(url); setD(x); const c = x.control; const s = c.suggestions ?? {}; const links = (k: string) => x.dependencies.filter((y: any) => y.kind === k).map((y: any) => y.target_id)
      const reports = links('report'); const bots = links('bot'); const ifs = links('interface'); const sys = links('system'); const ai = links('ai_use'); const orgs = links('service_org')
      const known = (x.inventories.system ?? []).map((y: any) => y.name.toLowerCase()); const named: string[] = (s.systems ?? []).filter((n: string) => !known.includes(n.toLowerCase()))
      const how = Object.fromEntries(x.dependencies.filter((y: any) => y.how_used).map((y: any) => [y.target_id, y.how_used]))
      setF({ due_by: c.due_by ?? '', uses_threshold: c.confirmed_at ? c.uses_threshold : c.uses_threshold || !!s.threshold, threshold_note: c.threshold_note ?? s.threshold ?? '',
        interface_control: c.confirmed_at ? c.interface_control : ifs.length > 0 || !!s.interface, uses_reports: c.confirmed_at ? c.uses_reports : reports.length > 0 || !!s.reports,
        uses_ai: c.confirmed_at ? c.uses_ai : !!s.ai, uses_bot: c.confirmed_at ? c.uses_bot : bots.length > 0 || !!s.bot, uses_it: c.confirmed_at ? c.uses_it : sys.length > 0 || !!s.system || c.nature === 'automated', uses_service_org: c.uses_service_org ?? false, automated: c.nature === 'automated', data_sensitivity: c.data_sensitivity ?? '', how, ai, service_orgs: orgs, new_ai: [], new_service_orgs: [],
        regulations: c.regulations ?? '', regulation_ids: x.lists?.linked_regulations ?? [], team: c.team ?? c.owner_function ?? '', business_unit: c.business_unit ?? '', reports, bots, interfaces: ifs, systems: sys, new_reports: [], new_bots: [], new_interfaces: [], new_systems: c.confirmed_at ? [] : named, preparers: x.preparers, reviewers: x.reviewers })
    } catch (e: any) { setErr(e.message) }
  }, [url])
  useEffect(() => { load() }, [load])
  if (!d || !f) return <p className="muted">{err || 'Loading…'}</p>
  const c = d.control; const s = c.suggestions ?? {}; const can = d.can_edit; const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v })); const off = !can || busy
  const dependsOn = (k: string, v: string[]) => set(k, v)
  const setHow = (key: string, v: string) => set('how', { ...f.how, [key]: v })
  const P = (key: string, fresh: string, kind: string, noun: string) => <Pick id={kind} noun={noun} items={d.inventories[kind] ?? []} picked={f[key]} fresh={f[fresh]} onPicked={v => dependsOn(key, v)} onFresh={v => dependsOn(fresh, v)} disabled={off} how={f.how} onHow={setHow} />
  const showForm = editing || (!c.confirmed_at && can)
  const hint = (show: unknown, text: string) => show && !c.confirmed_at ? <span className="badge in_review">Suggested: {text}</span> : null
  const lists = d.lists ?? { teams: [], segments: [], regulations: [] }
  const regList: { id: string, label: string, name: string, own: boolean }[] = lists.regulations ?? []
  const regLeft = regList.filter(r => !f.regulation_ids.includes(r.id))

  async function confirm () {
    setBusy(true); setErr(''); setDone('')
    try {
      const link = (kind: string, ids: string[]) => ids.map(target_id => ({ kind, target_id, how_used: f.how[target_id] || null }))
      await api(url, { method: 'PATCH', json: { due_by: f.due_by || null, uses_threshold: f.uses_threshold, threshold_note: f.uses_threshold ? f.threshold_note || null : null, interface_control: f.interface_control, uses_reports: f.uses_reports, uses_ai: f.uses_ai, uses_bot: f.uses_bot, uses_it: f.uses_it, uses_service_org: f.uses_service_org, automated: f.automated, data_sensitivity: f.data_sensitivity || null, how_new: Object.fromEntries(Object.entries(f.how).filter(([, v]) => v)),
        regulations: f.regulations || null, ...(regList.length ? { regulation_ids: f.regulation_ids } : {}), team: f.team || null, business_unit: f.business_unit || null, preparers: f.automated ? [] : f.preparers, reviewers: f.automated ? [] : f.reviewers,
        links: [...link('system', f.systems), ...link('report', f.uses_reports ? f.reports : []), ...link('interface', f.interface_control ? f.interfaces : []), ...link('bot', f.uses_bot ? f.bots : []), ...link('ai_use', f.uses_ai ? f.ai : []), ...link('service_org', f.uses_service_org ? f.service_orgs : []), ...link('automated_control', f.automated ? d.dependencies.filter((x: any) => x.kind === 'automated_control').map((x: any) => x.target_id) : [])],
        new_systems: f.new_systems, new_reports: f.uses_reports ? f.new_reports : [], new_interfaces: f.interface_control ? f.new_interfaces : [], new_bots: f.uses_bot ? f.new_bots : [], new_ai: f.uses_ai ? f.new_ai : [], new_service_orgs: f.uses_service_org ? f.new_service_orgs : [] } })
      setDone('Confirmed. The IT systems and dependencies you named now go to compliance, to allocate to an IT owner.'); setEditing(true); await load()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  async function notMine () {
    const reason = window.prompt('Who should own this control, and why is it not you?'); if (!reason?.trim()) return
    setBusy(true); setErr(''); setDone('')
    try { await api(url, { method: 'POST', json: { reason } }); setDone('Compliance has been asked to reassign this control.'); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="stack">
      <div className="small"><Link href={`/app/${orgId}/controls/inventory`}>← Control inventory</Link></div>
      <ControlOverview orgId={orgId} d={d} editing={showForm} onEdit={() => setEditing(!editing)} onChanged={() => load()} />

      {showForm && <section id="confirm" className="card stack">
        <h2 style={{ margin: 0 }}>Control owner to confirm</h2>
        <p className="small muted" style={{ margin: 0 }}>Perfirma has filled in what it can from the extract and the control description. Please correct anything wrong and confirm. {c.owner ? `Named owner: ${c.owner}.` : 'No owner is named yet.'}</p>
        {!can && <div className="notice small">Only {c.owner ?? 'the control owner'}, or compliance on their behalf, can confirm this control.</div>}
        {d.is_steward && <div className="row small"><label className="row" style={{ gap: 6 }}>Owner<select id="owner" aria-label="Change the owner" value={c.owner_person_id ?? ''} disabled={busy} style={{ maxWidth: 260 }}
          onChange={async e => { if (!e.target.value) return; setBusy(true); setErr(''); setDone(''); try { await api(`${url}/owner`, { method: 'PATCH', json: { person_id: e.target.value } }); setDone('Owner changed. They now confirm the control, and the change is kept when the RCM is loaded again.'); await load() } catch (x: any) { setErr(x.message) } finally { setBusy(false) } }}>
          <option value="">Not named</option>{d.directory.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {c.owner_override && <span className="muted">Set in Perfirma; the RCM's owner is not used.</span>}</div>}
        {can && <div className="oc-start"><div><b>{c.confirmed_at ? 'Go through it again, one question at a time' : 'Confirm it in about five minutes'}</b>
          <span className="small muted">A short guided conversation, pre-filled from the RCM, with everything on one page to check at the end.</span></div>
          <Link className="btn primary" href={`/app/${orgId}/control/${controlId}/confirm`}>{c.confirmed_at ? 'Start the guided check' : 'Start'}</Link></div>}
        {can && <p className="small muted" style={{ margin: 0 }}>Or fill in the full form below.</p>}
        {can && !c.confirmed_at && c.owner_person_id && <div><button type="button" className="btn sm" disabled={busy} onClick={notMine}>This is not my control</button></div>}
        <div className="grid cols-2">
          <label className="field">Control is due by<input id="due" placeholder="For example, before WD5" value={f.due_by} disabled={off} onChange={e => set('due_by', e.target.value)} /></label>
          <label className="field">Team or department<ListSelect id="team" value={f.team} options={lists.teams} disabled={off} onChange={v => set('team', v)} empty="No teams in the directory yet" /></label>
          <label className="field">Business unit (if relevant)<ListSelect id="bu" value={f.business_unit} options={lists.business_units?.length ? lists.business_units : lists.segments} disabled={off} onChange={v => set('business_unit', v)} empty="No business units in the group structure yet" /></label>
          {regList.length
            ? <div className="field">Additional regulation covered
              <div className="row" style={{ gap: 6 }}>
                {f.regulation_ids.map((id: string) => { const r = regList.find(x => x.id === id); return <span key={id} className="badge" title={r?.name}>{r?.label ?? 'Not on the list'}{!off && <button type="button" className="btn sm" style={{ marginLeft: 6, padding: '0 6px' }} aria-label={`Remove ${r?.label}`} onClick={() => set('regulation_ids', f.regulation_ids.filter((y: string) => y !== id))}>×</button>}</span> })}
                {!f.regulation_ids.length && <span className="small muted">None yet</span>}</div>
              {!off && <select id="reg" aria-label="Add a regulation" value="" onChange={e => e.target.value && set('regulation_ids', [...f.regulation_ids, e.target.value])}>
                <option value="">Add a regulation…</option>
                {regLeft.some(r => r.own) && <optgroup label="Your company’s">{regLeft.filter(r => r.own).map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</optgroup>}
                <optgroup label="Standard">{regLeft.filter(r => !r.own).map(r => <option key={r.id} value={r.id}>{r.label} · {r.name}</option>)}</optgroup></select>}
              {d.is_steward && <span className="small muted">Missing one? Add it under <Link href={`/app/${orgId}/master_data?tab=regulations`}>Master data → Regulations</Link>.</span>}</div>
            : <label className="field">Additional regulation covered<input id="reg" placeholder="For example, Fraud, DORA" value={f.regulations} disabled={off} onChange={e => set('regulations', e.target.value)} /></label>}
        </div>
        {!f.automated && <div className="grid cols-2">
          <div className="field">Preparer<People id="preparers" directory={d.directory} value={f.preparers} disabled={off} onChange={v => set('preparers', v)} /></div>
          <div className="field">Reviewer<People id="reviewers" directory={d.directory} value={f.reviewers} disabled={off} onChange={v => set('reviewers', v)} /></div></div>}

        <label className="field"><span>How sensitive is the data used? <Info k="sensitivity" /></span><select id="sensitivity" value={f.data_sensitivity} disabled={off} onChange={e => set('data_sensitivity', e.target.value)}><option value="">Choose…</option>{SENSITIVITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <div className="row"><b>Automated control?</b><Info k="auto" />{yn(f.automated, v => set('automated', v), 'auto', off)}<span className="small muted">From the RCM. Correct it here if the RCM is wrong.</span></div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>Threshold used?</b><Info k="th" />{yn(f.uses_threshold, v => set('uses_threshold', v), 'th', off)}{hint(s.threshold, `“${s.threshold}” in the description`)}</div>
          {f.uses_threshold && <input id="th-note" placeholder="What is the threshold?" value={f.threshold_note} disabled={off} onChange={e => set('threshold_note', e.target.value)} />}
          {f.uses_threshold && <span className="small muted">Confirming creates a placeholder in the risk assessments{d.risk_assessments.length ? `: ${d.risk_assessments[0].ref} already exists` : ''}.</span>}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>Reports or IPE used?</b><Info k="rep" />{yn(f.uses_reports, v => set('uses_reports', v), 'rep', off)}{hint(s.reports, 'the description mentions a report')}</div>
          {f.uses_reports && P('reports', 'new_reports', 'report', 'report')}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>Interface control?</b><Info k="int" />{yn(f.interface_control, v => set('interface_control', v), 'int', off)}{hint(s.interface, 'the description mentions an interface')}</div>
          {f.interface_control && P('interfaces', 'new_interfaces', 'interface', 'interface')}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>BOT used?</b><Info k="bot" />{yn(f.uses_bot, v => set('uses_bot', v), 'bot', off)}{hint(s.bot, 'the extract or description mentions one')}</div>
          {f.uses_bot && P('bots', 'new_bots', 'bot', 'BOT')}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>AI used?</b><Info k="ai" />{yn(f.uses_ai, v => set('uses_ai', v), 'ai', off)}{hint(s.ai, 'the extract or description mentions it')}</div>
          {f.uses_ai && P('ai', 'new_ai', 'ai_use', 'AI use')}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>Service organisation involved?</b><Info k="so" />{yn(f.uses_service_org, v => set('uses_service_org', v), 'so', off)}</div>
          {f.uses_service_org && P('service_orgs', 'new_service_orgs', 'service_org', 'service organisation')}</div>
        <div className="stack" style={{ gap: 6 }}><div className="row"><b>IT system?</b><Info k="sys" />{yn(f.uses_it, v => set('uses_it', v), 'sys', off)}{hint(s.system, 'the description mentions a system')}</div>
          {(f.uses_it || f.uses_reports || f.uses_bot || f.interface_control || f.automated) && <>{P('systems', 'new_systems', 'system', 'IT system')}
            <span className="small muted">Broad: an IT system, cloud application, middleware, ticketing system. Those marked New are created when you confirm. A report, interface, BOT or automation needs one.</span></>}</div>
        {f.automated && d.dependencies.filter((x: any) => x.kind === 'automated_control').map((x: any) => <div key={x.target_id} className="notice small">In the automated controls inventory as <Link href={`/app/${orgId}${recordPath('automated-controls', x.target_id)}`}>{x.ref}</Link>.</div>)}
        {err && <div className="notice bad">{err}</div>}{done && <div className="notice">{done}</div>}
        {can && <div className="row"><button className="btn primary" disabled={busy || !f.data_sensitivity} onClick={confirm}>{c.confirmed_at ? 'Save and confirm again' : 'Confirm this control'}</button>{c.confirmed_at && <span className="small muted">Last confirmed {new Date(c.confirmed_at).toLocaleDateString()}</span>}</div>}
      </section>}


      <RecordHistory orgId={orgId} recordId={controlId} />
    </div>
  )
}
