// next/link in the static demo: app paths map to the demo's own pages (#name); anything else stays on the page.
import { createElement } from 'react'
import { routeFor } from '../routes'
export default function Link ({ href, children, prefetch, replace, scroll, ...p }: any) {
  const to = routeFor(String(href ?? ''))
  return createElement('a', { ...p, href: to ? '#' + to.hash : '#not-in-demo', onClick: (e: any) => { p.onClick?.(e); if (!to) { e.preventDefault(); window.dispatchEvent(new CustomEvent('demo-miss')) } } }, children)
}
