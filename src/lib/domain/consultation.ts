// Consultation: what the 1st line can ask the 2nd line about, what to think about first,
// and how the Consultation centre sorts what comes in. Pure.

export const TOPICS = [
  { key: 'change_control', title: 'Changing how a control works', blurb: 'New steps, a different person, timing, system or report.', placeholder: 'For example: can we move CON-06’s review from working day 5 to working day 7?',
    consider: ['Does the control still address the same risk and assertions?', 'Are the preparer and the reviewer still different people?', 'Does it change the reports or systems it relies on (IPE, ITGCs)?',
      'What evidence will show it was done, and from when?', 'The RCM and the workflow need updating, and the auditor told if it changes mid-year.', 'Keep doing it the current way until the second line agrees.'] },
  { key: 'report', title: 'Using a new or changed report', blurb: 'A report, query or spreadsheet a control would rely on.', placeholder: 'For example: can we use the BI dashboard instead of FBL5N for the open items?',
    consider: ['Is the report in the inventory? GuideMate can tell you.', 'Is it a standard report, or customised, a query or a spreadsheet?', 'How will you check it is complete and accurate each time (parameters, totals)?',
      'Is the system it comes from in ITGC scope?', 'A new report may need baselining before it can be relied on.'] },
  { key: 'ai', title: 'Using AI in a control', blurb: 'An AI tool or agent helping with a step.', placeholder: 'For example: can we use the AI agent to pre-match credit notes?',
    consider: ['Is the AI tool in the inventory, at a validated version?', 'A person still reviews and decides: what will they check?', 'Are the inputs, outputs and overrides logged?',
      'Is company or customer data going anywhere it should not?', 'Never use AI tools that are not approved.'] },
  { key: 'evidence', title: 'What evidence to keep', blurb: 'Not sure your evidence is enough.', placeholder: 'For example: is a screenshot of the BlackLine approval enough for the review?',
    consider: ['Does it show who did it, who reviewed it and when?', 'Does it show the reports used, with their parameters and totals?', 'Would someone who was not there reach the same answer from it?', 'Where is it kept, and for how long?'] },
  { key: 'threshold', title: 'A threshold or tolerance', blurb: 'Setting or changing an amount below which items are not investigated.', placeholder: 'For example: can the rounding threshold go up to £2,500?',
    consider: ['Is the threshold precise enough, given materiality?', 'Thresholds need a risk assessment approved by the second line.', 'Is it applied the same way in every entity?', 'From when, and is the RCM updated?'] },
  { key: 'scope', title: 'Something new: a process, entity or system', blurb: 'A change in the business the controls may not cover.', placeholder: 'For example: we are moving AR for Brands Europe BV to the shared service centre in March.',
    consider: ['Which accounts and entities does it touch?', 'Which controls and IT systems change, and from when?', 'Is anything left without a control during the change?', 'The auditor may need to know before year end.'] },
  { key: 'other', title: 'Something else', blurb: 'Anything about SOX you are unsure of.', placeholder: 'Ask anything: the second line will reply here.', consider: ['Say what you are trying to do, and by when.', 'Name the control, report or system if there is one.'] }
] as const
export type TopicKey = typeof TOPICS[number]['key']
export const topicTitle = (k: string | null | undefined) => TOPICS.find(t => t.key === k)?.title ?? null

export const KIND_LABEL: Record<string, string> = { consultation: 'Consultation', change: 'Change reported', question: 'Question on a record' }

export type Item = { id: string, ref: string, kind: string, topic: string | null, subject: string, status: string, urgent: boolean, created_at: string, closed_at: string | null, assigned_to: string | null, about: string | null, posts: number, lastPost: string }

/** The centre's headline numbers: open, urgent, waiting longest, answered in the last 30 days. */
export function inboxStats (items: Item[], today: string) {
  const open = items.filter(i => i.status === 'open')
  const days = (from: string) => Math.max(0, Math.round((Date.parse(today) - Date.parse(from.slice(0, 10))) / 86400000))
  const oldest = open.reduce<number | null>((m, i) => Math.max(m ?? 0, days(i.created_at)), null)
  const recent = items.filter(i => i.status === 'closed' && i.closed_at && days(i.closed_at) <= 30)
  return { open: open.length, urgent: open.filter(i => i.urgent).length, unassigned: open.filter(i => !i.assigned_to).length, oldest, answered30: recent.length,
    byKind: Object.keys(KIND_LABEL).map(k => ({ kind: k, n: open.filter(i => i.kind === k).length })) }
}
