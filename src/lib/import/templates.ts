// The workbooks set-up offers: blank templates, and a made-up company to try it with. Pure: rows only.
export type Tab = { name: string, rows: string[][] }
const HEAD = {
  terms: ['Type', 'Agreed term', 'Also known as'],
  structure: ['Entity code', 'Entity name', 'Segment', 'Business unit', 'Region', 'Country', 'Parent entity code'],
  matrix: ['FSLI', 'Statement', 'GL account', 'GL account name', 'Business process', 'Process code'],
  directory: ['Employee ID', 'Name', 'Email', 'Job title', 'Team', 'Manager ID', 'Status'],
  rcm: ['Control ID', 'Control name', 'Control description', 'Business process', 'Control owner', 'Frequency', 'Key control', 'Preparer', 'Reviewer', 'Entities', 'FSLIs', 'GL accounts', 'Reports used', 'Systems used']
}
export const TEMPLATES: Tab[] = [
  { name: 'Read me', rows: [['Fill in the tabs you need, or use your own files as they come out of your tools: Perfirma reads the headings.'], ['Agreed terms: the words the company has decided to use. Type is Business process, FSLI, Segment or Region. Separate other names with a semicolon.'], ['No financial data: no balances, no transactions.']] },
  { name: 'Agreed terms', rows: [HEAD.terms] }, { name: 'Group structure', rows: [HEAD.structure] }, { name: 'FSLI matrix', rows: [HEAD.matrix] }, { name: 'Active Directory', rows: [HEAD.directory] }, { name: 'RCM', rows: [HEAD.rcm] }
]
const p = (id: string, name: string, title: string, team: string, mgr = '', status = 'Active') => [id, name, `${name.toLowerCase().replace(' ', '.')}@abc.example`, title, team, mgr, status]
/** Made up, with the kind of muddle real files have, so the checks and the assistant have something to show. */
export const SAMPLES: { file: string, tabs: Tab[] }[] = [
  { file: 'Sample – Agreed terms.xlsx', tabs: [{ name: 'Agreed terms', rows: [HEAD.terms, ['Business process', 'Order to Cash', 'Revenue & Receivables; Sales'], ['Business process', 'Procure to Pay', 'Purchasing'], ['Business process', 'Record to Report', 'Financial close']] }] },
  { file: 'Sample – Group structure.xlsx', tabs: [{ name: 'Entities', rows: [HEAD.structure, ['UK01', 'ABC UK Ltd', 'Retail', '', 'Europe', 'United Kingdom', ''], ['FR01', 'ABC France SAS', 'Retail', '', 'Europe', 'France', 'UK01'], ['US01', 'ABC Inc', 'Wholesale', '', 'North America', 'United States', 'UK01']] }] },
  { file: 'Sample – FSLI matrix.xlsx', tabs: [{ name: 'Matrix', rows: [HEAD.matrix, ['Revenue', 'Income statement', '4000', 'Product sales', 'Order to Cash', 'O2C'], ['Accounts receivable', 'Balance sheet', '1200', 'Trade receivables', 'Order to Cash', 'O2C'], ['Accounts payable', 'Balance sheet', '2100', 'Trade payables', 'Procure to Pay', 'P2P'], ['Cash', 'Balance sheet', '1000', 'Bank accounts', 'Record to Report', 'R2R']] }] },
  { file: 'Sample – Active Directory.xlsx', tabs: [{ name: 'People', rows: [HEAD.directory, p('E001', 'Jade Okafor', 'Head of Group Finance', 'Group Finance'), p('E002', 'Marco Rossi', 'Procurement Manager', 'Procurement', 'E001'), p('E003', 'Ana Silva', 'Credit Controller', 'Group Finance', 'E001'), p('E004', 'Tom Reed', 'AP Analyst', 'Procurement', 'E002'), p('E005', 'Lena Fischer', 'Internal Controls Manager', 'Compliance', 'E001')] }] },
  { file: 'Sample – RCM extract.xlsx', tabs: [{ name: 'RCM', rows: [HEAD.rcm,
    ['O2C-01', 'Customer credit limit review', 'Credit limits are reviewed and approved each quarter.', 'Order to Cash', 'Ana Silva', 'Quarterly', 'Yes', 'Ana Silva', 'Jade Okafor', 'UK01', 'Accounts receivable', '1200', '', ''],
    ['O2C-02', 'Sales cut-off review', 'Sales around the period end are checked for cut-off.', 'Revenue & Receivables', 'J. Okafor', 'Monthly', 'Yes', 'Ana Silva', 'Jade Okafor', 'UK01; US01', 'Revenue', '4000', '', ''],
    ['P2P-01', 'Supplier bank detail changes', 'Changes to supplier bank details are confirmed by a call back.', 'Purchasing', 'Marco Rossi', '', 'Yes', 'Tom Reed', 'Marco Rossi', 'UK01', 'Accounts payable', '2100', '', ''],
    ['', 'Three-way match', 'Invoices are matched to the order and the receipt.', 'Procure to Pay', 'Marco Rossi', 'Daily', 'Yes', 'Tom Reed', 'Marco Rossi', 'UK01', 'Accounts payable', '2100', '', ''],
    ['R2R-01', 'Bank reconciliation', 'Bank accounts are reconciled to the ledger.', 'Record to Report', 'Jade Okafor', 'Monthly', 'Yes', 'Ana Silva', 'Jade Okafor', 'FR01', 'Cash', '1000', '', '']] }] }
]
