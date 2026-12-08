import { describe, expect, it } from 'vitest'
import db from '../data/db.json'
import type { DB, Founder, Startup } from '../types'
import { cvSections, extractProfile, runsToLines } from './extract'
import { rankAll, rankOne } from './rank'
import { compose, inventedTerms } from './compose'
import { DEMO_PROFILE } from './store'
import { canonSchool } from './dict'
import { DEFAULT_CAMPAIGN, nextSlots } from './schedule'
import { campusListLoaded, iitbRulesApply, visitsIITB } from './rules'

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
    const stranger = rankOne({ ...DEMO_PROFILE, schools: ['Harvard University'], interests: [], skills: [], cities: [], stages: [], ask: 'chat' }, founder, startup)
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
