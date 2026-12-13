// The invitation set-up sends: what each person receives, as the 2nd line previews it and as it is sent.
// The same words in both places, so the preview is what goes out.
export type InviteRole = 'owner' | 'reviewer' | 'preparer' | 'second'
export const INVITE_ROLE: Record<InviteRole, { name: string, does: string, when: string }> = {
  owner: { name: 'Control owner', does: 'Accountable for the control. Confirms it is theirs, that it is described correctly, the IT it relies on and how sensitive its data is.', when: 'Now' },
  preparer: { name: 'Preparer', does: 'Does the control each period: performs it, records that it was done and links the evidence.', when: 'From the first period' },
  reviewer: { name: 'Reviewer', does: 'Checks, each period, that the control was done properly, and signs it off. Always someone other than the preparer.', when: 'From the first period' },
  second: { name: '2nd line', does: 'Sets the standards, approves records and changes, and oversees every centre.', when: 'Now' }
}
export type Invitee = { name: string, roles: InviteRole[], owns: number, prepares: number, reviews: number }
export type InviteOptions = { company: string, by: string | null, minutes: number | null, note: string, from: string | null }

const n = (v: number) => `${v} control${v === 1 ? '' : 's'}`
export const longDate = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const about = (min: number) => min < 60 ? `${min} minutes` : `${Math.round(min / 60 * 2) / 2} hour${min === 60 ? '' : 's'}`

export function inviteEmail (p: Invitee, o: InviteOptions, email: string, url: string): { subject: string, text: string } {
  const owns = p.roles.includes('owner') && p.owns > 0
  const lines: string[] = [`Hello ${p.name.split(' ')[0]},`, '', `${o.company} is using Perfirma to look after its internal controls${owns ? `, and you are the owner of ${n(p.owns)}` : ''}.`]
  if (o.note.trim()) lines.push('', o.note.trim())
  if (owns) {
    lines.push('', `WHAT WE NEED FROM YOU${o.by ? ` BY ${longDate(o.by).toUpperCase()}` : ''}`, 'Confirm each of your controls: that it is yours, that it is described correctly, the IT it relies on, and how sensitive its data is. Your answers are already filled in from the company’s records, so you are checking rather than typing.')
    if (o.minutes) lines.push(`Allow about ${about(o.minutes)} a control${p.owns > 1 ? `, so about ${about(o.minutes * p.owns)} in all` : ''}.`)
  }
  if (p.roles.includes('preparer') && p.prepares) lines.push('', `You also prepare ${n(p.prepares)}. When each falls due, you record that it was done and link the evidence.${owns ? '' : ' There is nothing to do until then.'}`)
  if (p.roles.includes('reviewer') && p.reviews) lines.push('', `You ${owns || p.prepares ? 'also review' : 'review'} ${n(p.reviews)}. Each period, once the preparer has recorded it, you check it was done properly and sign it off.${owns ? '' : ' There is nothing to do until then.'}`)
  if (p.roles.includes('second')) lines.push('', 'You have 2nd line access: you approve records and changes, and oversee every centre.')
  lines.push('', 'HOW TO START', `1. Open ${url}`, `2. Create your account with this email address: ${email}`, p.roles.includes('second') ? '3. Your home page opens.' : '3. Your home page shows your controls and what to do.', '', 'Unsure about anything? GuideMate, in the menu, answers questions and lets you ask the 2nd line.')
  if (o.from) lines.push('', o.from)
  return { subject: owns ? `${o.company}: please confirm your control${p.owns === 1 ? '' : 's'}${o.by ? ` by ${new Date(o.by + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : ''}` : `${o.company}: your access to Perfirma`, text: lines.join('\n') }
}

/** Wording to start a personal message from, without AI. */
export const suggestedNote = (o: { company: string, by: string | null }) => `We are bringing ${o.company}’s controls into one place, so that everyone can see what they own and what is due. Your confirmation makes sure we start from the right information.${o.by ? ` Please finish by ${longDate(o.by)}; if that is difficult, let me know.` : ''}`

// What a person will see, start to finish, and what they can open. It follows what the platform enforces.
export const JOURNEY: Record<'owner' | 'reviewer' | 'second', { title: string, text: string }[]> = {
  owner: [{ title: 'Gets the email', text: 'With the date, how many controls they own and your message.' }, { title: 'Creates an account', text: 'With that email address. They join the company by themselves.' }, { title: 'Sees their home page', text: 'Their controls, and the ones to confirm first.' },
    { title: 'Confirms each control', text: 'A short conversation, already filled in: is it yours, is it right, which IT it uses, how sensitive the data is. They can say it isn’t theirs.' }, { title: 'Documents how it is done', text: 'The control’s workflow, drafted from the company’s own documents.' }, { title: 'Each period', text: 'The control shows in Upcoming deadlines; it is recorded as done, with its evidence, and reviewed.' }],
  reviewer: [{ title: 'Gets the email', text: 'Saying which controls they review, and that nothing is due yet.' }, { title: 'Creates an account', text: 'With that email address.' }, { title: 'Waits for the first period', text: 'Nothing to do until a preparer records a control as done.' },
    { title: 'Checks it', text: 'Sees when it was done and the evidence, and works through the control’s checks.' }, { title: 'Signs off or sends back', text: 'They cannot review what they prepared themselves.' }],
  second: [{ title: 'Gets the email', text: 'With your message.' }, { title: 'Creates an account', text: 'With that email address.' }, { title: 'Sees the 2nd line home', text: 'The four centres.' }, { title: 'Approves and oversees', text: 'Approves what the 1st line prepares, and follows progress in the Monitoring centre.' }]
}
export const ACCESS: { what: string, first: string, second: string }[] = [
  { what: 'Their own controls, deadlines and tasks', first: 'Yes, on their home page', second: 'Yes' },
  { what: 'Other people’s controls and records', first: 'Can look them up; cannot confirm a control they don’t own', second: 'Yes, and may confirm for the owner' },
  { what: 'Documentation Centre and the Control Execution Centre', first: 'Yes', second: 'Yes' },
  { what: 'GuideMate, and asking the 2nd line', first: 'Yes', second: 'Yes' },
  { what: 'Approve records', first: 'No', second: 'Yes, if someone else prepared them' },
  { what: 'Governance Centre and Analytics & Strategy', first: 'No', second: 'Yes' },
  { what: 'Change master data, or load files', first: 'No', second: 'Yes' }
]
