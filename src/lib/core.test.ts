import { describe, expect, it } from 'vitest'
import db from '../data/db.json'
import type { DB, Founder, Startup } from '../types'
import { cvSections, extractProfile, runsToLines } from './extract'
import { rankAll, rankOne } from './rank'
import { compose, inventedTerms } from './compose'
import { DEMO_PROFILE } from './store'
import { canonSchool } from './dict'
import { DEFAULT_CAMPAIGN, followUpDue, nextSlots } from './schedule'
import { titleRoles } from './roles'
import { inIndia, level } from './jobs'
import { campusListLoaded, companyKey, iitbRulesApply, visitsIITB } from './rules'
import { latestRounds } from './funding'

const D = db as unknown as DB

const startup: Startup = { id: 's', name: 'Acme AI', website: 'https://acme.ai', domain: 'acme.ai', oneLiner: 'Voice agents for Indian languages', sector: 'AI', tags: ['LLMs', 'speech'], city: 'Bengaluru', founded: 2023, stage: 'Seed', fundingNote: null, teamSize: null, stack: ['Python', 'React'], careersUrl: null, genericEmails: [], whyWorkHere: '', sources: ['https://acme.ai/about'] }
const founder: Founder = { id: 'f', startupId: 's', name: 'Asha Rao', role: 'Co-founder & CTO', education: [{ school: 'Indian Institute of Technology, Bombay', degree: 'B.Tech', year: 2014 }], pastCompanies: [{ company: 'Google', role: 'SWE' }], expertise: ['speech AI'], location: null, bio: '', links: { linkedin: null, twitter: null, website: null, github: null }, email: null, sources: ['https://acme.ai/team'] }

describe('extract', () => {
  it('reads schools, skills, companies and year from CV text', () => {
    const cv = `Krishna Gahlod\nIndian Institute of Technology Bombay, B.Tech 2023–2027\nIntern, Razorpay\nSkills: React, Next.js, TypeScript, Python, FastAPI, Supabase, LLM apps\nBuilt AI interview prep for students; AI resume analysis; hiring tools`
    const p = extractProfile(cv, ['Razorpay', 'Google'])
    expect(p.name).toBe('Krishna Gahlod')
    expect(p.schools).toEqual(['IIT Bombay'])
    expect(p.companies).toEqual(['Razorpay'])
    expect(p.skills).toEqual(expect.arrayContaining(['React', 'Next.js', 'TypeScript', 'Python', 'FastAPI', 'Supabase', 'LLMs']))
    expect(p.skills).not.toContain('Java')
    expect(p.interests).toContain('AI')
    expect(p.gradYear).toBe('2027')
  })
  it('reads schools from Education and employers from Experience only', () => {
    const cv = `Asha Rao\nEDUCATION\nIIT Bombay, B.Tech, 2022 – 2026\nEXPERIENCE\nSoftware Intern, Google · May 2024 – Jul 2024\nPROJECTS\nPlacement portal for IIT Delhi students, 2023\nRazorpay payments integration for a college fest\nSKILLS\nReact, Python`
    const p = extractProfile(cv, ['Razorpay', 'Google'])
    expect(p.name).toBe('Asha Rao')
    expect(p.schools).toEqual(['IIT Bombay'])
    expect(p.companies).toEqual(['Google'])
    expect(p.gradYear).toBe('2026')
    expect(cvSections(cv).projects).toContain('IIT Delhi')
  })
  it('rebuilds lines from pdf.js runs, keeping two columns apart', () => {
    const run = (s: string, x: number, y: number) => ({ s, x, y, w: s.length * 5 })
    expect(runsToLines([run('Asha', 50, 700), run('Rao', 75, 700.5), run('SKILLS', 400, 700), run('EDUCATION', 50, 680)])).toEqual(['Asha Rao', 'SKILLS', 'EDUCATION'])
  })
  it('does not mistake "64 bits" for BITS Pilani', () => {
    expect(extractProfile('worked on 64 bits systems', []).schools).toEqual([])
    expect(canonSchool('IITB')).toBe('IIT Bombay')
  })
})

