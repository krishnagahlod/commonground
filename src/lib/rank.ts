import type { Founder, Match, Profile, Reason, Round, Startup } from '../types'
import { SKILLS, canonSchool, canonCity, isIIT, norm } from './dict'
import { roleSignals, rolesFor } from './roles'
import { fmtDay, isRecent } from './funding'
import { companyKey } from './rules'

// Weights: a shared school or employer is what turns a cold email warm, so it dominates.
// Topic fit (sector, skills) decides whether the founder should care. City/stage are tie-breakers.
const W = { school: 35, company: 30, alumni: 10, sector: 15, fit: 10, funding: 8, skill: 4, skillMax: 16, role: 6, city: 5, stage: 6 }
const MAX = 80 // a founder scoring 80+ raw is as good as it gets: shared school + sector + skills

const skillRe = (s: string) => SKILLS.find(([n]) => n === s)?.[1] ?? new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')

export function rankOne(p: Profile, f: Founder, s: Startup, funding?: Round): Match {
  const reasons: Reason[] = []
  const mySchools = p.schools.map(canonSchool)

  const sharedSchool = f.education.map((e) => canonSchool(e.school)).find((sch) => mySchools.includes(sch))
  if (sharedSchool) {
    const e = f.education.find((x) => canonSchool(x.school) === sharedSchool)!
    reasons.push({ kind: 'school', weight: W.school, text: `Both from ${sharedSchool}${e.year ? ` · they graduated ${e.year}` : ''}`, hook: sharedSchool })
  } else {
    const theirIIT = f.education.find((e) => isIIT(e.school))
    if (theirIIT && mySchools.some(isIIT))
      reasons.push({ kind: 'alumni', weight: W.alumni, text: `Fellow IITian: ${canonSchool(theirIIT.school)}`, hook: canonSchool(theirIIT.school) })
  }

  const myCos = p.companies.map(norm)
  const sharedCo = f.pastCompanies.find((c) => myCos.includes(norm(c.company)))
  if (sharedCo) reasons.push({ kind: 'company', weight: W.company, text: `Both worked at ${sharedCo.company}`, hook: sharedCo.company })

  if (p.interests.includes(s.sector))
    reasons.push({ kind: 'sector', weight: W.sector, text: `${s.sector}: a sector you picked`, hook: s.sector })

  // Skills: look for each of the user's skills in what the company and founder say they work on.
  const theirText = [...s.stack, ...s.tags, ...f.expertise, s.oneLiner].join(' · ')
  const sharedSkills = p.skills.filter((sk) => skillRe(sk).test(theirText))
  if (sharedSkills.length)
    reasons.push({ kind: 'skills', weight: Math.min(W.skillMax, sharedSkills.length * W.skill), text: `Overlap in ${sharedSkills.slice(0, 4).join(', ')}`, hook: sharedSkills.slice(0, 2).join(' and ') })

  // Target roles: does the company work on what the role needs, and is this founder the one who hires for it?
  const roles = rolesFor(p)
  const fit = roles.map((r) => ({ r, hits: roleSignals(r, theirText) })).find((x) => x.hits.length)
  if (fit) reasons.push({ kind: 'role', weight: W.fit, text: `Fits ${fit.r.label}: works on ${fit.hits.slice(0, 3).join(', ')}`, hook: fit.r.id })
  const wantsTech = !roles.length || roles.some((r) => r.lead === 'cto')
  const ceoRole = roles.find((r) => r.lead === 'ceo')
  if (/CTO|technolog|engineer/i.test(f.role) && wantsTech && p.ask !== 'chat')
    reasons.push({ kind: 'expertise', weight: W.role, text: `Technical co-founder: runs the team you'd join`, hook: 'engineering' })
  else if (ceoRole && /\bCEO\b|chief executive|managing director/i.test(f.role))
    reasons.push({ kind: 'expertise', weight: W.role, text: `CEO: at a startup, usually hires for ${ceoRole.label}`, hook: 'ceo' })

  const city = canonCity(s.city)
  if (city && p.cities.some((c) => city.includes(c) || c === city))
    reasons.push({ kind: 'city', weight: W.city, text: `Based in ${city}`, hook: city })

  // Right after a round is when startups hire, and the round is a sourced fact the email can mention.
  if (funding && isRecent(funding))
    reasons.push({ kind: 'funding', weight: W.funding, text: `Raised ${funding.round && funding.round !== 'Debt' ? `a ${funding.round} round` : 'funding'} on ${fmtDay(funding.on)}: a good time to reach out`, hook: funding.round ?? 'funding' })

  if (s.stage && p.stages.includes(s.stage))
    reasons.push({ kind: 'stage', weight: W.stage, text: `${s.stage}: the stage you want`, hook: s.stage })

  reasons.sort((a, b) => b.weight - a.weight)
  const raw = reasons.reduce((t, r) => t + r.weight, 0)
  return { founder: f, startup: s, reasons, score: Math.min(100, Math.round((raw / MAX) * 100)), funding }
}

export function rankAll(p: Profile, founders: Founder[], startups: Startup[], funding: Map<string, Round> = new Map()): Match[] {
  const byId = new Map(startups.map((s) => [s.id, s]))
  return founders
    .map((f) => {
      const s = byId.get(f.startupId)!
      return rankOne(p, f, s, funding.get(companyKey(s.name)))
    })
    .sort((a, b) => b.score - a.score || a.founder.name.localeCompare(b.founder.name))
}
