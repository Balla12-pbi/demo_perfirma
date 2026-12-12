// Builds demo/fixture/org.json: the example company (samples/example, the files a client would load) in the
// shape the platform's pages read from the database, so the demo can run the platform's own code on it with no
// backend. Each record's id is its own reference (AR-REC-01, SYS-ERP, E112…). Run: node demo/fixture/build.js
const X = require('xlsx'); const fs = require('fs'); const path = require('path')
const DIR = path.join(__dirname, '../../samples/example')
const read = (file, sheet) => { const r = X.utils.sheet_to_json(X.readFile(path.join(DIR, file)).Sheets[sheet], { header: 1, defval: '' }).filter(x => x.some(c => c !== ''))
  const h = r.findIndex(x => x.filter(c => c !== '').length >= 2); return r.slice(h + 1).map(x => Object.fromEntries(r[h].map((k, i) => [k, typeof x[i] === 'string' ? x[i].trim() : x[i]]))) }
const list = s => String(s || '').split(/[;,]/).map(x => x.trim()).filter(Boolean)
const yes = s => /^y/i.test(String(s))
const DF = require('./dataFields')
const APPROVED = { status: 'approved', approved_at: '2026-04-30T10:00:00Z', sod_waived: false }

const entities = read('01 Group structure.xlsx', 'Group structure').map(e => ({ id: e['Entity code'], code: e['Entity code'], name: e['Entity name'], segment: e.Segment,
  business_unit: e['Business unit'], region: e.Region, country: e.Country, parent_code: e['Parent entity'] || null }))
const matrix = read('02 FSLI matrix.xlsx', 'FSLI x CoA x process')
const fsliId = n => 'F-' + n.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
const uniq = (xs, k) => [...new Map(xs.map(x => [x[k], x])).values()]
const fslis = uniq(matrix.map(m => ({ id: fsliId(m.FSLI), name: m.FSLI, statement: m.Statement })), 'id')
const accounts = uniq(matrix.map(m => ({ id: String(m['Account number']), number: String(m['Account number']), name: m['Account name'], fsli_id: fsliId(m.FSLI) })), 'id')
const processes = uniq(matrix.map(m => ({ id: m['Process code'], code: m['Process code'], name: m['Business process'] })), 'id')
const fsliProcess = uniq(matrix.map(m => ({ fsli_id: fsliId(m.FSLI), process_id: m['Process code'], relation: m.Relation, k: fsliId(m.FSLI) + m['Process code'] })), 'k').map(({ k, ...x }) => x)

const people = read('03 Active Directory.xlsx', 'Directory').map(p => ({ id: p['Employee ID'], employee_id: p['Employee ID'], email: p.Email, full_name: p['Display name'],
  title: p.Title, team: p.Department, manager_id: p['Manager ID'] || null, active: p.Status === 'Active' }))
const byName = n => people.find(p => p.full_name === n)?.id ?? null
const byEmail = e => people.find(p => p.email === e)?.id ?? null
const procId = n => processes.find(p => p.name === n)?.id ?? null

const rcm = read('04 RCM extract.xlsx', 'RCM')
const ref = s => s.split(':')[0].trim()
const controls = rcm.map(r => ({ id: r['Control ID'], control_ref: r['Control ID'], name: r['Control name'], description: r['Control description'], objective: r['Control objective'],
  risk_ref: r['Risk ID'], risk_desc: r['Risk description'], process_id: procId(r.Process), owner_person_id: byEmail(r['Control owner']), owner_ref: r['Control owner'],
  frequency: r.Frequency.toLowerCase(), nature: r['Control type'] === 'Manual' ? 'manual' : r['Control type'] === 'Automated' ? 'automated' : 'it_dependent',
  control_kind: r['Preventive/Detective'].toLowerCase(), key_control: yes(r['Key control']), uses_threshold: !!r.Threshold, threshold: r.Threshold || null,
  system_id: list(r['Source systems']).map(ref)[0] ?? null, status: 'active', confirmed_at: '2026-05-12T09:00:00Z', uses_reports: !!r['Key reports used'],
  uses_bot: false, uses_it: true, interface_control: false, assertions: r.Assertions, evidence: r['Evidence retained'], due_by: r['Due by'],
  data_sensitivity: null, ownership_disputed_at: null }))
