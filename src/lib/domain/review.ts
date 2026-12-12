// The three parts of every IT dependency, kept apart: the control owner says how
// it is used, IT gives the technical information, compliance decides the scope,
// the procedures and what good evidence looks like. Pure, so the queue, the record
// and the tests give the same answer.

export const REVIEW_KINDS = {
  system: { table: 'it_systems', resource: 'systems', label: 'IT system', hasName: true },
  report: { table: 'reports', resource: 'reports', label: 'Report', hasName: true },
  automated_control: { table: 'automated_controls', resource: 'automated-controls', label: 'Automated control', hasName: false },
  bot: { table: 'bots', resource: 'bots', label: 'BOT', hasName: true },
  interface: { table: 'interfaces', resource: 'interfaces', label: 'Interface', hasName: true },
  ai_use: { table: 'ai_uses', resource: 'ai-uses', label: 'AI in controls', hasName: true },
  service_org: { table: 'service_orgs', resource: 'service-orgs', label: 'Service organisation', hasName: true }
} as const
export type ReviewKind = keyof typeof REVIEW_KINDS
export const isReviewKind = (v: string): v is ReviewKind => v in REVIEW_KINDS
/** The kind a resource's records are reviewed under, if they are. */
export const reviewKindOf = (resourceKey: string) => (Object.keys(REVIEW_KINDS) as ReviewKind[]).find(k => REVIEW_KINDS[k].resource === resourceKey) ?? null

export type Stage = 'waiting_owner' | 'waiting_allocation' | 'waiting_it' | 'waiting_business' | 'waiting_compliance' | 'validated' | 'retired'
export const STAGES: Stage[] = ['waiting_owner', 'waiting_allocation', 'waiting_it', 'waiting_business', 'waiting_compliance', 'validated']
export const STAGE_LABEL: Record<Stage, string> = {
  waiting_owner: 'With the control owner', waiting_allocation: 'To allocate to IT', waiting_it: 'With IT', waiting_business: 'With the business owner', waiting_compliance: 'With compliance', validated: 'Validated', retired: 'Retired'
}

type ReviewLike = { it_owner_person_id?: string | null, it_confirmed_at?: string | null, compliance_confirmed_at?: string | null, business_owner_person_id?: string | null, business_confirmed_at?: string | null } | null | undefined

/** Where a record is. A record with no control behind it has nothing for an owner to confirm. */
export function stageOf (status: string, links: { confirmed: number, total: number }, review: ReviewLike, kind?: string): Stage {
  if (status === 'archived') return 'retired'
  if (status === 'approved') return 'validated'
  // A service organisation is signed first by the person who owns the relationship, not by each control owner.
  if (kind !== 'service_org' && links.total > 0 && links.confirmed === 0) return 'waiting_owner'
  if (!review?.it_owner_person_id) return 'waiting_allocation'
  if (!review.it_confirmed_at) return 'waiting_it'
  // A system's business owner, when compliance named one, confirms after IT.
  if (review.business_owner_person_id && !review.business_confirmed_at) return 'waiting_business'
  return 'waiting_compliance'
}

/** A stage as it reads for a kind of record: a service organisation has a relationship owner and the 2nd line, not IT and compliance. */
export const stageLabel = (stage: Stage, kind?: string) => kind === 'service_org'
  ? ({ waiting_allocation: 'To name the relationship owner', waiting_it: 'With the relationship owner', waiting_compliance: 'With the 2nd line, for scoping' } as Partial<Record<Stage, string>>)[stage] ?? STAGE_LABEL[stage]
  : STAGE_LABEL[stage]

/** The person themselves (the directory's email is the one they signed in with), or compliance on their behalf. */
export function mayActFor (role: string, userEmail: string | null, personEmail: string | null | undefined) {
  if (role === 'second_line' || role === 'admin') return true
  if (role === 'reader' || !userEmail || !personEmail) return false
  return userEmail.trim().toLowerCase() === personEmail.trim().toLowerCase()
}

/** The financial statement assertions a control can address, in the usual order. */
export const ASSERTIONS = ['Existence or occurrence', 'Completeness', 'Accuracy', 'Valuation or allocation', 'Rights and obligations', 'Cut-off', 'Presentation and disclosure'] as const
export const SENSITIVITY = [['not_sensitive', 'Not sensitive'], ['confidential', 'Confidential business data'], ['personal_data', 'Personal data'], ['restricted', 'Restricted, for example unpublished results']] as const