describe('rank', () => {
  it('puts a shared school first and explains every point', () => {
    const m = rankOne(DEMO_PROFILE, founder, startup)
    expect(m.reasons[0].kind).toBe('school')
    expect(m.reasons.map((r) => r.kind)).toEqual(expect.arrayContaining(['sector', 'skills', 'stage', 'city']))
    expect(m.score).toBeGreaterThan(80)
    const stranger = rankOne({ ...DEMO_PROFILE, schools: ['Harvard University'], interests: [], skills: [], cities: [], stages: [], roles: [], ask: 'chat' }, founder, startup)
    expect(stranger.score).toBe(0)
  })
  it('ranks IIT Bombay founders near the top for the demo profile', () => {
    const top = rankAll(DEMO_PROFILE, D.founders, D.startups).slice(0, 15)
    expect(top.filter((m) => m.reasons.some((r) => r.kind === 'school')).length).toBeGreaterThan(3)
  })
})

describe('compose', () => {
  it('writes only from facts, under 130 words', () => {
    const d = compose(DEMO_PROFILE, rankOne(DEMO_PROFILE, founder, startup))
    expect(d.body).toMatch(/^Hi Asha,/)
    expect(d.body).toContain("I'm a final-year student at IIT Bombay, where you studied too.")
    expect(d.subject).toBe("IIT Bombay '27 → Acme AI")
    expect(d.body.split(/\s+/).length).toBeLessThan(130)
    expect(d.facts.every((f) => f.fact)).toBe(true)
  })
  it('catches names and numbers an AI rewrite invents', () => {
    const draft = 'Hi Asha, I study at IIT Bombay and built golash.in. Would you be open to a call?'
    expect(inventedTerms(draft, 'Hi Asha, as an IIT Bombay student I built golash.in. Open to a quick call?')).toEqual([])
    expect(inventedTerms(draft, 'Hi Asha, I study at IIT Bombay, interned at Google and built golash.in for 5000 users.')).toEqual(['Google', '5000', 'interned'])
  })

  it('also catches years, money, links, claim verbs and quantity words', () => {
    const draft = 'Hi Asha, I built golash.in in 2025. Would you be open to a 15-minute call?'
    expect(inventedTerms(draft, 'Hi Asha, in 2025 I built golash.in. Open to a 15-minute call?')).toEqual([])
    expect(inventedTerms(draft, 'Hi Asha, I built golash.in in 2024 and raised ₹50 lakh. See acme.io. Open to a 15-minute call?')).toEqual(['2024', '₹50', 'acme.io', 'raised', 'lakh'])
    expect(inventedTerms(draft, 'Hi Asha, I built golash.in for thousands of students. Open to a 15-minute call?')).toEqual(['thousands'])
  })

  it('never flags a real draft against itself', () => {
    for (const m of rankAll(DEMO_PROFILE, D.founders, D.startups).slice(0, 20)) {
      const d = compose(DEMO_PROFILE, m)
      expect(inventedTerms(d.body, d.body)).toEqual([])
    }
  })
})

describe('schedule', () => {
  const c = { ...DEFAULT_CAMPAIGN, days: [1, 2, 3, 4, 5], start: 10, end: 12, perDay: 3, gapMin: 30 }
  it('fills the window, keeps the gap and cap, and skips the weekend', () => {
    // Friday 7 Aug 2026, 11:02 local
    const s = nextSlots(c, [], 4, new Date(2026, 7, 7, 11, 2))
    expect(s.map((d) => [d.getDay(), d.getHours(), d.getMinutes()])).toEqual([
      [5, 11, 5],
      [5, 11, 35],
      [1, 10, 0], // window closed at 12, Sat/Sun skipped
      [1, 10, 30],
    ])
  })
  it('respects already-scheduled sends and the daily cap', () => {
    const taken = [new Date(2026, 7, 10, 10, 0).toISOString(), new Date(2026, 7, 10, 10, 30).toISOString()]
    const s = nextSlots(c, taken, 2, new Date(2026, 7, 10, 9, 0))
    expect(s[0].getHours() * 60 + s[0].getMinutes()).toBe(11 * 60) // third send on Monday
    expect(s[1].getDate()).toBe(11) // Monday is full at 3
  })
  it('returns nothing for an empty window', () => expect(nextSlots({ ...c, days: [] }, [], 3)).toEqual([]))
})

