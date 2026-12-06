import { describe, expect, it } from 'vitest'
import db from '../data/db.json'
import type { DB, Founder, Startup } from '../types'
import { extractProfile } from './extract'
import { rankAll, rankOne } from './rank'
import { compose, inventedTerms } from './compose'
import { DEMO_PROFILE } from './store'
import { canonSchool } from './dict'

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
    expect(inventedTerms(draft, 'Hi Asha, I study at IIT Bombay, interned at Google and built golash.in for 5000 users.')).toEqual(['Google', '5000'])
  })
})
