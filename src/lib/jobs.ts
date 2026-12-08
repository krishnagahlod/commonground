import { KEY, URL as SUPABASE } from './optout'
import { titleRoles, type Role } from './roles'

/** An open role from Opportunity OS's public feed (its `opportunities` table, active rows only under RLS). */
export interface Job {
  id: string
  title: string
  org: string
  kind: 'internship' | 'fulltime'
  location: string | null
  url: string
  added: string // when Opportunity OS first saw it; the boards don't all give a posting date
  level: 'fresher' | 'senior' | null
  roles: Role[]
}

export const jobsReady = !!(SUPABASE && KEY)
export const DAY = 86_400_000
export const STALE_DAYS = 60

// Copied from Opportunity OS (app/src/lib/ingestion/india.ts): India, or remote open to India. Its feed
// still carries one US-only internship list, so Way In filters again here.
const INDIA = /\b(india|bengaluru|bangalore|mumbai|navi mumbai|delhi|new delhi|ncr|gurgaon|gurugram|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|kochi|chandigarh|indore|coimbatore|thiruvananthapuram|bhubaneswar|vadodara|surat|nagpur)\b/i
const REMOTE = /\b(remote|anywhere|worldwide|global|work from home|wfh)\b/i
const ELSEWHERE = /\b(us|usa|u\.s\.|united states|america|canada|uk|u\.k\.|united kingdom|europe|eu|emea|latam|germany|france|spain|netherlands|ireland|poland|australia|singapore|japan|brazil|mexico|israel|philippines|new york|san francisco|seattle|london|toronto|berlin|[a-z]+,\s?(ca|ny|wa|tx|ma|il))\b/i
// With no location, the place is often in the title instead: "Intern (Summer 2027, Atlanta)".
const ABROAD = /\b(toronto|vancouver|atlanta|austin|boston|chicago|denver|los angeles|menlo park|mountain view|palo alto|san jose|san diego|sunnyvale|new york|nyc|seattle|san francisco|london|dublin|paris|amsterdam|berlin|munich|zurich|tokyo|sydney|dubai|singapore)\b/i
export const inIndia = (loc: string | null, title = '') => (!loc?.trim() ? INDIA.test(title) || !ABROAD.test(title) : INDIA.test(loc) || (REMOTE.test(loc) && !ELSEWHERE.test(loc)))

const SENIOR = /\b(senior|sr\.?|staff|lead|principal|director|head|vp|vice president|architect|manager)\b/i
const JUNIOR = /\b(intern|internship|graduate|grad|fresher|freshers|entry[- ]level|junior|jr\.?|trainee|apprentice|campus|associate product manager)\b|\b(engineer|developer|analyst|scientist|sde)[\s-]*(i|1)\b/i

/** Fresher-friendly from the title alone. shortcut: the feed's descriptions are mostly empty, so "2+ years" in the text isn't read; add it if Opportunity OS starts storing full descriptions. */
export function level(title: string, kind: string): Job['level'] {
  // "(Experience 4-9 yrs)" in the title beats the feed's category, which is sometimes wrong.
  const yrs = title.match(/\b(\d{1,2})\s*\+?\s*(?:[-–]|to)?\s*\d{0,2}\s*(?:yrs?|years?)\b/i)
  if (yrs) return +yrs[1] >= 2 ? 'senior' : 'fresher'
  if (kind === 'internship') return 'fresher'
  if (SENIOR.test(title.replace(/associate product manager|assistant manager/gi, ''))) return 'senior'
  return JUNIOR.test(title) ? 'fresher' : null
}

// Cheap server-side prefilter so the US rows never download; `inIndia` makes the exact call.
const PLACES = ['india', 'bengaluru', 'bangalore', 'mumbai', 'delhi', 'gurgaon', 'gurugram', 'noida', 'hyderabad', 'pune', 'chennai', 'kolkata', 'ahmedabad', 'remote', 'anywhere', 'worldwide']

export async function fetchJobs(): Promise<Job[]> {
  if (!jobsReady) return []
  const or = `(location.is.null,${PLACES.map((p) => `location.ilike.*${p}*`).join(',')})`
  const q = `status=eq.active&category=in.(fulltime,internship)&or=${encodeURIComponent(or)}&select=id,title,organization,category,location,apply_url,date_added&order=date_added.desc&limit=1000`
  const res = await fetch(`${SUPABASE}/rest/v1/opportunities?${q}`, { headers: { apikey: KEY!, Authorization: `Bearer ${KEY}` } })
  if (!res.ok) throw new Error(`Job feed unavailable (${res.status})`)
  const rows = (await res.json()) as { id: string; title: string; organization: string; category: Job['kind']; location: string | null; apply_url: string; date_added: string }[]
  return rows
    .filter((r) => r.apply_url && inIndia(r.location, r.title))
    .map((r) => ({ id: r.id, title: r.title.trim(), org: r.organization.trim(), kind: r.category, location: r.location, url: r.apply_url, added: r.date_added, level: level(r.title, r.category), roles: titleRoles(r.title) }))
}
