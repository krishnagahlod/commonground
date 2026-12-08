import type { Ask, JobRef, Match, Profile } from '../types'
import { ROLES, rolesFor } from './roles'
import { fmtDay, fmtRound, isRecent } from './funding'

export interface Draft {
  subject: string
  body: string
  facts: { fact: string; source: string | null }[] // every claim in the email, with where it came from
}

const first = (name: string) => name.split(/\s+/)[0]
const yy = (y: string) => (y ? `'${y.slice(-2)}` : '')
const clean = (s: string) => s.trim().replace(/\.$/, '')

/**
 * Template-first email: every sentence is built from one ranked reason or one field the user
 * typed, so nothing in it can be untrue. Short on purpose: founders read on phones.
 */
/** The ask a new draft starts with: a chat if that's what the user asked for, the job otherwise. */
export const defaultAsk = (p: Profile): Ask => (p.ask === 'chat' ? 'chat' : 'job')

export function compose(p: Profile, m: Match, x: { ask?: Ask; job?: JobRef } = {}): Draft {
  const { job } = x
  const want = x.ask ?? defaultAsk(p)
  const { founder: f, startup: s, reasons } = m
  const facts: Draft['facts'] = []
  const by = (k: string) => reasons.find((r) => r.kind === k)
  const mySchool = p.schools[0] ?? ''
  const final = p.gradYear && +p.gradYear - new Date().getFullYear() <= 1
  const me = final ? 'a final-year student' : `a student${p.gradYear ? ` (class of ${p.gradYear})` : ''}`
  // The role this email is about: the job, else the role this company fits, else the first one picked, else engineering.
  const fitId = reasons.find((r) => r.kind === 'role')?.hook
  const noun = (ROLES.find((r) => r.id === fitId) ?? rolesFor(p)[0])?.noun ?? 'engineering'
  const role = job ? `${clean(job.title)} role` : p.ask === 'full-time' ? `full-time ${noun} role` : `${noun} internship`

  // Opener: the strongest piece of common ground, said once, plainly.
  let opener: string
  const school = by('school'), co = by('company'), alumni = by('alumni')
  if (school) {
    opener = `I'm ${me} at ${school.hook}, where you studied too.`
    facts.push({ fact: `${f.name} studied at ${school.hook}`, source: f.sources[0] })
  } else if (co) {
    opener = `We both spent time at ${co.hook}, you before starting ${s.name}.`
    facts.push({ fact: `${f.name} worked at ${co.hook}`, source: f.sources[0] })
  } else if (alumni) {
    opener = `Fellow IITian here: I'm at ${mySchool} ${yy(p.gradYear)}, you're from ${alumni.hook}.`
    facts.push({ fact: `${f.name} studied at ${alumni.hook}`, source: f.sources[0] })
  } else {
    opener = `I'm ${p.headline ? clean(p.headline) : `a student at ${mySchool}`}, and I've been following ${s.name}.`
  }

  const why = `${s.name} is working on something I care about: ${clean(s.oneLiner).replace(/^./, (c) => c.toLowerCase())}.`
  facts.push({ fact: `${s.name}: ${s.oneLiner}`, source: s.sources[0] })
  const opening = job ? `I saw the ${clean(job.title)} opening.` : ''
  if (job) facts.push({ fact: `${s.name} is hiring: ${job.title}`, source: job.url })
  // A recent round, from the news, with its link: matched to Way In's own hand-checked startup list only.
  const fr = m.funding && isRecent(m.funding) ? m.funding : null
  const named = fr?.round && fr.round !== 'Debt' ? `${fr.round} round` : 'new funding'
  const congrats = fr ? `Congrats on the ${named}.` : ''
  if (fr) facts.push({ fact: `${s.name} raised ${fmtRound(fr)} on ${fmtDay(fr.on)}`, source: fr.url })

  const skills = by('skills')
  const fit = skills ? `I build with ${skills.hook}, which is close to what your team works on.` : ''
  if (skills) facts.push({ fact: `Shared skills: ${skills.hook}`, source: null })

  const url = p.proofUrl?.trim()
  const proof = p.proudestBuild ? `Most recently I built ${clean(p.proudestBuild)}${url ? ` (${url})` : ''}.` : url ? `Here is some of my recent work: ${url}.` : ''
  if (url) facts.push({ fact: 'Your proof of work', source: url })
  const a = job ? 'the' : /^[aeiou]/i.test(role) ? 'an' : 'a'
  const ask =
    want === 'chat'
      ? `Would you be open to a 15-minute chat? I'd value your view on ${s.sector === 'AI' ? 'building AI' : s.sector.toLowerCase()} in India.`
      : want === 'referral'
        ? `Would you be open to referring me for ${a} ${role} at ${s.name}, or pointing me to the person hiring for it?`
        : `Would you be open to a 15-minute call about ${a} ${role} at ${s.name}? I can start immediately.`

  const body = [`Hi ${first(f.name)},`, [opener, congrats, why, opening].filter(Boolean).join(' '), [fit, proof].filter(Boolean).join(' '), ask, `Thanks,\n${p.name}${p.link ? `\n${p.link}` : ''}`]
    .filter(Boolean)
    .join('\n\n')

  const subject = co && !school ? `Ex-${co.hook} → ${s.name}` : mySchool ? `${mySchool} ${yy(p.gradYear)} → ${s.name}` : `${p.name} → ${s.name}`

  return { subject: subject.replace(/\s+/g, ' ').trim(), body, facts }
}

