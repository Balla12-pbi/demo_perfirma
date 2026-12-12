// The systems as a landscape: left to right in the order data moves between them,
// one arrow per pair of systems joined by interfaces. Each system opens its record.
import Link from 'next/link'
import { NODE_H, NODE_W, type layout } from '@/lib/domain/systemRecord'

/** `open`: the systems that open a record, by id, and where to (the example opens only its ERP). */
export function SystemLandscape ({ orgId, map, open }: { orgId: string, map: ReturnType<typeof layout>, open?: Record<string, string> }) {
  const { width, height, nodes, edges, unlinked } = map
  const href = (id: string) => open ? open[id] ?? null : `/app/${orgId}/it-systems/${id}`
  return (
    <div className="stack">
      {nodes.length ? <section className="sl-card">
        <div className="sl-scroll">
          <div className="sl-canvas" style={{ width, height }}>
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="sl-svg" role="img" aria-label="Interfaces between systems">
              <defs><marker id="sl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10 Z" className="sl-head" /></marker></defs>
              {edges.map(e => <g key={e.from + e.to}>
                <path d={e.d} className={'sl-edge' + (e.manual ? ' manual' : '')} markerEnd="url(#sl-head)"><title>{e.names.join('\n')}</title></path>
                {e.label && <text x={e.lx} y={e.ly} className={'sl-elabel' + (e.manual ? ' manual' : '')}>{e.label}</text>}
              </g>)}
            </svg>
            {nodes.map(n => n.tone === 'ext' || !href(n.id)
              ? <span key={n.id} className={'sl-node ' + n.tone} style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }} title={n.tone === 'ext' ? `${n.name}: outside the IT system inventory` : n.name}><b>{n.name}</b><small>{n.tone === 'ext' ? n.note : `${n.ref} · ${n.note}`}</small></span>
              : <Link key={n.id} href={href(n.id)!} className={'sl-node ' + n.tone + (open ? ' go' : '')} style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }} title={`Open ${n.name}`}>
              <b>{n.name}</b><small>{open ? `${n.ref} · open its record →` : `${n.ref} · ${n.note}`}</small></Link>)}
          </div>
        </div>
        <div className="sl-legend">
          <span><i className="ln" />Automated interface</span>
          <span><i className="ln manual" />Manual interface</span>
          <span><i className="bx ext" />External, not in inventory</span>
          <span><i className="bx ok" />Validated, ITGCs in scope</span>
          <span><i className="bx plain" />Validated, not in ITGC scope</span>
          <span><i className="bx wait" />Still being confirmed</span>
          <span className="muted">Hover an arrow for its interfaces.</span>
        </div>
      </section> : <section className="sl-card"><p className="co-none">No interfaces between systems yet. Once interfaces name the system they leave and the one they reach, the landscape draws itself.</p></section>}

      {unlinked.length > 0 && <section className="sl-card">
        <div><h3 style={{ margin: 0 }}>Not connected yet</h3><p className="small muted" style={{ margin: '2px 0 0' }}>No interface names these systems as where data comes from or goes to.</p></div>
        <div className="sl-loose">{unlinked.map(s => <Link key={s.id} href={`/app/${orgId}/it-systems/${s.id}`} className={'sl-node static ' + s.tone}><b>{s.name}</b><small>{s.ref} · {s.note}</small></Link>)}</div>
      </section>}
    </div>
  )
}
