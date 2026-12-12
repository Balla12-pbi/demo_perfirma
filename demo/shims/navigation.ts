// next/navigation in the static demo: the path is the demo page's app path; going home goes to the start page.
import { pathnameNow, routeFor } from '../routes'
export function useRouter () { return { refresh () {}, push (h: string) { const r = routeFor(h); location.hash = r ? r.hash : 'start' }, replace () {}, back () { history.back() } } }
export function usePathname () { return pathnameNow() }
export function useSearchParams () { return new URLSearchParams() }
export function notFound (): never { throw new Error('not found') }
export function redirect (): never { throw new Error('redirect') }
