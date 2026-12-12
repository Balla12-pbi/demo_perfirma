// The key data recorded on the example's reports, interfaces, automated controls and AI uses (their "data fields"),
// which the Data page gathers into the data inventory. The example's spreadsheets do not hold them, so they are
// drafted here to match each record: the reports' fields are the ones their key report records show (report.html).
// A field: its name, whether a control relies on it (key), raw / calculated / system, what it means, where it comes
// from, and any controls over it besides the record's own. "Posted by" is defined differently on purpose (IF-009 says
// uploaded), so the page shows how it flags a definition that disagrees between records.
const F = (field, key, type, definition, source, controls = '') => ({ field, key, type, definition, source, controls })

module.exports = {
  // Reports (IPE)
  'RPT-014': [
    F('Customer number', true, 'raw', 'Code of each customer in the customer master', 'ERP · CUSTOMERS', 'AR-CASH-08'),
    F('Customer name', false, 'raw', 'Name of the customer, for reading only', 'ERP · CUSTOMERS'),
    F('Company code', true, 'raw', 'GB10 Retail UK or IE10 Retail Ireland', 'ERP · COMPANY_CODES'),
    F('Invoice number', true, 'raw', 'The invoice or credit note, as numbered by the ERP', 'ERP · AR_OPEN_ITEMS'),
    F('Document date', false, 'raw', 'Date the invoice or credit was raised', 'ERP · AR_OPEN_ITEMS'),
    F('Due date', false, 'raw', 'From the customer’s payment terms', 'ERP · AR_OPEN_ITEMS'),
    F('Open amount', true, 'raw', 'What is still owed on each item', 'ERP · AR_OPEN_ITEMS'),
    F('Currency', false, 'raw', 'Currency the amount is in', 'ERP · AR_OPEN_ITEMS'),
    F('Ageing bucket', false, 'calculated', 'Days past due at the key date, in 30-day bands', 'Report logic', 'AR-CASH-08'),
    F('Run date and parameters', true, 'system', 'When the report ran, by whom, with which parameters', 'ERP at run time')],
  'RPT-015': [
    F('Account number', true, 'raw', 'Code of each account in the chart of accounts', 'ERP · GL_ACCOUNTS'),
    F('Account description', false, 'raw', 'Name of the account, for reading only', 'ERP · GL_ACCOUNTS'),
    F('Company code', true, 'raw', 'GB10 Retail UK or IE10 Retail Ireland', 'ERP · COMPANY_CODES'),
    F('Period', true, 'raw', 'Month the balance relates to', 'ERP · GL_PERIODS'),
    F('Currency', false, 'raw', 'Currency the amount is in', 'ERP · GL_BALANCES'),
    F('FX rate', false, 'raw', 'Month-end rate to group currency', 'Rate provider, daily feed (IF-012)', 'FX-REV-09'),
    F('Opening balance', false, 'raw', 'Closing balance of the prior month', 'ERP · GL_BALANCES'),
    F('Period activity', false, 'calculated', 'Sum of the journals posted in the month', 'ERP · GL_BALANCES', 'GL-JE-05'),
    F('Closing balance', true, 'calculated', 'Opening balance plus period activity', 'Report logic'),
    F('Run date and parameters', true, 'system', 'When the report ran, by whom, with which parameters', 'ERP at run time')],
  'RPT-021': [
    F('Journal number', true, 'raw', 'The journal, as numbered by the ERP', 'ERP · JOURNAL_HEADERS'),
    F('Journal type', false, 'raw', 'Manual, recurring or system journal', 'ERP · JOURNAL_HEADERS'),
    F('Posting date', false, 'raw', 'Date the journal was posted', 'ERP · JOURNAL_HEADERS'),
    F('Period', false, 'raw', 'Month the balance relates to', 'ERP · GL_PERIODS'),
    F('Account number', true, 'raw', 'Code of each account in the chart of accounts', 'ERP · GL_ACCOUNTS'),
    F('Amount', true, 'raw', 'Debit or credit on each journal line', 'ERP · JOURNAL_LINES'),
    F('Posted by', true, 'raw', 'User who posted the journal', 'ERP · USERS'),
    F('Approved by', false, 'raw', 'User who approved the journal', 'ERP · USERS', 'AC-020'),
    F('Manual flag', false, 'calculated', 'Journal not created by a system process', 'Report logic'),
    F('Run date and parameters', true, 'system', 'When the report ran, by whom, with which parameters', 'ERP at run time')],
  'RPT-030': [
    F('Customer number', true, 'raw', 'Code of each customer in the customer master', 'ERP · CUSTOMERS'),
    F('Customer name', false, 'raw', 'Name of the customer, for reading only', 'ERP · CUSTOMERS'),
    F('Invoice number', true, 'raw', 'The invoice or credit note, as numbered by the ERP', 'ERP · BILLING_DOCS'),
    F('Invoice date', false, 'raw', 'Date the invoice was raised', 'ERP · BILLING_DOCS'),
    F('Delivery date', true, 'raw', 'Date the goods were issued', 'ERP · DELIVERIES'),
    F('Net amount', true, 'raw', 'Invoice value before tax', 'ERP · BILLING_DOCS'),
    F('Currency', false, 'raw', 'Currency the amount is in', 'ERP · BILLING_DOCS'),
    F('Days invoice to delivery', false, 'calculated', 'Delivery date less invoice date', 'Report logic'),
    F('Cut-off flag', false, 'calculated', 'Invoice and delivery fall in different periods', 'Report logic'),
    F('Run date and parameters', true, 'system', 'When the report ran, by whom, with which parameters', 'ERP at run time')],

  // Interfaces
  'IF-003': [
    F('Bank account', true, 'raw', 'The company’s account the statement is for', 'Bank statement file'),
    F('Statement date', true, 'raw', 'Day the statement covers', 'Bank statement file'),
    F('Transaction amount', true, 'raw', 'Each receipt or payment on the statement', 'Bank statement file', 'TR-BANK-07'),
    F('Payer reference', false, 'raw', 'Reference the customer gave with the payment', 'Bank statement file', 'AR-CASH-08'),
    F('Statement balance', true, 'raw', 'Balance at the end of the statement day', 'Bank statement file', 'TR-BANK-07')],
  'IF-012': [
    F('Source currency', true, 'raw', 'Currency the rate converts from', 'Rate provider, daily feed'),
    F('FX rate', true, 'raw', 'Month-end rate to group currency', 'Rate provider, daily feed'),
    F('Rate date', true, 'raw', 'Day the rate applies to', 'Rate provider, daily feed')],
  'IF-007': [
    F('Employee number', true, 'raw', 'Employee the cost belongs to', 'Payroll provider'),
    F('Cost centre', true, 'raw', 'Where the cost is charged', 'Payroll provider'),
    F('Gross pay', true, 'raw', 'Pay before deductions, per employee', 'Payroll provider'),
    F('Period', true, 'raw', 'Month the balance relates to', 'Payroll provider')],
  'IF-005': [
    F('Invoice number', true, 'raw', 'The invoice or credit note, as numbered by the ERP', 'Billing platform'),
    F('Customer number', true, 'raw', 'Code of each customer in the customer master', 'Billing platform'),
    F('Invoice date', true, 'raw', 'Date the invoice was raised', 'Billing platform'),
    F('Net amount', true, 'raw', 'Invoice value before tax', 'Billing platform'),
    F('Tax amount', false, 'raw', 'VAT on the invoice', 'Billing platform')],
  'IF-009': [
    F('Journal number', true, 'raw', 'The journal, as numbered by the ERP', 'Upload template'),
    F('Account number', true, 'raw', 'Code of each account in the chart of accounts', 'Upload template'),
    F('Amount', true, 'raw', 'Debit or credit on each journal line', 'Upload template'),
    F('Posted by', true, 'raw', 'User who uploaded the journal', 'ERP · USERS')],
  'IF-010': [
    F('Account number', true, 'raw', 'Code of each account in the chart of accounts', 'ERP · GL_ACCOUNTS'),
    F('Company code', true, 'raw', 'GB10 Retail UK or IE10 Retail Ireland', 'ERP · COMPANY_CODES'),
    F('Closing balance', true, 'calculated', 'Opening balance plus period activity', 'ERP · GL_BALANCES'),
    F('Open amount', true, 'raw', 'What is still owed on each item', 'ERP · AR_OPEN_ITEMS'),
    F('Period', true, 'raw', 'Month the balance relates to', 'ERP · GL_PERIODS')],
  'IF-014': [
    F('Account number', true, 'raw', 'Code of each account in the chart of accounts', 'ERP · GL_ACCOUNTS'),
    F('Closing balance', true, 'calculated', 'Opening balance plus period activity', 'ERP · GL_BALANCES'),
    F('Period', true, 'raw', 'Month the balance relates to', 'ERP · GL_PERIODS')],
  'IF-015': [
    F('Closing balance', true, 'calculated', 'Opening balance plus period activity', 'Data warehouse'),
    F('Reporting line', false, 'calculated', 'Financial statement line the account maps to', 'Data warehouse mapping')],

  // Automated controls
  'AC-020': [
    F('Approved by', true, 'raw', 'User who approved the journal', 'ERP · USERS'),
    F('Posted by', true, 'raw', 'User who posted the journal', 'ERP · USERS'),
    F('Approval limit', true, 'raw', 'Most each approver may approve', 'ERP · workflow settings')],
  'AC-031': [
    F('Asset number', true, 'raw', 'Each asset in the fixed asset register', 'ERP · ASSETS'),
    F('Useful life', true, 'raw', 'Months the asset is depreciated over', 'ERP · ASSETS'),
    F('Depreciation charge', true, 'calculated', 'Cost over useful life, for the month', 'ERP · depreciation run')],

  // AI uses
  'AI-003': [
    F('Closing balance', true, 'calculated', 'Opening balance plus period activity', 'Reconciliation tool (IF-010)'),
    F('Open amount', true, 'raw', 'What is still owed on each item', 'Reconciliation tool (IF-010)'),
    F('Difference explanation', false, 'calculated', 'Suggested reason for each reconciling difference, checked by the preparer', 'AI-003 output')],
  'AGT-007': [
    F('Transaction amount', true, 'raw', 'Each receipt or payment on the statement', 'Bank statement feed (IF-003)'),
    F('Payer reference', true, 'raw', 'Reference the customer gave with the payment', 'Bank statement feed (IF-003)'),
    F('Invoice number', true, 'raw', 'The invoice or credit note, as numbered by the ERP', 'ERP · AR_OPEN_ITEMS'),
    F('Match proposed', false, 'calculated', 'Invoice the agent proposes the cash is applied to', 'AGT-007 output', 'AR-CASH-08')]
}
