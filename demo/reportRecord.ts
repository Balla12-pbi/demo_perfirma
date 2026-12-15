// @ts-nocheck
// The key report record (the "Key report record v2" design), drawn into the demo. Its markup is reportRecord.html,
// the design's own; its logic below is the design's, filled with each report's details; the end stands in for the
// design tool's runtime.

// Each report in the example company's Report (IPE) inventory, in the design's shape. Who owns it, the ERP it runs in,
// its type, its completeness and accuracy procedure and the controls that use it come from the example (samples/example);
// the fields, tables and technical names are drafted to match. The page shows the one in ?id=, else RPT-014.
const ITGC = { id: 'ITGC', text: 'ERP access and change management' }
const CTL = { 'AR-REC-01': ['Monthly AR sub-ledger to GL reconciliation', 'control'], 'AR-CASH-08': ['Unapplied cash review', '/control/dce4ed13-fe26-466e-8d05-3aa372cb177a'],
  'FX-REV-09': ['FX revaluation review', '/control/62e44be7-6690-4efd-814e-f0703cc4e94d'], 'IC-REC-10': ['Intercompany reconciliation', '/control/e9989cb0-3d92-4a5a-83c9-a51c8bb1f2ee'],
  'GL-JE-05': ['Manual journal entry review', '/control/90de81b2-2138-4994-8aa2-8a6d0100cd67'], 'REV-CUT-06': ['Revenue cut-off testing', '/control/6c1d0d87-e1e9-4a95-8167-505367b68c27'] }
const ERP = ['ERP', 'SaaS · ITGCs in scope']
const RUN = ['Run date and parameters', 'System · added at run time']
const HEAD = ['Report header', 'Created at run time']
const STD = { typeBadge: 'Standard report', logic: 'Standard, not modified', baselined: 'Not needed · standard report', relyHead: 'Rely on ITGCs.', relyText: 'Standard report, not modified: check the parameters at each use.' }
const base = (r) => ({ it: 'Dana Brooks', itIn: 'DB', srcSys: 'ERP (cloud, SaaS), no reporting tool', itgc: 'In scope, SaaS with a service organisation report', nextReview: 'Apr 2027',
  controls: r.ctl.map((id) => ({ id, name: CTL[id][0], go: CTL[id][1] })), keyOf: r.rows.filter((x) => x[1]).length + ' key of ' + r.rows.length,
  submitted: 'Submitted by the IT owner on 22 Apr 2026 · Reviewed and approved by ' + r.bo + ' on 30 Apr 2026', ...r })
