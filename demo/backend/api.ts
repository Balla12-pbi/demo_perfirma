// The platform's API in the demo: its own route handlers (src/app/api), run in the browser on the stand-in database.
// A call with no handler here answers that it isn't part of the demo: the ones that use AI, files or email are left out.
import * as R0 from '@/app/api/orgs/[orgId]/r/[resource]/[id]/transition/route'
import * as R1 from '@/app/api/orgs/[orgId]/workflows/[controlId]/documents/route'
import * as R2 from '@/app/api/orgs/[orgId]/workflows/[controlId]/relies-on/route'
import * as R3 from '@/app/api/orgs/[orgId]/controls/[controlId]/owner/route'
import * as R4 from '@/app/api/orgs/[orgId]/controls/[controlId]/rcm/route'
import * as R5 from '@/app/api/orgs/[orgId]/flowcharts/[id]/controls/route'
import * as R6 from '@/app/api/orgs/[orgId]/flowcharts/[id]/populate/route'
import * as R7 from '@/app/api/orgs/[orgId]/flowcharts/[id]/signoffs/route'
import * as R8 from '@/app/api/orgs/[orgId]/flowcharts/[id]/context/route'
import * as R9 from '@/app/api/orgs/[orgId]/runs/[runId]/evidence/route'
import * as R10 from '@/app/api/orgs/[orgId]/systems/[id]/confirm/route'
import * as R11 from '@/app/api/orgs/[orgId]/r/[resource]/upload/route'
import * as R12 from '@/app/api/orgs/[orgId]/reviews/[kind]/[id]/route'
import * as R13 from '@/app/api/orgs/[orgId]/r/[resource]/[id]/route'
import * as R14 from '@/app/api/orgs/[orgId]/consultations/[threadId]/route'
import * as R15 from '@/app/api/orgs/[orgId]/flowcharts/from-records/route'
import * as R16 from '@/app/api/orgs/[orgId]/workflows/[controlId]/route'
import * as R17 from '@/app/api/orgs/[orgId]/controls/[controlId]/route'
import * as R18 from '@/app/api/orgs/[orgId]/flowcharts/example/route'
import * as R19 from '@/app/api/orgs/[orgId]/threads/[threadId]/route'
import * as R20 from '@/app/api/orgs/[orgId]/flowcharts/owner/route'
import * as R21 from '@/app/api/orgs/[orgId]/reports/[report]/route'
import * as R22 from '@/app/api/orgs/[orgId]/archives/[year]/route'
import * as R23 from '@/app/api/orgs/[orgId]/datasets/draft/route'
import * as R24 from '@/app/api/orgs/[orgId]/integrity/[id]/route'
import * as R25 from '@/app/api/orgs/[orgId]/imports/[id]/route'
import * as R26 from '@/app/api/orgs/[orgId]/r/[resource]/route'
import * as R27 from '@/app/api/orgs/[orgId]/runs/[runId]/route'
import * as R28 from '@/app/api/orgs/[orgId]/setup/known/route'
import * as R29 from '@/app/api/orgs/[orgId]/setup/terms/route'
import * as R30 from '@/app/api/orgs/[orgId]/setup/team/route'
import * as R31 from '@/app/api/orgs/[orgId]/operator-views/route'
import * as R32 from '@/app/api/orgs/[orgId]/consultations/route'
import * as R33 from '@/app/api/orgs/[orgId]/guide-topics/route'
import * as R34 from '@/app/api/orgs/[orgId]/integrations/route'
import * as R35 from '@/app/api/orgs/[orgId]/field-views/route'
import * as R36 from '@/app/api/orgs/[orgId]/filed-fslis/route'
import * as R37 from '@/app/api/orgs/[orgId]/execution/route'
import * as R38 from '@/app/api/orgs/[orgId]/integrity/route'
import * as R39 from '@/app/api/orgs/[orgId]/archives/route'
import * as R40 from '@/app/api/orgs/[orgId]/controls/route'
import * as R41 from '@/app/api/orgs/[orgId]/messages/route'
import * as R42 from '@/app/api/orgs/[orgId]/centres/route'
import * as R43 from '@/app/api/orgs/[orgId]/imports/route'
import * as R44 from '@/app/api/orgs/[orgId]/members/route'
import * as R45 from '@/app/api/orgs/[orgId]/reviews/route'
import * as R46 from '@/app/api/orgs/[orgId]/threads/route'
import * as R47 from '@/app/api/orgs/[orgId]/audit/route'
import * as R48 from '@/app/api/orgs/[orgId]/reset/route'
import * as R49 from '@/app/api/orgs/[orgId]/scope/route'
import * as R50 from '@/app/api/orgs/[orgId]/setup/route'
import * as R51 from '@/app/api/orgs/[orgId]/runs/route'
import * as R52 from '@/app/api/orgs/[orgId]/rcm/route'
import * as R53 from '@/app/api/orgs/[orgId]/route'
type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>
type Mod = Partial<Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', Handler>>
const ROUTES: [RegExp, string[], Mod][] = [
  [/^\/api\/orgs\/([^/]+)\/r\/([^\/]+)\/([^\/]+)\/transition$/, ['orgId','resource','id'], R0],
  [/^\/api\/orgs\/([^/]+)\/workflows\/([^\/]+)\/documents$/, ['orgId','controlId'], R1],
  [/^\/api\/orgs\/([^/]+)\/workflows\/([^\/]+)\/relies-on$/, ['orgId','controlId'], R2],
  [/^\/api\/orgs\/([^/]+)\/controls\/([^\/]+)\/owner$/, ['orgId','controlId'], R3],
  [/^\/api\/orgs\/([^/]+)\/controls\/([^\/]+)\/rcm$/, ['orgId','controlId'], R4],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/([^\/]+)\/controls$/, ['orgId','id'], R5],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/([^\/]+)\/populate$/, ['orgId','id'], R6],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/([^\/]+)\/signoffs$/, ['orgId','id'], R7],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/([^\/]+)\/context$/, ['orgId','id'], R8],
  [/^\/api\/orgs\/([^/]+)\/runs\/([^\/]+)\/evidence$/, ['orgId','runId'], R9],
  [/^\/api\/orgs\/([^/]+)\/systems\/([^\/]+)\/confirm$/, ['orgId','id'], R10],
  [/^\/api\/orgs\/([^/]+)\/r\/([^\/]+)\/upload$/, ['orgId','resource'], R11],
  [/^\/api\/orgs\/([^/]+)\/reviews\/([^\/]+)\/([^\/]+)$/, ['orgId','kind','id'], R12],
  [/^\/api\/orgs\/([^/]+)\/r\/([^\/]+)\/([^\/]+)$/, ['orgId','resource','id'], R13],
  [/^\/api\/orgs\/([^/]+)\/consultations\/([^\/]+)$/, ['orgId','threadId'], R14],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/from-records$/, ['orgId'], R15],
  [/^\/api\/orgs\/([^/]+)\/workflows\/([^\/]+)$/, ['orgId','controlId'], R16],
  [/^\/api\/orgs\/([^/]+)\/controls\/([^\/]+)$/, ['orgId','controlId'], R17],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/example$/, ['orgId'], R18],
  [/^\/api\/orgs\/([^/]+)\/threads\/([^\/]+)$/, ['orgId','threadId'], R19],
  [/^\/api\/orgs\/([^/]+)\/flowcharts\/owner$/, ['orgId'], R20],
  [/^\/api\/orgs\/([^/]+)\/reports\/([^\/]+)$/, ['orgId','report'], R21],
  [/^\/api\/orgs\/([^/]+)\/archives\/([^\/]+)$/, ['orgId','year'], R22],
  [/^\/api\/orgs\/([^/]+)\/datasets\/draft$/, ['orgId'], R23],
  [/^\/api\/orgs\/([^/]+)\/integrity\/([^\/]+)$/, ['orgId','id'], R24],
  [/^\/api\/orgs\/([^/]+)\/imports\/([^\/]+)$/, ['orgId','id'], R25],
  [/^\/api\/orgs\/([^/]+)\/r\/([^\/]+)$/, ['orgId','resource'], R26],
  [/^\/api\/orgs\/([^/]+)\/runs\/([^\/]+)$/, ['orgId','runId'], R27],
  [/^\/api\/orgs\/([^/]+)\/setup\/known$/, ['orgId'], R28],
  [/^\/api\/orgs\/([^/]+)\/setup\/terms$/, ['orgId'], R29],
  [/^\/api\/orgs\/([^/]+)\/setup\/team$/, ['orgId'], R30],
  [/^\/api\/orgs\/([^/]+)\/operator-views$/, ['orgId'], R31],
  [/^\/api\/orgs\/([^/]+)\/consultations$/, ['orgId'], R32],
  [/^\/api\/orgs\/([^/]+)\/guide-topics$/, ['orgId'], R33],
  [/^\/api\/orgs\/([^/]+)\/integrations$/, ['orgId'], R34],
  [/^\/api\/orgs\/([^/]+)\/field-views$/, ['orgId'], R35],
  [/^\/api\/orgs\/([^/]+)\/filed-fslis$/, ['orgId'], R36],
  [/^\/api\/orgs\/([^/]+)\/execution$/, ['orgId'], R37],
  [/^\/api\/orgs\/([^/]+)\/integrity$/, ['orgId'], R38],
  [/^\/api\/orgs\/([^/]+)\/archives$/, ['orgId'], R39],
  [/^\/api\/orgs\/([^/]+)\/controls$/, ['orgId'], R40],
  [/^\/api\/orgs\/([^/]+)\/messages$/, ['orgId'], R41],
  [/^\/api\/orgs\/([^/]+)\/centres$/, ['orgId'], R42],
  [/^\/api\/orgs\/([^/]+)\/imports$/, ['orgId'], R43],
  [/^\/api\/orgs\/([^/]+)\/members$/, ['orgId'], R44],
  [/^\/api\/orgs\/([^/]+)\/reviews$/, ['orgId'], R45],
  [/^\/api\/orgs\/([^/]+)\/threads$/, ['orgId'], R46],
  [/^\/api\/orgs\/([^/]+)\/audit$/, ['orgId'], R47],
  [/^\/api\/orgs\/([^/]+)\/reset$/, ['orgId'], R48],
  [/^\/api\/orgs\/([^/]+)\/scope$/, ['orgId'], R49],
  [/^\/api\/orgs\/([^/]+)\/setup$/, ['orgId'], R50],
  [/^\/api\/orgs\/([^/]+)\/runs$/, ['orgId'], R51],
  [/^\/api\/orgs\/([^/]+)\/rcm$/, ['orgId'], R52],
  [/^\/api\/orgs\/([^/]+)$/, ['orgId'], R53]
] as any
export const missed: string[] = []

export async function apiFetch (url: string, init?: RequestInit): Promise<Response> {
  const u = new URL(url, location.origin)
  const method = (init?.method ?? 'GET').toUpperCase() as keyof Mod
  for (const [re, names, mod] of ROUTES) {
    const m = u.pathname.match(re)
    if (!m || !mod[method]) continue
    const params = Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]))
    return mod[method]!(new Request(u, init), { params: Promise.resolve(params) })
  }
  missed.push(method + ' ' + u.pathname); console.warn('demo: no API handler for', method, u.pathname)
  return new Response(JSON.stringify({ error: 'That isn’t part of the demo.' }), { status: 404, headers: { 'content-type': 'application/json' } })
}
