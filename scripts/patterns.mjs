// Email-format helpers shared by the Node verifier (scripts/verify-emails.mjs) and the app (src/lib/email.ts).
// Plain JS with no Node imports, so the browser bundle can use the exact same logic.

/** Common startup address formats, most frequent first. */
export const PATTERNS = ['{first}', '{first}.{last}', '{first}{last}', '{f}{last}', '{first}_{last}', '{first}{l}', '{last}']

export function nameParts(full) {
  const clean = full.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(dr|mr|ms|mrs)\.?\s+/g, '').replace(/[^a-z\s-]/g, '')
  const parts = clean.split(/\s+/).filter(Boolean)
  return { first: parts[0] ?? '', last: parts.length > 1 ? parts.at(-1) : '' }
}

export function applyPattern(pattern, full, domain) {
  const { first, last } = nameParts(full)
  if (!first || (pattern.includes('{l') && !last)) return null
  const local = pattern.replace('{first}', first).replace('{last}', last).replace('{f}', first[0]).replace('{l}', last[0] ?? '')
  return `${local}@${domain}`
}

/** Which pattern produced `address` for this person, if any. */
export function detectPattern(address, full) {
  const [local, domain] = address.toLowerCase().split('@')
  return PATTERNS.find((p) => applyPattern(p, full, domain)?.split('@')[0] === local) ?? null
}