const REPORTS = {
  '71899ffb-22f8-4660-80e4-fb1c8bdd95a9': base({ ref: 'RPT-014', name: 'Aged debtors (customer open items)', bo: 'Alex Patel', boIn: 'AP', ...STD, tech: 'AR_AGED_OPEN_ITEMS', modified: 'Not modified · standard',
    ctl: ['AR-REC-01', 'AR-CASH-08'],
    flow: [['Customer number', 'Raw'], ['Invoice number', 'Raw'], ['Open amount', 'Raw · per open item'], ['Company code', 'Raw'], RUN,
      ['CUSTOMERS', 'Customer master'], ['AR_OPEN_ITEMS', 'Open invoices and credits'], ['COMPANY_CODES', 'Legal entities'], HEAD, ERP, ['AR_AGED_OPEN_ITEMS', 'Standard · not modified']],
    tables: 'CUSTOMERS · AR_OPEN_ITEMS · COMPANY_CODES',
    purpose: 'Every open customer invoice and credit, by customer and age, at the month-end key date.',
    onlyIf: 'Only if the key date and company codes match the period.', chips: ['Customer no.', 'Invoice no.', 'Open amount', 'Company code', 'Run date'],
    keep: ['1 Parameters screenshot', '2 Full report', '3 Total agrees to GL', '4 Lines recalculated'], techLine: 'standard report, ITGCs in scope, not modified',
    rows: [
      ['Customer number', true, 'Raw', 'Code of each customer in the customer master', 'CUSTOMERS', 'ERP', false, [ITGC, { id: 'AR-CASH-08', text: 'cash matched to the right customer' }]],
      ['Customer name', false, 'Raw', 'Name of the customer, for reading only', 'CUSTOMERS', 'ERP', false, [ITGC]],
      ['Company code', true, 'Raw', 'GB10 Retail UK or IE10 Retail Ireland', 'COMPANY_CODES', 'ERP', false, [ITGC, { id: 'Use', text: 'both company codes selected at each run' }]],
      ['Invoice number', true, 'Raw', 'The invoice or credit note, as numbered by the ERP', 'AR_OPEN_ITEMS', 'ERP', false, [ITGC, { id: 'AR-REC-01', text: 'lines recalculated to the total' }]],
      ['Document date', false, 'Raw', 'Date the invoice or credit was raised', 'AR_OPEN_ITEMS', 'ERP', false, [ITGC]],
      ['Due date', false, 'Raw', 'From the customer’s payment terms', 'AR_OPEN_ITEMS', 'ERP', false, [ITGC]],
      ['Open amount', true, 'Raw', 'What is still owed on each item', 'AR_OPEN_ITEMS', 'ERP', false, [ITGC, { id: 'AR-REC-01', text: 'total agreed to the GL balance (120000)' }]],
      ['Currency', false, 'Raw', 'Currency the amount is in', 'AR_OPEN_ITEMS', 'ERP', false, [ITGC]],
      ['Ageing bucket', false, 'Calculated', 'Days past due at the key date, in 30-day bands', 'Report logic', 'calculated at run time', false, [ITGC, { id: 'AR-CASH-08', text: 'old unapplied items followed up' }]],
      ['Run date and parameters', true, 'System', 'When the report ran, by whom, with which parameters', 'Report header', 'ERP at run time', false, [ITGC, { id: 'Use', text: 'parameters screenshot kept' }]]] }),
  '23f6cf81-2689-4487-8b08-3e8d7faa527c': base({ ref: 'RPT-015', name: 'GL balance display', bo: 'Sam Ortiz', boIn: 'SO', ...STD, tech: 'GL_BALANCE_DISPLAY', modified: 'Not modified · standard',
    ctl: ['AR-REC-01', 'FX-REV-09', 'IC-REC-10'],
    flow: [['Account number', 'Raw'], ['Company code', 'Raw'], ['Closing balance', 'Calculated · opening + activity'], ['Period', 'Raw'], RUN,
      ['GL_ACCOUNTS', 'Chart of accounts'], ['GL_BALANCES', 'Balances by period'], ['GL_PERIODS', 'Period status'], HEAD, ERP, ['GL_BALANCE_DISPLAY', 'Standard · not modified']],
    tables: 'GL_ACCOUNTS · GL_BALANCES · GL_PERIODS · FX_RATES (external feed)',
    purpose: 'Balance of each GL account, by company code, for one period.',
    onlyIf: 'Only if the period and company codes match.', chips: ['Account no.', 'Company code', 'Period', 'Closing balance', 'Run date'],
    keep: ['1 Parameters screenshot', '2 Full PDF', '3 Total agrees to TB'], techLine: 'standard report, ITGCs in scope, not modified',
    rows: [
      ['Account number', true, 'Raw', 'Code of each account in the chart of accounts', 'GL_ACCOUNTS', 'ERP', false, [ITGC, { id: 'AR-REC-01', text: 'AR control account 120000 selected' }]],
      ['Account description', false, 'Raw', 'Name of the account, for reading only', 'GL_ACCOUNTS', 'ERP', false, [ITGC]],
      ['Company code', true, 'Raw', 'Company the balance belongs to', 'GL_BALANCES', 'ERP', false, [ITGC, { id: 'IC-REC-10', text: 'both sides of each intercompany balance' }]],
      ['Period', true, 'Raw', 'Month the balance relates to', 'GL_PERIODS', 'ERP', false, [ITGC, { id: 'Use', text: 'period agreed at each use' }]],
      ['Currency', false, 'Raw', 'Currency the amount is in', 'GL_BALANCES', 'ERP', false, [ITGC]],
      ['FX rate', false, 'Raw', 'Month-end rate to group currency', 'FX_RATES', 'Rate provider, daily feed', true, [{ id: 'FX-REV-09', text: 'month-end rates and revaluation reviewed' }]],
      ['Opening balance', false, 'Raw', 'Closing balance of the prior month', 'GL_BALANCES', 'ERP', false, [ITGC, { id: 'AR-REC-01', text: 'prior month reconciled' }]],
      ['Period activity', false, 'Calculated', 'Sum of the journals posted in the month', 'GL_BALANCES', 'from posted journal lines', false, [ITGC, { id: 'GL-JE-05', text: 'manual journals reviewed' }]],
      ['Closing balance', true, 'Calculated', 'Opening balance plus period activity', 'Report logic', 'calculated at run time', false, [ITGC, { id: 'Use', text: 'agreed to the trial balance at each use' }]],
      ['Run date and parameters', true, 'System', 'When the report ran, by whom, with which parameters', 'Report header', 'ERP at run time', false, [ITGC, { id: 'Use', text: 'screenshot kept as evidence' }]]] }),
  '95fb43c1-fbe7-4e0d-8fdc-556f03434836': base({ ref: 'RPT-021', name: 'Journal listing', bo: 'Sam Ortiz', boIn: 'SO', ...STD, tech: 'GL_JOURNAL_LIST', modified: 'Not modified · standard',
    ctl: ['GL-JE-05'],
    flow: [['Journal number', 'Raw'], ['Account number', 'Raw'], ['Amount', 'Raw · per journal line'], ['Posted by', 'Raw'], RUN,
      ['JOURNAL_HEADERS', 'One row per journal'], ['JOURNAL_LINES', 'Debits and credits'], ['USERS', 'User master'], HEAD, ERP, ['GL_JOURNAL_LIST', 'Standard · not modified']],
    tables: 'JOURNAL_HEADERS · JOURNAL_LINES · USERS',
    purpose: 'Every journal posted in the period, with who posted and who approved it.',
    onlyIf: 'Only if the row count agrees to the journal register.', chips: ['Journal no.', 'Account no.', 'Amount', 'Posted by', 'Run date'],
    keep: ['1 Parameters screenshot', '2 Full listing', '3 Row count agrees', '4 Manual journals filter'], techLine: 'standard report, ITGCs in scope, not modified',
    rows: [
      ['Journal number', true, 'Raw', 'The journal, as numbered by the ERP', 'JOURNAL_HEADERS', 'ERP', false, [ITGC, { id: 'Use', text: 'row count agreed to the journal register' }]],
      ['Journal type', false, 'Raw', 'Manual, recurring or system journal', 'JOURNAL_HEADERS', 'ERP', false, [ITGC, { id: 'GL-JE-05', text: 'manual journals selected for review' }]],
      ['Posting date', false, 'Raw', 'Date the journal was posted', 'JOURNAL_HEADERS', 'ERP', false, [ITGC]],
      ['Period', false, 'Raw', 'Month the journal posts to', 'JOURNAL_HEADERS', 'ERP', false, [ITGC]],
      ['Account number', true, 'Raw', 'Account each line posts to', 'JOURNAL_LINES', 'ERP', false, [ITGC]],
      ['Amount', true, 'Raw', 'Debit or credit on each line', 'JOURNAL_LINES', 'ERP', false, [ITGC, { id: 'GL-JE-05', text: 'journals over the threshold reviewed' }]],
      ['Posted by', true, 'Raw', 'User who posted the journal', 'USERS', 'ERP', false, [ITGC, { id: 'GL-JE-05', text: 'preparer is not the approver' }]],
      ['Approved by', false, 'Raw', 'User who approved the journal', 'USERS', 'ERP', false, [ITGC]],
      ['Manual flag', false, 'Calculated', 'Journal not created by a system process', 'Report logic', 'calculated at run time', false, [ITGC]],
      ['Run date and parameters', true, 'System', 'When the report ran, by whom, with which parameters', 'Report header', 'ERP at run time', false, [ITGC, { id: 'Use', text: 'parameters screenshot kept' }]]] }),
  '9b54a3b8-0382-4767-8b50-a12c62cffea7': base({ ref: 'RPT-030', name: 'Revenue cut-off report', bo: 'Priya Shah', boIn: 'PS', typeBadge: 'Custom report', logic: 'Custom', tech: 'Z_REV_CUTOFF_01',
    modified: '12 Mar 2026', baselined: 'Yes · baseline test, Mar 2026', relyHead: 'Rely on ITGCs and the baseline.', relyText: 'Re-baseline if the report changes.',
    ctl: ['REV-CUT-06'],
    flow: [['Customer number', 'Raw'], ['Invoice number', 'Raw'], ['Net amount', 'Raw · per invoice'], ['Delivery date', 'Raw'], RUN,
      ['CUSTOMERS', 'Customer master'], ['BILLING_DOCS', 'Invoices'], ['DELIVERIES', 'Goods issued'], HEAD, ERP, ['Z_REV_CUTOFF_01', 'Custom · baselined Mar 2026']],
    tables: 'CUSTOMERS · BILLING_DOCS · DELIVERIES',
    purpose: 'Invoices either side of the period end, with the date each was delivered.',
    onlyIf: 'Only if last modified is 12 Mar 2026.', chips: ['Customer no.', 'Invoice no.', 'Net amount', 'Delivery date', 'Run date'],
    keep: ['1 Parameters screenshot', '2 Full report', '3 Sample agreed to billing', '4 Cut-off exceptions'], techLine: 'custom report, ITGCs in scope, baselined Mar 2026',
    rows: [
      ['Customer number', true, 'Raw', 'Code of each customer in the customer master', 'CUSTOMERS', 'ERP', false, [ITGC]],
      ['Customer name', false, 'Raw', 'Name of the customer, for reading only', 'CUSTOMERS', 'ERP', false, [ITGC]],
      ['Invoice number', true, 'Raw', 'The invoice or credit note, as numbered by the ERP', 'BILLING_DOCS', 'ERP', false, [ITGC, { id: 'REV-CUT-06', text: 'sample agreed to the billing platform' }]],
      ['Invoice date', false, 'Raw', 'Date the invoice was raised', 'BILLING_DOCS', 'ERP', false, [ITGC]],
      ['Delivery date', true, 'Raw', 'Date the goods were issued', 'DELIVERIES', 'ERP', false, [ITGC, { id: 'REV-CUT-06', text: 'delivery agreed to proof of delivery' }]],
      ['Net amount', true, 'Raw', 'Invoice value before tax', 'BILLING_DOCS', 'ERP', false, [ITGC, { id: 'REV-CUT-06', text: 'amount agreed to the billing platform' }]],
      ['Currency', false, 'Raw', 'Currency the amount is in', 'BILLING_DOCS', 'ERP', false, [ITGC]],
      ['Days invoice to delivery', false, 'Calculated', 'Delivery date less invoice date', 'Report logic', 'calculated at run time', false, [{ id: 'Baseline', text: 'report logic tested Mar 2026' }]],
      ['Cut-off flag', false, 'Calculated', 'Invoice and delivery fall in different periods', 'Report logic', 'calculated at run time', false, [{ id: 'Baseline', text: 'report logic tested Mar 2026' }, { id: 'REV-CUT-06', text: 'each flagged invoice investigated' }]],
      ['Run date and parameters', true, 'System', 'When the report ran, by whom, with which parameters', 'Report header', 'ERP at run time', false, [ITGC, { id: 'Use', text: 'parameters screenshot kept' }]]] })
}
let RID = '71899ffb-22f8-4660-80e4-fb1c8bdd95a9'
let R = REPORTS['71899ffb-22f8-4660-80e4-fb1c8bdd95a9']
// The design tool's runtime, in brief: a component's state and setState, and its markup drawn from renderVals().
class DCLogic { constructor (props) { this.props = props } setState (o) { this.state = { ...this.state, ...o }; this.draw() } }

