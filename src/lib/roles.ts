import type { Profile } from '../types'
import ROLES_JSON from '../data/roles.json'

/** A target role: the job titles that mean it, and what a startup works on when it hires for it. Sectors follow InternPrep's IITB placement data. */
export interface Role {
  id: string
  label: string
  sector: string
  noun: string // used in the email: "a {noun} internship"
  lead: 'cto' | 'ceo' // which founder usually owns hiring for it
  titles: string[]
  signals: string[] // startup tags or one-liner words that suggest the role exists there
  proof: string // the proof of work that gets people hired for it
}

export const ROLES = ROLES_JSON as Role[]

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Whole words only, so "quant" doesn't match "quantity" and "ux" doesn't match "Linux".
const anyOf = (list: string[]) => (list.length ? new RegExp(`(?:^|[^a-z0-9])(?:${list.map(esc).join('|')})(?![a-z0-9])`, 'i') : /$^/)
const TITLE = new Map(ROLES.map((r) => [r.id, anyOf(r.titles)]))
const SIGNAL = new Map(ROLES.map((r) => [r.id, r.signals.map((s) => [s, anyOf([s])] as const)]))

export const rolesFor = (p: Profile) => ROLES.filter((r) => p.roles?.includes(r.id))

/** The roles a job title belongs to. */
export const titleRoles = (title: string) => ROLES.filter((r) => TITLE.get(r.id)!.test(title))

/** Which of a role's signals appear in this text. */
export const roleSignals = (r: Role, text: string) => SIGNAL.get(r.id)!.filter(([, re]) => re.test(text)).map(([s]) => s)
