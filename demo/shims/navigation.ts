// next/navigation in the static demo: nothing to refresh or redirect to.
export function useRouter () { return { refresh () {}, push (h: string) { location.hash = h }, replace () {}, back () { history.back() } } }
export function usePathname () { return '/app/demo' }
export function useSearchParams () { return new URLSearchParams() }
export function notFound (): never { throw new Error('not found') }
export function redirect (): never { throw new Error('redirect') }
