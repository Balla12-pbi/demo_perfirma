// "How to perform the control" drawn as the workflow guide draws it: one column, top to bottom,
// the preparer's band above the reviewer's. Where a step checks conditions (a threshold, a
// tolerance) and the next step investigates exceptions, a decision sits between them: No goes
// down to the investigation, Yes goes round it on the right to the step after. Pure: the page
// positions what this returns, so it works for any workflow of any company.

export const FLOWW = { W: 276, H: 124, X: 14, GAP: 34, LABEL: 38, PAD: 16, BANDGAP: 12, D: 116, RAIL: 18, END: 40 }
type StepLike = { title: string, role: 'preparer' | 'reviewer', category?: string, if_fails?: string[] }
export type FlowBox = { key: string, kind: 'step' | 'decision' | 'end', step: number | null, x: number, y: number, w: number, h: number, lane: 'preparer' | 'reviewer' }
export type FlowEdge = { d: string, label?: string, no?: boolean, lx?: number, ly?: number }
export type Lane = { role: 'preparer' | 'reviewer', y: number, h: number }

const isException = (s: StepLike) => /exception/i.test(s.category ?? '')
const THRESHOLD = /threshold|£|\$|€|%|tolerance|limit|(more|greater|less|over|under|above|below) than [\d,.]+|over [\d,.]{3,}/i
/** The question a decision asks, from the conditions the checking step lists, and the step's title when it reconciles. */
export const decisionLabel = (conds: string[], title = '') => /reconcil|compare|agree/i.test(title) ? 'Reconciled?' : conds.some(c => THRESHOLD.test(c)) ? 'Within threshold?' : 'Check passed?'
/** The line under the question: "Within threshold" for a reconciliation judged against one, else how many checks. */
export const decisionNote = (conds: string[], title = '') => /reconcil|compare|agree/i.test(title) && conds.some(c => THRESHOLD.test(c)) ? 'Within threshold' : `${conds.length} ${conds.length === 1 ? 'check' : 'checks'}`

export function workflowFlow (steps: StepLike[]) {
  const { W, H, X, GAP, LABEL, PAD, BANDGAP, D, RAIL, END } = FLOWW
  const cx = X + W / 2; const rail = X + W + RAIL
  const boxes: FlowBox[] = []; const edges: FlowEdge[] = []; const lanes: Lane[] = []
  let y = LABEL; let lane: 'preparer' | 'reviewer' | null = null; let laneTop = 0
  let prev: FlowBox | null = null; let decision: FlowBox | null = null; let exc: FlowBox | null = null

  // A new band starts below the last: close the one before it.
  const openLane = (role: 'preparer' | 'reviewer') => {
    if (lane) { const bottom = y - GAP + PAD; lanes.push({ role: lane, y: laneTop, h: bottom - laneTop }); laneTop = bottom + BANDGAP; y = laneTop + LABEL }
    lane = role
  }
  const down = (a: FlowBox, b: FlowBox, label?: string, no?: boolean) => {
    const top = a.y + a.h
    edges.push({ d: `M${cx} ${top}V${b.y - 2}`, label, no, lx: cx + 8, ly: top + 16 })
  }
  // Yes: from the diamond's right point, round the investigation on the right, into the next step's side.
  const yes = (dia: FlowBox, b: FlowBox) => {
    const my = dia.y + dia.h / 2
    edges.push({ d: `M${cx + D / 2} ${my}H${rail}V${b.y + b.h / 2}H${b.x + b.w + 2}`, label: 'Yes', lx: cx + D / 2 + 8, ly: my - 8 })
  }
  const place = (kind: FlowBox['kind'], step: number | null, h: number, role: 'preparer' | 'reviewer'): FlowBox => {
    const w = kind === 'decision' ? D : kind === 'end' ? 180 : W
    const b: FlowBox = { key: kind === 'end' ? 'end' : (kind === 'decision' ? 'd' : 's') + step, kind, step, x: cx - w / 2, y, w, h, lane: role }
    boxes.push(b); y += h + GAP; return b
  }

  steps.forEach((s, i) => {
    const role = s.role === 'reviewer' ? 'reviewer' : 'preparer'
    if (role !== lane) openLane(role)
    if (decision && exc === null && role === 'preparer' && isException(s)) {
      exc = place('step', i, H, role); down(decision, exc, 'No', true); prev = exc; return
    }
    const box = place('step', i, H, role)
    if (decision) { yes(decision, box); if (exc) down(exc, box); decision = null; exc = null }
    else if (prev) down(prev, box)
    prev = box
    const next = steps[i + 1]
    if (role === 'preparer' && (s.if_fails ?? []).length && next && next.role !== 'reviewer' && isException(next)) {
      decision = place('decision', i, D, role); down(box, decision); prev = decision
    }
  })
  if (prev) {
    const last = prev as FlowBox
    const end = place('end', null, END, last.lane)
    if (decision) { yes(decision, end); if (exc) down(exc, end) } else down(last, end)
  }
  if (lane) lanes.push({ role: lane, y: laneTop, h: y - GAP + PAD - laneTop })
  const height = lanes.length ? lanes.at(-1)!.y + lanes.at(-1)!.h : 0
  return { boxes, edges, lanes, width: rail + 14, height }
}
