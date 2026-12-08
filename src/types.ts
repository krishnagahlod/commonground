export type Source = string

export interface Startup {
  id: string
  name: string
  website: string
  domain: string
  oneLiner: string
  sector: string
  tags: string[]
  city: string | null
  founded: number | null
  stage: string | null
  fundingNote: string | null
  teamSize: string | null
  stack: string[]
  careersUrl: string | null
  genericEmails: { address: string; source: Source }[]
  whyWorkHere: string
  sources: Source[]
  mail?: MailDomain
}

/** What scripts/verify-emails.mjs learned about a company's mail domain. */
export interface MailDomain {
  mx: boolean
  provider: string | null // Google Workspace, Microsoft 365, Zoho, ...
  pattern: string | null // e.g. "{first}" or "{first}.{last}", learned from a published address
  evidence?: number // how many published named-person addresses at this domain the pattern was learned from
  checkedAt: string
}

export interface Founder {
  id: string
  startupId: string
  name: string
  role: string
  education: { school: string; degree: string | null; year: number | null }[]
  pastCompanies: { company: string; role: string | null }[]
  expertise: string[]
  location: string | null
  bio: string
  links: { linkedin: string | null; twitter: string | null; website: string | null; github: string | null }
  email: { address: string; source: Source } | null
  sources: Source[]
  emailStatus?: EmailStatus
}

export interface EmailStatus {
  /** published: found on a public page. pattern: built from the domain's known pattern. guess: most common pattern only. */
  confidence: 'published' | 'pattern' | 'guess' | 'none'
  address: string | null
  gravatar: boolean // the address has a public Gravatar, so it exists
  note: string
}

export interface DB {
  builtAt: string
  stats?: { gravatarConfirmed: number }
  startups: Startup[]
  founders: Founder[]
}

export interface Profile {
  name: string
  email: string
  headline: string
  schools: string[]
  gradYear: string
  companies: string[]
  skills: string[]
  interests: string[] // sectors / tags
  cities: string[]
  stages: string[]
  proudestBuild: string
  link: string
  ask: 'internship' | 'full-time' | 'chat'
  roles: string[] // ids from src/data/roles.json
  proofUrl: string // proof of work the email links to (a demo, teardown, PRD)
  placementRegistered?: boolean // IITB students: registered with the Placement Office (the policy then applies)
}

export interface Reason {
  kind: 'school' | 'alumni' | 'company' | 'skills' | 'sector' | 'role' | 'funding' | 'expertise' | 'city' | 'stage'
  text: string // shown in the UI
  hook: string // used in the email, written to the founder
  weight: number
}

export interface Match {
  founder: Founder
  startup: Startup
  score: number // 0-100
  reasons: Reason[]
  funding?: Round // the startup's latest round in the news, if any
}

/** A funding round from Opportunity OS's `funding_rounds` (news feeds; facts plus the citing link). */
export interface Round {
  company: string
  key: string // companyKey(company)
  round: string | null // "Series A", "Seed", "Debt"...
  amount: string | null // as reported: "$13 Mn", "₹125 Cr"
  investors: string[]
  on: string // YYYY-MM-DD
  source: string // "Inc42 Funding Galore", "Entrackr"...
  url: string
}

export type Stage = 'drafted' | 'applied' | 'sent' | 'replied' | 'meeting' | 'offer' | 'closed'

/** What an email asks for. */
export type Ask = 'job' | 'referral' | 'chat'

/** A job from Opportunity OS's feed, as the pipeline and the email cite it. */
export interface JobRef {
  id: string
  title: string
  org: string
  url: string
}

export interface Outreach {
  founderId: string // or "job:<id>" for an application with no email
  ask?: Ask
  job?: JobRef
  subject: string
  body: string
  stage: Stage
  sentAt: string | null
  scheduledAt?: string | null // a drafted email waiting for its send slot
  history: { stage: Stage; at: string }[]
  note: string
  permission?: boolean // the user confirmed Placement Office permission to contact this company
}
