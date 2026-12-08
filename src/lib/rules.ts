import type { Profile } from '../types'

// IIT Bombay student placement policy 2026-27: registered students may not apply off-campus without the
// Placement Office's permission until 31 March 2027, and may not contact companies that visit campus.
// https://campus.placements.iitb.ac.in/static/docs/student-placement-policy.pdf
export const IITB_POLICY_URL = 'https://campus.placements.iitb.ac.in/static/docs/student-placement-policy.pdf'
export const IITB_RULE_ENDS = Date.parse('2027-04-01T00:00:00+05:30')

const SUFFIX = /\b(private|pvt|limited|ltd|technologies|technology|labs|inc|india|solutions|software|ai)\b/g
export const companyKey = (s: string) => s.toLowerCase().replace(SUFFIX, '').replace(/[^a-z0-9]/g, '')
// The list is private (built from InternPrep's placement data) and kept out of the public repo, so it is
// loaded only when the file exists locally. shortcut: deployed builds have no flags; serve it to signed-in
// @iitb.ac.in users from Supabase once accounts ship (Phase 2).
const files = import.meta.glob<string[]>('../data/campus-iitb.json', { eager: true, import: 'default' })
const campus = Object.values(files)[0] ?? []
export const campusListLoaded = campus.length > 0
const CAMPUS = new Set(campus.map(companyKey).filter(Boolean))

/** True if the company recruits at IIT Bombay (2024-25 to 2026-27 placement data, names only). */
export const visitsIITB = (company: string) => {
  const k = companyKey(company)
  return !!k && CAMPUS.has(k)
}

/** The policy applies to IITB students who are registered for placements (assumed until they say otherwise). */
export const iitbRulesApply = (p: Profile, now = Date.now()) => p.schools.includes('IIT Bombay') && p.placementRegistered !== false && now < IITB_RULE_ENDS
