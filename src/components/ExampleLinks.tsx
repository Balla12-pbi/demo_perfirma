// How the worked examples fit together: the same control, AR-REC-01, from the control matrix to the
// system it runs in and each period it was confirmed. `here` marks the page being shown.
import Link from 'next/link'

export type ExampleStop = 'control' | 'flowchart' | 'workflow' | 'system' | 'ai' | 'period' | 'run'
const STOPS: [ExampleStop, string, string, string][] = [
  ['control', 'The control', 'AR-REC-01 in the control matrix', '/controls/example'], ['flowchart', 'Its flowchart', 'Where it sits in the process', '/flowcharts/example'],
  ['workflow', 'Its workflow', 'How to perform it, step by step', '/workflow/example'], ['system', 'Its system', 'The ERP it runs in, and the report it uses', '/it-systems/example'],
  ['ai', 'Its AI', 'The difference explainer used in step 4', '/ai-in-controls/example'],
  ['period', 'Each period', 'Confirmed and signed off, June to November', '/controls/runs/example'], ['run', 'One period in full', 'October, with the evidence of each step', '/my/execution/example']]

export function ExampleLinks ({ orgId, here }: { orgId: string, here: ExampleStop }) {
  return <nav className="ex-links" aria-label="How the example links together"><span className="ex-lbl">How it links together</span><ol>{STOPS.map(([k, t, s, p]) =>
    <li key={k}>{k !== here ? <Link href={`/app/${orgId}${p}`}><b>{t}</b><small>{s}</small></Link> : <span aria-current="page"><b>{t}</b><small>{s}: this page</small></span>}</li>)}</ol></nav>
}
