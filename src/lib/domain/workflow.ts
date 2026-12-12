// Approval of prepared records: draft → in_review → approved (live) → archived.
// The database guard (0005_security.sql) is the authority; this mirrors it so
// the screens offer only what will be allowed, and say why when it will not.

export type Status = 'draft' | 'in_review' | 'approved' | 'archived'
export type Role = 'reader' | 'preparer' | 'second_line' | 'admin'
export type Action = 'submit' | 'approve' | 'reject' | 'reopen' | 'archive'
export type SodMode = 'enforced' | 'single_admin'

export const TARGET: Record<Action, Status> = { submit: 'in_review', approve: 'approved', reject: 'draft', reopen: 'draft', archive: 'archived' }

export const LABEL: Record<Status, string> = { draft: 'Draft', in_review: 'In review', approved: 'Approved', archived: 'Archived' }

const canEdit = (r: Role) => r !== 'reader'
const isSteward = (r: Role) => r === 'second_line' || r === 'admin'

type Record_ = { status: Status, prepared_by: string | null }

/** Whether this user may take this action now, and if not, why not. */
export function check (action: Action, rec: Record_, me: { id: string, role: Role }, sod: SodMode): { ok: boolean, why?: string, waived?: boolean } {
  if (!canEdit(me.role)) return { ok: false, why: 'Readers see approved records only.' }
  switch (action) {
    case 'submit':
      return rec.status === 'draft' ? { ok: true } : { ok: false, why: 'Only a draft can be sent for review.' }
    case 'approve': {
      if (rec.status !== 'in_review') return { ok: false, why: 'Send it for review before approving it.' }
      if (!isSteward(me.role)) return { ok: false, why: 'Approval is for the second line or an administrator.' }
      if (rec.prepared_by === me.id) {
        if (sod === 'single_admin' && me.role === 'admin') return { ok: true, waived: true }
        return { ok: false, why: 'You prepared this, so somebody else must approve it.' }
      }
      return { ok: true }
    }
    case 'reject':
      if (rec.status !== 'in_review') return { ok: false, why: 'Only a record in review can be sent back.' }
      return isSteward(me.role) ? { ok: true } : { ok: false, why: 'Sending back is for the second line or an administrator.' }
    case 'reopen':
      return rec.status === 'approved' || rec.status === 'archived' ? { ok: true } : { ok: false, why: 'Only an approved or archived record can be reopened.' }
    case 'archive':
      if (rec.status === 'archived') return { ok: false, why: 'Already archived.' }
      return isSteward(me.role) ? { ok: true } : { ok: false, why: 'Archiving is for the second line or an administrator.' }
  }
}

/** The actions to offer on a record. */
export const available = (rec: Record_, me: { id: string, role: Role }, sod: SodMode) =>
  (['submit', 'approve', 'reject', 'reopen', 'archive'] as Action[]).map(a => ({ action: a, ...check(a, rec, me, sod) })).filter(x => x.ok)
