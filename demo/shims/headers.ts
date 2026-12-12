// next/headers in the static demo: the sidebar's View and "See it as" switches stand in for their cookies.
import { here } from '../routes'
import org from '../fixture/org.json'
export async function cookies () {
  const as = here.as ? (org as any).people.find((p: any) => p.full_name === here.as)?.id : null
  const jar: Record<string, string> = { pf_view: here.view, ...(as ? { pf_as: as } : {}) }
  return { get: (k: string) => jar[k] ? { name: k, value: jar[k] } : undefined, getAll: () => Object.entries(jar).map(([name, value]) => ({ name, value })), set () {}, delete () {}, has: (k: string) => k in jar }
}
export async function headers () { return new Headers({ host: location.host, 'user-agent': navigator.userAgent }) }