/** A short bump in the same thread. `subject` is the one actually sent, so the reply threads. */
export function followUp(p: Profile, m: Match, subject = compose(p, m).subject): Draft {
  return {
    subject: subject.startsWith('Re: ') ? subject : `Re: ${subject}`,
    body: `Hi ${first(m.founder.name)},\n\nBumping this in case it got buried. Happy to send a short note on what I'd work on at ${m.startup.name} first, if that's easier.\n\nThanks,\n${p.name}`,
    facts: [],
  }
}

/** Words the AI rewrite added that the draft did not contain: names, numbers, places. */
// Verbs that turn a sentence into a claim about what someone did; a rewrite may not introduce one.
const CLAIM_VERBS = /\b(raised|raising|led|leading|founded|launched|scaled|grew|won|interned|managed|shipped|published|acquired|hired|built|worked)\b/gi
// Quantities written as words slip past a digit check ("five thousand users", "two lakh").
const QUANTITY_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|dozens?|hundreds?|thousands?|millions?|billions?|lakhs?|crores?|percent)\b/gi

/**
 * Everything a rewrite adds that the draft did not have: capitalised names, numbers (years, ₹/$
 * amounts, percentages), URLs and domains, claim verbs and quantity words. Empty means safe to use.
 */
export function inventedTerms(draft: string, rewrite: string): string[] {
  const strip = (w: string) => w.toLowerCase().replace(/[.,;:!?)]+$/, '')
  // Whole tokens and their parts, so "15-minute" in the draft makes "15" known.
  const known = new Set((draft.match(/[\w'+.#/:₹$-]+/g) ?? []).flatMap((t) => [t, ...t.split(/[-/:'’]/)]).map((t) => strip(t).replace(/^[₹$]/, '')))
  const has = (w: string) => known.has(strip(w))
  const names = [...rewrite.matchAll(/(?<![.!?\n]\s*|^)\b([A-Z][A-Za-z0-9+#.-]+)|([₹$]?\d[\d,.%]*)/g)].map((x) => (x[1] ?? x[2]).replace(/[.,]$/, ''))
  const links = rewrite.match(/\b(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|io|ai|dev|app|co|org|net)\b(?:\/\S*)?/gi) ?? []
  const words = [...(rewrite.match(CLAIM_VERBS) ?? []), ...(rewrite.match(QUANTITY_WORDS) ?? [])]
  return [...new Set([...names, ...links, ...words].filter((w) => !has(w.replace(/^[₹$]/, ''))))]
}

export const gmailLink = (to: string, d: { subject: string; body: string }) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`

export const mailtoLink = (to: string, d: { subject: string; body: string }) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`

