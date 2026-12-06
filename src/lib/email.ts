import type { Founder, Startup } from '../types'
import { PATTERNS, applyPattern } from '../../scripts/patterns.mjs'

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
