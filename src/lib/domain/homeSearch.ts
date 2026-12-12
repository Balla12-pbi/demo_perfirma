// The home page's search: where in Perfirma a few typed words point. Every centre and sub-centre is a
// place, found by its name and by the everyday words people use for it ("overdue", "flowchart",
// "who has access"); the company's own records (controls, systems, reports) come after them.
import { OVERSIGHT, SECTIONS } from './navigation'

export type Place = { label: string, sub: string, path: string, words?: string }

// The words people use for each place, besides its name.
const WORDS: Record<string, string> = {
  '/governance': 'oversight oversee govern approve approvals',
  '/governance/dashboard': 'governance dashboard overview',
  '/monitoring': 'monitor monitoring progress status centres how are we doing',
  '/master_data': 'master data group structure entities entity fsli matrix directory people rcm upload organisation',
  '/access': 'access users user roles permissions who can login invite',
  '/communication': 'communication message messages announce announcement email remind reminder',
  '/consultation': 'consultation consult advice question questions ask second line',
  '/guide': 'guidemate guide help basics learn training ask sox',
  '/logs': 'logs log audit trail history changes who changed',
  '/settings': 'settings configure configuration ai switch options',
  '/documentation': 'documentation document documents docs source of truth inventory',
  '/documentation/dashboard': 'documentation dashboard',
  '/controls': 'controls control rcm workflows workflow narratives',
  '/flowcharts': 'flowcharts flowchart process processes diagram map',
  '/it-systems': 'it systems system applications application interfaces interface erp',
  '/it-dependencies': 'it dependencies dependency reports report ipe automated bots bot',
  '/ai-in-controls': 'ai artificial intelligence models model llm',
  '/it-dependencies/service-orgs': 'service organisations organizations vendor vendors soc soc1 cuec cuecs third party outsourced',
  '/data': 'data architecture key data fields',
  '/execution': 'execution execute perform performed confirm periods',
  '/execution/dashboard': 'execution dashboard overdue late on time',
  '/controls/runs': 'confirm confirmations attest evidence sign off review reviewer overdue period runs run',
  '/due': 'upcoming deadlines deadline due calendar this week next week when',
  '/analytics': 'analytics strategy insights insight analysis analyse analyze',
  '/analytics/dashboard': 'analytics dashboard',
  '/analytics/integrity': 'data integrity exceptions exception checks quality missing gaps',
  '/analytics/efficiency': 'efficiency efficient effort hours save savings ipe rationalise standardise reviewers',
  '/analytics/risk': 'risks risk consider workload overloaded single point failure judgemental skills',
  '/analytics/scenario': 'scenario what if fails failure leaves impact',
  '/analytics/performance': 'control performance trend trends over time on time late sent back'
}

/** Every centre and sub-centre the person can open, with the words that find it. */
export function places (steward: boolean): Place[] {
  return SECTIONS.filter(s => steward || !OVERSIGHT.has(s.key)).flatMap(s => [
    { label: s.name, sub: 'Centre', path: s.path, words: WORDS[s.path] },
    ...s.items.map(i => ({ label: i.name === 'Dashboard' ? `${s.name} dashboard` : i.name, sub: s.name, path: i.path, words: WORDS[i.path] }))
  ]).filter((p, i, all) => all.findIndex(q => q.path === p.path) === i)
}

const STOP = new Set('a an and are at be can do does for from go how i in is it me my of on or open please show take the this to want what when where which who with'.split(' '))
const stem = (w: string) => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w
const wordsOf = (t: string) => t.toLowerCase().split(/[^a-z0-9&-]+/).filter(w => w.length > 1).map(stem)

/** The places and records a question points to, best first. A centre or sub-centre comes before a record that matches as well. */
export function search (text: string, pool: Place[], limit = 8): Place[] {
  const all = wordsOf(text); const kept = all.filter(w => !STOP.has(w)); const ws = kept.length ? kept : all
  if (!ws.length) return []
  const phrase = text.toLowerCase().trim()
  return pool.map((p, i) => {
    const name = wordsOf(p.label); const more = wordsOf(p.sub + ' ' + (p.words ?? ''))
    let n = 0
    for (const w of ws) {
      if (name.some(x => x === w)) n += 3
      else if (name.some(x => x.startsWith(w) && w.length > 2)) n += 2
      else if (more.some(x => x === w || (w.length > 3 && x.startsWith(w)))) n += 1.5
    }
    if (n && p.label.toLowerCase() === phrase) n += 5
    if (n && p.words) n += 0.5
    return { p, n, i }
  }).filter(x => x.n > 0).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, limit).map(x => x.p)
}
