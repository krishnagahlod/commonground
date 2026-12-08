// Names of companies that recruit at IIT Bombay, for the placement-policy check (src/lib/rules.ts).
//   node scripts/build-campus.mjs "<path to InternPrep apps/api/data/placement_intelligence.json>"
// Source: IITB placement data (2024-25 to 2026-27) gathered for InternPrep. Only company names are kept:
// no pay, roles or student data leave that project.
import { readFileSync, writeFileSync } from 'node:fs'

const src = process.argv[2]
if (!src) throw new Error('Pass the path to placement_intelligence.json')
const { companies } = JSON.parse(readFileSync(src, 'utf8'))
const names = [...new Set(companies.map((c) => c.name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
writeFileSync(new URL('../src/data/campus-iitb.json', import.meta.url), JSON.stringify(names))
console.log(`campus-iitb.json: ${names.length} companies`)
