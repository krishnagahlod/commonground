import type { Round } from '../types'
import { KEY, URL as SUPABASE } from './optout'
import { DAY } from './jobs'

// Opportunity OS fills `funding_rounds` daily from Inc42, Entrackr, YourStory, ET Tech and TechCrunch
// India (migration 0030, regex over headlines and Inc42's weekly deals table, no AI). Rows are matched
// to companies by name key, so only Way In's hand-checked startups get a round in an email.
export const RECENT_DAYS = 180 // a round older than this is old news: no congratulations, no ranking boost
const SAME_DEAL_DAYS = 14 // two outlets reporting one deal a few days apart

type Row = { company: string; company_key: string; round: string | null; amount: string | null; investors: string[]; announced_on: string; source_name: string; source_url: string }

/**
 * The latest round per company. Rows must be newest first. When outlets report the same deal days
 * apart, a missing round type or amount is filled from the other report.
 */
export function latestRounds(rows: Row[]): Map<string, Round> {
  const out = new Map<string, Round>()
  for (const r of rows) {
    const have = out.get(r.company_key)
    if (!have) {
      out.set(r.company_key, { company: r.company, key: r.company_key, round: r.round, amount: r.amount, investors: r.investors, on: r.announced_on, source: r.source_name, url: r.source_url })
    } else if (Date.parse(have.on) - Date.parse(r.announced_on) <= SAME_DEAL_DAYS * DAY) {
      have.round ??= r.round
      have.amount ??= r.amount
      if (!have.investors.length) have.investors = r.investors
    }
  }
  return out
}

/** Rounds from the last year, keyed by companyKey. Empty when the table isn't there yet or the network fails. */
export async function fetchFunding(): Promise<Map<string, Round>> {
  if (!SUPABASE || !KEY) return new Map()
  const since = new Date(Date.now() - 365 * DAY).toISOString().slice(0, 10)
  try {
    const res = await fetch(`${SUPABASE}/rest/v1/funding_rounds?select=company,company_key,round,amount,investors,announced_on,source_name,source_url&announced_on=gte.${since}&order=announced_on.desc&limit=5000`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
    return res.ok ? latestRounds(await res.json()) : new Map()
  } catch {
    return new Map()
  }
}

export const isRecent = (r: Round, now = Date.now()) => now - Date.parse(r.on) <= RECENT_DAYS * DAY
export const fmtDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
/** What was raised: "Series A · $13 Mn", "$70 Mn", or "funding" when neither was reported. Reads after "Raised". */
export const fmtRound = (r: Round) => [r.round, r.amount].filter(Boolean).join(' · ') || 'funding'