describe('IITB placement rules', () => {
  it.skipIf(!campusListLoaded)('flags campus recruiters by name, ignoring suffixes, and nothing else', () => {
    expect(visitsIITB('Razorpay')).toBe(true)
    expect(visitsIITB('Juspay')).toBe(true) // listed as "Juspay Technologies"
    expect(visitsIITB('Composio')).toBe(false)
    expect(visitsIITB('Labs')).toBe(false) // a name that is only a suffix never matches
  })
  it('applies to registered IITB students until 31 Mar 2027 only', () => {
    const p = { ...DEMO_PROFILE, schools: ['IIT Bombay'] }
    expect(iitbRulesApply(p, Date.parse('2027-03-31T23:00:00+05:30'))).toBe(true)
    expect(iitbRulesApply(p, Date.parse('2027-04-01T00:00:00+05:30'))).toBe(false)
    expect(iitbRulesApply({ ...p, placementRegistered: false }, Date.parse('2026-12-08'))).toBe(false)
    expect(iitbRulesApply({ ...p, schools: ['IIT Delhi'] }, Date.parse('2026-12-08'))).toBe(false)
  })
})

describe('roles and jobs', () => {
  const ids = (t: string) => titleRoles(t).map((r) => r.id)
  it('maps job titles to target roles on whole words', () => {
    expect(ids('Forward Deployed Engineer, Bengaluru')).toContain('fde')
    expect(ids('Associate Product Manager - Growth')).toContain('ai-pm')
    expect(ids("Founder's Office Intern")).toContain('founders-office')
    expect(ids('Quantitative Researcher')).toContain('quant')
    expect(ids('Quantity Surveyor')).not.toContain('quant')
    expect(ids('Linux Administrator')).not.toContain('design') // "ux" inside a word
  })
  it('reads fresher-friendly and senior from the title', () => {
    expect(level('Software Engineer Intern', 'internship')).toBe('fresher')
    expect(level('SDE 1', 'fulltime')).toBe('fresher')
    expect(level('Associate Product Manager', 'fulltime')).toBe('fresher')
    expect(level('Senior Backend Engineer', 'fulltime')).toBe('senior')
    expect(level('Engineering Manager', 'fulltime')).toBe('senior')
    expect(level('Backend Engineer', 'fulltime')).toBe(null)
    expect(level('Product Management (Experience 4-9 yrs)', 'internship')).toBe('senior')
    expect(level('Analyst (0-1 years)', 'fulltime')).toBe('fresher')
  })
  it('keeps India and India-open remote roles only', () => {
    expect(inIndia('Bengaluru, Karnataka, India')).toBe(true)
    expect(inIndia('Remote')).toBe(true)
    expect(inIndia(null)).toBe(true)
    expect(inIndia('Atlanta, GA')).toBe(false)
    expect(inIndia('Remote - US')).toBe(false)
    expect(inIndia(null, 'SDR Intern (Summer 2027, Toronto)')).toBe(false)
    expect(inIndia(null, 'Product Intern')).toBe(true)
  })
  it('ranks with the role and writes the email around the job', () => {
    const p = { ...DEMO_PROFILE, roles: ['fde'], proofUrl: 'https://demo.example.dev' }
    const m = rankOne(p, founder, startup)
    expect(m.reasons.find((r) => r.kind === 'role')?.text).toBe('Fits Forward Deployed Engineer: works on agents') // from "Voice agents"
    const job = { id: 'j', title: 'Forward Deployed Engineer', org: 'Acme AI', url: 'https://jobs.example/fde' }
    const d = compose(p, m, { ask: 'referral', job })
    expect(d.body).toContain('I saw the Forward Deployed Engineer opening.')
    expect(d.body).toContain('referring me for the Forward Deployed Engineer role at Acme AI')
    expect(d.body).toContain('https://demo.example.dev')
    expect(d.facts).toEqual(expect.arrayContaining([{ fact: 'Acme AI is hiring: Forward Deployed Engineer', source: 'https://jobs.example/fde' }]))
    expect(compose(p, m, { ask: 'chat' }).body).toContain('15-minute chat')
  })
})