class Component extends DCLogic {
  state = { view: 'overview', controlsOpen: false, fieldsOpen: false, evidenceOpen: false, editVis: false, visPending: false, vis: { purpose: true, fields: true, evidence: true, tech: false, flow: false }, visDraft: { purpose: true, fields: true, evidence: true, tech: false, flow: false } };
  visVals() {
    const s = this.state;
    const cur = s.editVis ? s.visDraft : s.vis;
    const defs = [['owners', 'Owners and who to ask', true], ['purpose', 'What it\'s for', false], ['reliance', 'Can I rely on it?', true], ['fields', 'Tested fields', false], ['keep', 'What to keep', true], ['evidence', 'Evidence example', false], ['issue', 'Report an issue', true], ['tech', 'Technical attributes', false], ['flow', 'Data flow diagram', false]];
    const toggles = defs.map((d) => {
      const on = d[2] || !!cur[d[0]];
      return {
        label: d[1], locked: d[2], free: !d[2], on,
        trackStyle: 'width: 36px; height: 20px; border-radius: 999px; padding: 2px; box-sizing: border-box; display: flex; transition: background .2s; background: ' + (on ? '#4D6A61' : '#C9D5C1') + '; justify-content: ' + (on ? 'flex-end' : 'flex-start') + ';',
        flip: () => this.setState({ visDraft: { ...this.state.visDraft, [d[0]]: !this.state.visDraft[d[0]] } })
      };
    });
    const p = (k) => !!cur[k];
    const pend = s.visPending;
    return {
      toggles, editing: s.editVis, notEditing: !s.editVis, signed: !pend, pending: pend,
      startEdit: () => this.setState({ editVis: true, visDraft: { ...this.state.vis } }),
      cancelEdit: () => this.setState({ editVis: false }),
      submitVis: () => this.setState({ vis: { ...this.state.visDraft }, editVis: false, visPending: true }),
      pPurpose: p('purpose'), pFields: p('fields'), pNever: p('never'), pEvidence: p('evidence'), pTech: p('tech'), pFlow: p('flow'),
      visChip: pend ? 'Changes waiting for sign-off' : 'Validated',
      visChipStyle: 'font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; ' + (pend ? 'background: #FDF0E1; color: #6B3600;' : 'background: #EEF1E8; color: #0F5034;'),
      step1: pend ? 'Updated' : 'Drafted', step1Date: pend ? '12 Nov 2026' : '10 Nov 2026',
      previewNote: s.editVis ? 'Preview updates as you switch items on or off.' : (pend ? 'Showing the proposed view (v1.1), not yet live.' : 'This is what operators see today.'),
      viewVersion: pend ? 'Operator view v1.1 draft · v1.0 stays live until signed off' : 'Operator view v1.0 · re-validate whenever this record changes'
    };
  }
  renderVals() {
    const s = this.state;
    const flip = (k) => () => this.setState({ [k]: !this.state[k] });
    const chev = (open) => 'flex: none; transition: transform .2s; transform: rotate(' + (open ? 180 : 0) + 'deg);';
    const pill = (bg, fg) => 'display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: ' + bg + '; color: ' + fg + ';';
    const typeStyles = { Raw: pill('#F1EBDF', '#2F4A43'), Calculated: pill('#EEF1E8', '#2F4A43'), System: pill('#EEF1E8', '#2F4A43') };
    const rows = R.rows;
    const shown = s.keyOnly ? rows.filter((r) => r[1]) : rows;
    const fieldRows = shown.map((r) => ({
      name: r[0], key: r[1], type: r[2], typeStyle: typeStyles[r[2]], desc: r[3], table: r[4], system: r[5],
      srcType: r[6] ? 'External' : 'Internal', srcStyle: r[6] ? pill('#FDF0E1', '#6B3600') : pill('#EEF1E8', '#0F5034'),
      controls: r[7],
      rowStyle: 'display: grid; grid-template-columns: 1.3fr 0.8fr 1.9fr 1.4fr 0.8fr 2.2fr; align-items: start; border-bottom: 1px solid #F1EBDF;'
    }));
    return {
      keyOnly: !!s.keyOnly,
      toggleKeyOnly: () => this.setState({ keyOnly: !this.state.keyOnly }),
      keyTrack: 'width: 36px; height: 20px; border-radius: 999px; padding: 2px; box-sizing: border-box; display: flex; transition: background .2s; background: ' + (s.keyOnly ? '#B35C00' : '#C9D5C1') + '; justify-content: ' + (s.keyOnly ? 'flex-end' : 'flex-start') + ';',
      fieldCountText: s.keyOnly ? 'Showing ' + R.rows.filter((r) => r[1]).length + ' key fields of ' + R.rows.length : 'Showing all ' + R.rows.length + ' fields',
      isFull: s.view === 'full', isOperator: s.view === 'operator', operatorHref: '#/guide/report/' + RID,
      editingRec: !!s.editRec, notEditingRec: !s.editRec,
      startRecEdit: () => this.setState({ editRec: true }), cancelRecEdit: () => this.setState({ editRec: false }),
      isOverview: s.view === 'overview', showOverview: () => this.setState({ view: 'overview' }),
      ovBtnStyle: 'display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 10px 14px; border-radius: 14px; cursor: pointer; font-family: inherit; color: #243A34; ' + (s.view === 'overview' ? 'background: #FFFFFF; border: 2px solid #2F4A43;' : 'background: #F1EBDF; border: 2px solid transparent; opacity: 0.85;'),
      showFull: () => this.setState({ view: 'full' }), showOperator: () => this.setState({ view: 'operator' }),
      fullBtnStyle: 'display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 10px 14px; border-radius: 14px; cursor: pointer; font-family: inherit; color: #243A34; ' + (s.view === 'full' ? 'background: #FFFFFF; border: 2px solid #B35C00;' : 'background: #F1EBDF; border: 2px solid transparent; opacity: 0.85;'),
      opBtnStyle: 'display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 10px 14px; border-radius: 14px; cursor: pointer; font-family: inherit; color: #243A34; ' + (s.view === 'operator' ? 'background: #FFFFFF; border: 2px solid #4D6A61;' : 'background: #F1EBDF; border: 2px solid transparent; opacity: 0.85;'),
      fieldRows, R,
      ...this.visVals(),
      accent: this.props.accent ?? '#4D6A61',
      controlsOpen: s.controlsOpen, fieldsOpen: s.fieldsOpen, evidenceOpen: s.evidenceOpen,
      toggleControls: flip('controlsOpen'), toggleFields: flip('fieldsOpen'), toggleEvidence: flip('evidenceOpen'),
      controlsChevron: chev(s.controlsOpen), fieldsChevron: chev(s.fieldsOpen),
      evidenceLabel: s.evidenceOpen ? 'Hide evidence examples' : 'See what good evidence looks like'
    };
  }
}

