import { useEffect, useState } from 'react'
import type { Outreach, Profile } from '../types'

/** useState that persists to localStorage: the whole app is client-side, so this is the database. */
export function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key)
      if (!s) return initial
      const saved = JSON.parse(s) as T
      // Fill fields an older or partial save is missing, so a stale profile can't crash the app.
      return initial && typeof initial === 'object' && !Array.isArray(initial) ? { ...initial, ...saved } : saved
    } catch {
      return initial
    }
  })
  useEffect(() => localStorage.setItem(key, JSON.stringify(v)), [key, v])
  return [v, setV] as const
}

// Krishna's own profile, from the application form, so reviewers see the flow with real data.
export const DEMO_PROFILE: Profile = {
  name: 'Krishna Gahlod',
  email: '',
  headline: 'a final-year student at IIT Bombay who ships AI products',
  schools: ['IIT Bombay'],
  gradYear: '2027',
  companies: [],
  skills: ['React', 'Next.js', 'TypeScript', 'Python', 'FastAPI', 'PostgreSQL', 'Supabase', 'LLMs', 'n8n', 'Tailwind CSS'],
  interests: ['AI', 'Careers & HR', 'Edtech', 'Consumer', 'Dev tools'],
  cities: ['Mumbai', 'Bengaluru', 'Remote'],
  stages: ['Seed', 'Series A', 'Series B'],
  proudestBuild: 'golash.in, five AI tools for students, including an interview-prep coach and an opportunity tracker',
  link: 'https://golash.in',
  ask: 'internship',
  roles: ['ai-pm', 'fde'],
  proofUrl: '',
}

export const EMPTY_PROFILE: Profile = { ...DEMO_PROFILE, name: '', headline: '', schools: [], gradYear: '', skills: [], interests: [], cities: [], stages: [], proudestBuild: '', link: '', roles: [], proofUrl: '' }

export const blankOutreach = (founderId: string, subject: string, body: string): Outreach => ({
  founderId,
  subject,
  body,
  stage: 'drafted',
  sentAt: null,
  history: [{ stage: 'drafted', at: new Date().toISOString() }],
  note: '',
})
