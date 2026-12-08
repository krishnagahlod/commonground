import type { Founder, Startup } from '../types'
import { PATTERNS, applyPattern } from '../../scripts/patterns.mjs'

/** Guessed addresses are built here, in the user's own browser, from the company's published format; they never ship in db.json. */
export function localAddress(f: Founder, s: Startup | undefined): Founder {
  const st = f.emailStatus
  if (!st || st.address || st.confidence === 'none' || !s?.mail?.mx) return f
  return { ...f, emailStatus: { ...st, address: applyPattern(s.mail.pattern ?? PATTERNS[0], f.name, s.domain) } }
}

/** Hex SHA-256 of a trimmed, lowercased address: the form Gravatar and the opt-out list both use. */
export async function sha256(email: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Gravatar existence check (SHA-256 of the address, 404 if none), run from the user's browser. Only hits are cached. */
export async function hasGravatar(address: string): Promise<boolean> {
  const key = 'cg.gravatar.' + address.toLowerCase()
  if (localStorage.getItem(key)) return true
  const hash = await sha256(address)
  const ok = await new Promise<boolean>((done) => {
    const img = new Image()
    img.onload = () => done(true)
    img.onerror = () => done(false)
    img.src = `https://gravatar.com/avatar/${hash}?d=404&s=1`
  })
  if (ok) localStorage.setItem(key, '1')
  return ok
}

/** Reacher's vocabulary (check-if-email-exists `is_reachable`), applied to the evidence we could gather without SMTP. */
export type Reach = 'safe' | 'risky' | 'unknown' | 'invalid'

export interface Assessment {
  reach: Reach
  score: number // 0–100, from the rules below; not a probability
  basis: string[] // what the score rests on, shown as chips
  alternates: string[] // other plausible addresses, most common format first
}

/**
 * Scoring rules (also in the methodology doc):
 *  Gravatar-confirmed address            → safe, 90 (95 if also published)
 *  published on the company's own domain → safe, 85
 *  published elsewhere (personal site)   → risky, 70
 *  built from a format proven at domain  → risky, 50 + 5 per published example (max 70)
 *  most common format only ({first}@)    → unknown, 30
 *  domain has no MX record               → invalid, 0
 */
export function assess(f: Founder, s: Startup): Assessment {
  const st = f.emailStatus
  const addr = st?.address?.toLowerCase() ?? ''
  const own = addr.endsWith('@' + s.domain)
  const order = [...new Set([s.mail?.pattern, ...PATTERNS].filter((p): p is string => !!p))]
  const alternates = order.map((p) => applyPattern(p, f.name, s.domain)).filter((a): a is string => !!a && a !== addr).slice(0, 3)
  const basis: string[] = []
  if (st?.confidence === 'published') basis.push(own ? 'Published on company domain' : 'Published on personal site')
  if (st?.gravatar) basis.push('Gravatar confirms it exists')
  if (st?.confidence === 'pattern' && !st.gravatar) basis.push(`Format ${s.mail?.pattern}@ seen in ${s.mail?.evidence ?? 1} published address${(s.mail?.evidence ?? 1) > 1 ? 'es' : ''}`)
  if (st?.confidence === 'guess') basis.push('Most common startup format')
  if (s.mail?.mx) basis.push(`MX: ${s.mail.provider}`)

  if (!st || st.confidence === 'none' || !s.mail?.mx) return { reach: 'invalid', score: 0, basis: ['No MX record at ' + s.domain], alternates: [] }
  if (st.gravatar) return { reach: 'safe', score: st.confidence === 'published' ? 95 : 90, basis, alternates }
  if (st.confidence === 'published') return own ? { reach: 'safe', score: 85, basis, alternates } : { reach: 'risky', score: 70, basis, alternates }
  if (st.confidence === 'pattern') return { reach: 'risky', score: Math.min(70, 50 + 5 * (s.mail.evidence ?? 1)), basis, alternates }
  return { reach: 'unknown', score: 30, basis, alternates }
}
