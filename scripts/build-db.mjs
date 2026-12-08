// Merge the researched batches + email verification into the one file the app ships with.
//   node scripts/build-db.mjs   -> src/data/db.json
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const batches = readdirSync(new URL('../data/raw/', import.meta.url)).filter((f) => /^batch-[A-Z]+\.json$/.test(f)).sort().map((f) => read(`../data/raw/${f}`))
const startups = batches.flatMap((b) => b.startups)
const founders = batches.flatMap((b) => b.founders)
const verified = existsSync(new URL('../data/email-verification.json', import.meta.url)) ? read('../data/email-verification.json') : null

// Integrity checks: every record is sourced and every founder points at a startup.
const ids = new Set(startups.map((s) => s.id))
assert.equal(ids.size, startups.length, 'duplicate startup id')
assert.equal(new Set(founders.map((f) => f.id)).size, founders.length, 'duplicate founder id')
for (const s of startups) assert.ok(s.sources?.length && s.domain && s.name, `startup ${s.id} missing source/domain`)
// Same lists as src/lib/dict.ts (SECTORS, STAGES): filters and match reasons only know these.
const SECTORS = ['AI', 'Dev tools', 'SaaS', 'Fintech', 'Consumer', 'Edtech', 'Careers & HR', 'Health', 'Commerce', 'Climate', 'Deeptech', 'Media']
const STAGES = ['Seed', 'Series A', 'Series B', 'Series C+', 'Bootstrapped', 'Public', '', null]
for (const s of startups) assert.ok(SECTORS.includes(s.sector) && STAGES.includes(s.stage ?? null), `startup ${s.id}: unknown sector "${s.sector}" or stage "${s.stage}"`)
for (const f of founders) assert.ok(ids.has(f.startupId) && f.sources?.length, `founder ${f.id} orphaned or unsourced`)

// Only addresses a founder published themselves ship to every visitor (DPDP Act s.3(c)). Guessed and
// pattern addresses are rebuilt in each user's own browser (src/lib/email.ts: localAddress).
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const shipStatus = (st) => (!st || st.confidence === 'published' ? st : { confidence: st.confidence, address: null, gravatar: false, note: st.note?.replace(EMAIL, 'the address') })
const gravatarConfirmed = Object.values(verified?.people ?? {}).filter((p) => p.gravatar).length

const db = {
  builtAt: new Date().toISOString(),
  stats: { gravatarConfirmed },
  startups: startups.map((s) => {
    const d = verified?.domains[s.id]
    return { ...s, tags: s.tags ?? [], stack: s.stack ?? [], genericEmails: s.genericEmails ?? [], mail: d ? { mx: d.mx, provider: d.provider, pattern: d.pattern, evidence: d.patternEvidence, checkedAt: verified.checkedAt } : undefined }
  }),
  founders: founders.map((f) => ({
    ...f,
    education: f.education ?? [],
    pastCompanies: f.pastCompanies ?? [],
    expertise: f.expertise ?? [],
    emailStatus: shipStatus(verified?.people[f.id]),
  })),
}
assert.ok(db.founders.every((f) => f.emailStatus?.confidence === 'published' || !f.emailStatus?.address), 'a guessed address would ship')
mkdirSync(new URL('../src/data', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/data/db.json', import.meta.url), JSON.stringify(db))
console.log(`db.json: ${db.startups.length} startups, ${db.founders.length} founders, verification ${verified ? 'merged' : 'missing'}`)
