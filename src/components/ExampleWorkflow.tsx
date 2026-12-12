'use client'
// The worked example's control workflow, complete, as the person who performs it reads it: the same page
// as a real workflow, with made-up people and figures, and a sample of the evidence for each step.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ExampleLinks } from './ExampleLinks'
import { ControlWorkflowGuide, PARTS, type GuidePart } from './ControlWorkflowGuide'
import { EX, EX_STEPS } from '@/lib/domain/example'
import { EX_WORKFLOW } from '@/lib/domain/exampleWorkflow'
import { EX_RECORD } from '@/lib/domain/exampleFlow'
import { effort } from '@/lib/domain/controlWorkflow'

const d = {
  control: { id: 'example', control_ref: EX.ref, name: EX.name, key_control: true, owner: EX.owner, system: 'ERP', frequency: 'monthly', objective: EX_RECORD.control.objective, description: EX_RECORD.control.description,
    risk_description: EX_RECORD.control.risk_description, process: 'Order to cash', sub_process: 'Sales and receivables' },
  preparers: [EX.preparer], reviewers: [EX.reviewer], scope: { fslis: ['Trade receivables'], accounts: ['120000'], entities: ['GB10 Retail UK', 'IE10 Retail Ireland'] },
  dependencies: [{ kind: 'report', target_id: 'r', ref: EX.reportRef, name: EX.report }],
  workflow: { status: 'approved', reviewer: EX.reviewer }, content: EX_WORKFLOW, effort: effort(EX_WORKFLOW.steps, 'monthly')
}
const samples = EX_STEPS.map(s => s.sample)
const hours = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

export function ExampleWorkflow ({ orgId }: { orgId: string }) {
  const [part, setPartState] = useState<GuidePart>('overview')
  useEffect(() => { const h = location.hash.slice(1); if (h === 'overview' || PARTS.some(p => p.key === h)) setPartState(h as GuidePart) }, [])
  const setPart = (p: GuidePart) => { setPartState(p); try { history.replaceState(null, '', `#${p}`) } catch {} ; window.scrollTo({ top: 0 }) }
  const total = EX_WORKFLOW.steps.reduce((a, s) => a + s.minutes, 0)
  const chip = (k: string, v: string) => <span className="cwp-chip">{k} <b>{v}</b></span>
  return <div className="cwp stack">
    <div className="small"><Link href={`/app/${orgId}/controls/example`}>← The example control</Link></div>
    <header className="stack" style={{ gap: 10 }}>
      <div className="cwp-eyebrow">SOX control workflow · {EX.ref} · Key control</div>
      <h1 style={{ fontSize: 30 }}>{EX.name}</h1>
      <div className="row" style={{ gap: 8 }}>{chip('Frequency', EX_WORKFLOW.frequency_note || 'Monthly')}{chip('Systems', 'ERP · Reconciliation tool')}{chip('Owner', EX.owner)}{chip('Preparer', EX.preparer)}{chip('Reviewer', EX.reviewer)}{chip('About', `${hours(total)} a month`)}</div>
      <div className="row"><span className="badge approved">Approved</span><span className="badge in_review">Example, with made-up people and figures</span></div>
    </header>
    <ExampleLinks orgId={orgId} here="workflow" />
    <ControlWorkflowGuide orgId={orgId} controlId="example" d={d} part={part} onPart={setPart} onStep={() => {}} example={{ samples }} />
  </div>
}
