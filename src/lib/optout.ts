import { sha256 } from './email'

// The shared golash Supabase project (Opportunity OS), migration 0029. The anon key is public by design;
// row-level security only lets it add hashes and ask about specific ones.
export const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const OPT_OUT_URL = 'https://wayin.golash.in/opt-out'
export const optOutReady = !!(URL && KEY)

const call = (path: string, body: unknown) =>
  fetch(`${URL}/rest/v1/${path}`, {
    method: 'POST',
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  })

/** Add an address to the list. Only its hash is sent. Already listed (409) counts as success. */
export async function optOut(email: string) {
  const res = await call('wayin_opt_outs', { email_sha256: await sha256(email) })
  if (!res.ok && res.status !== 409) throw new Error(`Opt-out failed (${res.status})`)
}

/** Which of these addresses asked not to be contacted. Unreachable list: none (shortcut: fails open, fine while sends are test-only; fail closed once real sending ships). */
export async function suppressed(addresses: string[]): Promise<Set<string>> {
  if (!optOutReady || !addresses.length) return new Set()
  try {
    const hashes = await Promise.all(addresses.map(sha256))
    const res = await call('rpc/wayin_suppressed', { hashes })
    if (!res.ok) return new Set()
    const hit = new Set((await res.json()) as string[])
    return new Set(addresses.filter((_, i) => hit.has(hashes[i])))
  } catch {
    return new Set()
  }
}