const controlScope = rcm.flatMap(r => list(r.Entities).flatMap(e => list(r.FSLIs).map(f => ({ control_id: r['Control ID'], entity_id: e, fsli_id: fsliId(f), account_id: null }))))
const controlPeople = rcm.flatMap(r => [['preparer', r.Preparer], ['reviewer', r.Reviewer]].filter(x => x[1]).map(([role, n]) => ({ control_id: r['Control ID'], role, person_id: byName(n), person_ref: n })))

const systems = read('07 IT systems inventory.xlsx', 'Systems').map(s => ({ id: s['IT system ID'], ref: s['IT system ID'], name: s.System, ...APPROVED,
  owner_person_id: byName(s['IT owner']), business_owner_person_id: byName(s['Business owner']), itgc_in_scope: yes(s['In scope for ITGCs (compliance confirms)']),
  category: s.Category, vendor: s.Vendor, hosting: s.Hosting, description: s['Description of the system'] || null, service_org_id: s['IT system ID'] === 'SYS-ERP' ? 'SO-001' : null }))
const sysId = n => systems.find(s => s.name === n || s.ref === n)?.id ?? null
const reports = read('09 Report inventory.xlsx', 'Reports').map(r => ({ id: r['Report ID'], ref: r['Report ID'], name: r.Report, ...APPROVED, system_id: sysId(r['Source system']),
  key_report: yes(r['Key report']), ca_procedure: r['Completeness and accuracy procedure'] || 'Total agreed to the GL; parameters screenshot kept', itgc_in_scope: yes(r['In scope for ITGCs']),
  report_type: r['Type of report'].toLowerCase(), owner_person_id: byName(r['Business owner']), data_fields: DF[r['Report ID']] ?? null, controls: list(r['Controls that use it']) }))
const interfaces = read('08 Interface register.xlsx', 'Interfaces').map(i => ({ id: i['Interface ID'], ref: i['Interface ID'], name: i.Interface, ...APPROVED,
  source_system_id: sysId(i['From system']), target_system_id: sysId(i['To system']), source_outside: i['From outside the inventory (e.g. the bank)'] || null,
  control_id: list(i['Controls that use it'])[0] ?? null, frequency: i.Frequency, nature: i['Nature of the interface'], controls: list(i['Controls that use it']), data_fields: DF[i['Interface ID']] ?? null }))
const automatedControls = read('10 Automated controls.xlsx', 'Automated controls').map(a => ({ id: a['Control ID'], ref: a['Control ID'], ...APPROVED, control_id: a['Control in the RCM'],
  system_id: sysId(a['Source system']), technical_name: a['Technical name'], data_fields: DF[a['Control ID']] ?? null }))
const aiUses = read('11 AI register.xlsx', 'AI register').map(a => ({ id: a['AI ID'], ref: a['AI ID'], name: a.Name, ...APPROVED, owner_person_id: byName(a.Owner),
  documentation_url: null, system_id: 'SYS-ERP', kind: a['Type of AI use'], data_fields: DF[a['AI ID']] ?? null }))
const so = read('12 Service organisations.xlsx', 'Providers')
const serviceOrgs = so.map(s => ({ id: s['Vendor ID'], ref: s['Vendor ID'], name: s['Service organisation'], ...APPROVED, soc_report: s['SOC report'], soc_period_start: s['SOC period start'],
  soc_period_end: s['SOC period end'], bridge_letter_until: s['Bridge letter covers to'], opinion: s.Opinion, exceptions: s['Exceptions noted'], services: s['Services provided'],
  subservice_orgs: s['Subservice organisations'], where_used: s['Where it is used (segments, entities)'], controls_in_place: s['Controls in place, when there is no SOC 1 report'] || null,
  relationship_owner_person_id: byName(s['Relationship owner (signs off first)']), controls: list(s['Controls that use it']) }))
