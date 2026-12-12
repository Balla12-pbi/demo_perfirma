// next/navigation in the static demo: the path is the demo page's app path; going home goes to the start page.
// redirect and notFound, thrown by the platform's own pages, are caught where the demo renders them.
import { pathnameNow, routeFor } from '../routes'
const go = (h: string) => { const r = routeFor(h); location.hash = r ? r.hash : 'start' }
export function useRouter () { return { refresh () { dispatchEvent(new Event('demo-refresh')) }, push: go, replace: go, back () { history.back() }, prefetch () {} } }
export function usePathname () { return pathnameNow() }
export function useSearchParams () { const h = location.hash; const i = h.indexOf('?'); return new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) }
export function useParams () { return { orgId: 'demo' } }
export class DemoRedirect extends Error { constructor (public to: string) { super('redirect') } }
export class DemoNotFound extends Error { constructor () { super('not found') } }
export function notFound (): never { throw new DemoNotFound() }
export function redirect (to: string): never { throw new DemoRedirect(to) }
export const permanentRedirect = redirect
