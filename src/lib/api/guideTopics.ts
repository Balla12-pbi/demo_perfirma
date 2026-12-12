// A company's changes to GuideMate's training. Before migration 0032 there are none, and none can be kept.
import { cache } from 'react'
import type { Ctx } from './context'
import type { GuideRow } from '@/lib/domain/guideTopics'

export const loadGuides = cache(async (c: Ctx): Promise<{ rows: GuideRow[], ready: boolean }> => {
  const r = await c.supabase.from('guide_topics').select('key, title, short, cat, body, hidden, updated_at').eq('org_id', c.org.id).order('title').limit(500)
  return r.error ? { rows: [], ready: false } : { rows: (r.data ?? []) as GuideRow[], ready: true }
})