// The four CUECs of document 16, each met by one of the example team's controls.
const cuecs = [['CUEC-1', 'User access to the ERP is approved and reviewed by the company', 'GL-JE-05'], ['CUEC-2', 'Data sent to the ERP is complete and accurate', 'AR-REC-01'],
  ['CUEC-3', 'Reports used from the ERP are checked by the company', 'IC-REC-10'], ['CUEC-4', 'The company reviews the vendor’s release notes before each release', 'TR-BANK-07']]
  .map(([r, d, c]) => ({ id: r, ref: r, description: d, ...APPROVED, service_org_id: 'SO-001', control_id: c }))

// What each control relies on: systems, reports, interfaces, AI, automated controls and the service organisation.
const dependencies = [
  ...rcm.flatMap(r => list(r['Source systems']).map(s => ({ control_id: r['Control ID'], kind: 'system', target_id: ref(s) }))),
  ...reports.flatMap(r => r.controls.map(c => ({ control_id: c, kind: 'report', target_id: r.id }))),
  ...interfaces.flatMap(i => i.controls.map(c => ({ control_id: c, kind: 'interface', target_id: i.id }))),
  ...serviceOrgs.flatMap(s => s.controls.map(c => ({ control_id: c, kind: 'service_org', target_id: s.id }))),
  { control_id: 'AR-REC-01', kind: 'ai_use', target_id: 'AI-003' }, { control_id: 'AR-CASH-08', kind: 'ai_use', target_id: 'AGT-007' }
].filter(d => controls.some(c => c.id === d.control_id) && d.target_id)

const scopeRows = read('05 Scoping FY2026.xlsx', 'Scoping FY2026')
const scope = scopeRows.filter(s => yes(s['In scope']) && !s.Account).map(s => ({ entity_id: s.Entity, fsli_id: fsliId(s.FSLI) }))
const filedFslis = read('06 FSLIs as filed.xlsx', 'FSLIs as filed').map(f => ({ name: f.FSLI, filing: f.Filing }))
const flowcharts = [{ id: 'FC-019', ref: 'FC-019', title: 'Receivables reconciliation', process_id: 'OTC', version: 2, status: 'draft', approved_at: null, sod_waived: false }]
const flowchartControls = [{ flowchart_id: 'FC-019', control_id: 'AR-REC-01' }]
const workflows = [{ id: 'WF-AR-REC-01', control_id: 'AR-REC-01', ...APPROVED }]

// Every id the database would give a record is a UUID; here each is made from the record's own reference, so it
// stays the same each time the bundle is built. uid lists them, reference to UUID, for the demo's own data.
const crypto = require('crypto')
const uid = {}
const U = ref => { if (ref == null || ref === '') return ref; const h = crypto.createHash('md5').update('perfirma-demo:' + ref).digest('hex')
  const u = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; uid[ref] = u; return u }
const ID = /^(id|.+_id)$/; const KEEP = new Set(['employee_id', 'manager_id'])
const uuids = rows => rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, ID.test(k) && !KEEP.has(k) && typeof v === 'string' ? U(v) : v])))
const org0 = { entities, fslis, accounts, processes, fsliProcess, people, controls, controlScope, dependencies, scope, riskAssessments: [], flowcharts, flowchartControls, workflows,
  systems, reports, interfaces, serviceOrgs, cuecs, aiUses, controlPeople, automatedControls }
for (const k of Object.keys(org0)) org0[k] = uuids(org0[k])
const org = { ...org0, uid, name: 'Example Retail Group', fiscalYear: 2026, scopeAccounts: [], datasets: [], filedFslis, signoffs: [], bots: [] }
fs.writeFileSync(path.join(__dirname, 'org.json'), JSON.stringify(org, null, 1))
console.log(Object.entries(org).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(' · '))