// Drawing the template: {{name}} and {{a.b}} values, sc-if (shown when its value is true), sc-for (once per item,
// the item named by "as"), and on… attributes bound to the functions renderVals() returns.
const RE = /\{\{\s*([^}]+?)\s*\}\}/g
const look = (expr, sc) => { if (expr === 'true') return true; if (expr === 'false') return false
  return expr.split('.').reduce((o, k) => (o == null ? undefined : o[k]), sc) }
const fill = (txt, sc) => txt.replace(RE, (_, e) => { const v = look(e, sc); return v == null ? '' : String(v) })
const first = (v) => { RE.lastIndex = 0; const m = RE.exec(v); RE.lastIndex = 0; return m[1] }
function out (node, sc) {
  if (node.nodeType === 3) return [document.createTextNode(fill(node.data, sc))]
  if (node.nodeType !== 1) return []
  const tag = node.localName
  if (tag === 'sc-if') return look(first(node.getAttribute('value')), sc) ? kids(node, sc) : []
  if (tag === 'sc-for') { const as = node.getAttribute('as'); return (look(first(node.getAttribute('list')), sc) || []).flatMap(item => kids(node, { ...sc, [as]: item })) }
  const el = node.cloneNode(false)
  for (const a of [...node.attributes]) {
    if (a.name.startsWith('hint-')) { el.removeAttribute(a.name); continue }
    if (!a.value.includes('{{')) continue
    if (a.name.startsWith('on')) { el.removeAttribute(a.name); const fn = look(first(a.value), sc); if (typeof fn === 'function') el.addEventListener(a.name.slice(2).toLowerCase(), fn); continue }
    el.setAttribute(a.name, fill(a.value, sc))
  }
  for (const k of kids(node, sc)) el.appendChild(k)
  return [el]
}
const kids = (node, sc) => [...node.childNodes].flatMap(n => out(n, sc))

/** Draws the record for one report into root; a control under "Used in these controls" calls go with where it opens. */
export function mountReport (root, template, id, go) {
  RID = REPORTS[id] ? id : '71899ffb-22f8-4660-80e4-fb1c8bdd95a9'; R = REPORTS[RID]
  const t = document.createElement('template'); t.innerHTML = template
  const C = new Component({ accent: '#4D6A61' })
  C.draw = () => { const y = scrollY; root.replaceChildren(...kids(t.content, C.renderVals())); scrollTo(0, y) }
  root.onclick = (e) => { const a = e.target.closest && e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.getAttribute('data-go')) } }
  C.draw()
}
