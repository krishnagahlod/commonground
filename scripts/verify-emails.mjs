// Founder email finder + verifier. Free, no API keys.
//   node scripts/verify-emails.mjs            -> writes data/email-verification.json
//
// For each startup domain:  DNS MX lookup -> does the domain take mail, and which provider runs it.
// For each founder:          1. an address the founder/company published (with source)   -> "published"
//                            2. else the domain's pattern learned from any published person address -> "pattern"
//                            3. else the most common startup pattern, {first}@domain            -> "guess"
//                            Every candidate pattern is also checked against Gravatar's public avatar
//                            endpoint: a hit proves the address is a real, registered mailbox identity.
// SMTP RCPT probing (the strongest free check) needs outbound port 25, which home ISPs and most clouds
// block, so it is left to a self-hosted Reacher instance on a port-25 VPS. See METHODOLOGY.md.
import { promises as dns } from 'node:dns'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const raw = (f) => JSON.parse(readFileSync(new URL(`../data/raw/${f}`, import.meta.url), 'utf8'))
const batches = ['A', 'B', 'C', 'D'].map((b) => raw(`batch-${b}.json`))
const startups = batches.flatMap((b) => b.startups)
const founders = batches.flatMap((b) => b.founders)
const found = existsSync(new URL('../data/raw/emails-found.json', import.meta.url)) ? raw('emails-found.json') : { founderEmails: [], patternEvidence: [] }

const PATTERNS = ['{first}', '{first}.{last}', '{first}{last}', '{f}{last}', '{first}_{last}', '{first}{l}', '{last}']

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

function provider(exchanges) {
  const x = exchanges.join(' ').toLowerCase()
  if (/google\.com|googlemail/.test(x)) return 'Google Workspace'
  if (/outlook\.com|microsoft/.test(x)) return 'Microsoft 365'
  if (/zoho/.test(x)) return 'Zoho Mail'
  if (/pphosted|mimecast|barracuda|trendmicro/.test(x)) return 'Secure email gateway'
  return exchanges[0] ?? null
}

async function gravatar(address) {
  const hash = createHash('sha256').update(address.trim().toLowerCase()).digest('hex')
  const res = await fetch(`https://gravatar.com/avatar/${hash}?d=404&s=1`, { method: 'HEAD' })
  return res.status === 200
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const domains = {}
  for (const s of startups) {
    let mx = [], error = null
    try {
      mx = (await dns.resolveMx(s.domain)).sort((a, b) => a.priority - b.priority).map((r) => r.exchange)
    } catch (e) {
      error = e.code
    }
    // Pattern votes: published person addresses at this domain (founders' own + any named employee).
    const evidence = [
      ...found.patternEvidence.filter((p) => p.domain?.toLowerCase() === s.domain).map((p) => ({ address: p.address, name: p.personName, source: p.source })),
      ...founders.filter((f) => f.startupId === s.id && f.email).map((f) => ({ address: f.email.address, name: f.name, source: f.email.source })),
      ...found.founderEmails.filter((f) => f.startupId === s.id).map((f) => ({ address: f.address, name: f.name, source: f.source })),
    ].filter((e) => e.address.toLowerCase().endsWith('@' + s.domain))
    const votes = {}
    for (const e of evidence) {
      const p = detectPattern(e.address, e.name)
      if (p) votes[p] = (votes[p] ?? 0) + 1
    }
    const pattern = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    domains[s.id] = { domain: s.domain, mx: mx.length > 0, mxHosts: mx.slice(0, 2), provider: provider(mx), pattern, patternEvidence: evidence.length, error }
    console.log(`${s.domain.padEnd(22)} mx=${mx.length > 0 ? 'yes' : 'NO '} ${String(domains[s.id].provider).padEnd(34)} pattern=${pattern ?? '-'}`)
  }

  const people = {}
  let gHits = 0
  for (const f of founders) {
    const d = domains[f.startupId]
    // Prefer an address at the company's own domain, then one on the founder's own site. Old employer /
    // university addresses from papers prove nothing about reaching them today, so they don't count.
    const mine = found.founderEmails.filter((e) => e.founderId === f.id)
    const published = f.email ?? mine.find((e) => e.address.toLowerCase().endsWith('@' + d.domain)) ?? mine.find((e) => e.kind === 'personal-site') ?? null
    // Gravatar check on every pattern at the company domain (7 HEAD requests per founder, throttled).
    const gravatarHits = []
    for (const p of PATTERNS) {
      const a = applyPattern(p, f.name, d.domain)
      if (a && (await gravatar(a).catch(() => false))) gravatarHits.push(a)
      await sleep(120)
    }
    if (published && (await gravatar(published.address).catch(() => false))) gravatarHits.push(published.address.toLowerCase())
    gHits += gravatarHits.length > 0

    let status
    if (published) status = { confidence: 'published', address: published.address, note: `Published at ${published.source}${published.note ? ` (${published.note})` : ''}` }
    else if (!d.mx) status = { confidence: 'none', address: null, note: `${d.domain} has no MX record` }
    else if (gravatarHits.length) status = { confidence: 'pattern', address: gravatarHits[0], note: 'Address has a public Gravatar profile, so the mailbox identity exists' }
    else if (d.pattern) status = { confidence: 'pattern', address: applyPattern(d.pattern, f.name, d.domain), note: `Built from the ${d.pattern}@ pattern seen in ${d.patternEvidence} published address(es) at ${d.domain}` }
    else status = { confidence: 'guess', address: applyPattern('{first}', f.name, d.domain), note: `No published address at ${d.domain}; {first}@ is the most common early-stage pattern. Needs an SMTP check.` }
    people[f.id] = { ...status, gravatar: gravatarHits.length > 0 }
  }

  const tally = Object.values(people).reduce((t, p) => ({ ...t, [p.confidence]: (t[p.confidence] ?? 0) + 1 }), {})
  const out = { checkedAt: new Date().toISOString(), summary: { domains: startups.length, domainsWithMx: Object.values(domains).filter((d) => d.mx).length, domainsWithPattern: Object.values(domains).filter((d) => d.pattern).length, founders: founders.length, gravatarConfirmed: gHits, ...tally }, domains, people }
  writeFileSync(new URL('../data/email-verification.json', import.meta.url), JSON.stringify(out, null, 2))
  console.log(out.summary)
}

// Self-check of the pattern logic before touching the network.
import assert from 'node:assert/strict'
assert.equal(applyPattern('{f}{last}', 'Dr. Pratyush Kumar', 'x.ai'), 'pkumar@x.ai')
assert.equal(applyPattern('{first}.{last}', 'Akhil Gupta', 'nobroker.in'), 'akhil.gupta@nobroker.in')
assert.equal(detectPattern('Pranay@signoz.io', 'Pranay Prateek'), '{first}')
assert.equal(detectPattern('a.gupta@x.com', 'Akhil Gupta'), null)
assert.equal(applyPattern('{first}{l}', 'Madonna', 'x.com'), null)

main()