describe('follow-ups', () => {
  const day = 86_400_000
  const now = Date.parse('2026-12-20T10:00:00Z')
  const sentAgo = (d: number, times = 1) => {
    const at = new Date(now - d * day).toISOString()
    return { founderId: 'f', subject: '', body: '', stage: 'sent' as const, sentAt: at, note: '', history: Array.from({ length: times }, () => ({ stage: 'sent' as const, at })) }
  }
  it('nudges at day 4, then day 14, then stops', () => {
    expect(followUpDue(sentAgo(3), now)).toBe(false)
    expect(followUpDue(sentAgo(4), now)).toBe(true)
    expect(followUpDue(sentAgo(10, 2), now)).toBe(false)
    expect(followUpDue(sentAgo(14, 2), now)).toBe(true)
    expect(followUpDue(sentAgo(30, 3), now)).toBe(false)
  })
})

describe('role-aware ranking', () => {
  it('credits the CEO for CEO-led roles and the CTO for engineering ones', () => {
    const ceo = { ...founder, role: 'Co-founder & CEO' }
    const pm = { ...DEMO_PROFILE, roles: ['ai-pm'] }
    expect(rankOne(pm, ceo, startup).reasons.find((r) => r.kind === 'expertise')?.hook).toBe('ceo')
    expect(rankOne(pm, founder, startup).reasons.some((r) => r.kind === 'expertise')).toBe(false) // CTO, but PM is CEO-led
    expect(rankOne({ ...DEMO_PROFILE, roles: ['swe'] }, founder, startup).reasons.find((r) => r.kind === 'expertise')?.hook).toBe('engineering')
  })
})

describe('funding rounds', () => {
  const row = (company_key: string, announced_on: string, round: string | null, amount: string | null, source_name = 'Entrackr') => ({ company: company_key, company_key, round, amount, investors: [], announced_on, source_name, source_url: `https://news.example/${company_key}/${announced_on}` })
  it('keeps the latest round per company and fills gaps from another report of the same deal', () => {
    const m = latestRounds([row('acme', '2026-12-03', null, '$8 Mn'), row('acme', '2026-11-30', 'Series A', '$8 Mn', 'Inc42 Funding Galore'), row('acme', '2025-01-01', 'Seed', '$1 Mn'), row('beta', '2026-10-01', 'Seed', null)])
    expect(m.get('acme')).toMatchObject({ on: '2026-12-03', round: 'Series A', amount: '$8 Mn', source: 'Entrackr' }) // the 2025 seed is a different deal
    expect(m.get('beta')?.round).toBe('Seed')
  })
  it('uses the same company key as Opportunity OS (lib/funding/parse.ts)', () => {
    expect(companyKey('Ripik.ai')).toBe('ripik')
    expect(companyKey('Juspay Technologies Pvt Ltd')).toBe('juspay')
    expect(companyKey('Magic Inc')).toBe('magic')
  })
  it('ranks a recent round and congratulates with a cited fact; an old one is ignored', () => {
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    const fresh = { company: 'Acme AI', key: 'acme', round: 'Series A', amount: '$8 Mn', investors: ['Z47'], on: day(20), source: 'Entrackr', url: 'https://news.example/acme' }
    const m = rankOne(DEMO_PROFILE, founder, startup, fresh)
    expect(m.reasons.find((r) => r.kind === 'funding')?.text).toMatch(/^Raised a Series A round on /)
    const d = compose(DEMO_PROFILE, m)
    expect(d.body).toContain('Congrats on the Series A round.')
    expect(d.facts).toEqual(expect.arrayContaining([expect.objectContaining({ source: 'https://news.example/acme' })]))
    const old = rankOne(DEMO_PROFILE, founder, startup, { ...fresh, on: day(400) })
    expect(old.reasons.some((r) => r.kind === 'funding')).toBe(false)
    expect(compose(DEMO_PROFILE, old).body).not.toContain('Congrats')
    expect(compose(DEMO_PROFILE, rankOne(DEMO_PROFILE, founder, startup, { ...fresh, round: 'Debt' })).body).toContain('Congrats on the new funding.')
  })
})
