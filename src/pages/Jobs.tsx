import { useEffect, useMemo, useState } from 'react'
import type { Match, Outreach, Profile, Round } from '../types'
import { Button, Chip, Empty, PageHead, cx } from '../ui'
import { DAY, STALE_DAYS, fetchJobs, jobsReady, type Job } from '../lib/jobs'
import { rolesFor } from '../lib/roles'
import { companyKey, visitsIITB } from '../lib/rules'
import { fmtDay, fmtRound } from '../lib/funding'

const PAGE = 60
// Published addresses that reach whoever hires (from the companies' own careers or about pages).
const HIRING_INBOX = /^(careers?|jobs?|hiring|talent|recruit\w*|hr|people|work|joinus)@/i

export default function Jobs({ profile, matches, outreach, funding, iitb, onApply, onEmail }: { profile: Profile; matches: Match[]; outreach: Record<string, Outreach>; funding: Map<string, Round>; iitb: boolean; onApply: (j: Job) => void; onEmail: (j: Job, m: Match) => void }) {
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [error, setError] = useState('')
  const mine = rolesFor(profile)
  const [role, setRole] = useState<string | null>(mine.length ? 'mine' : null)
  const [kind, setKind] = useState<Job['kind'] | null>(profile.ask === 'internship' ? 'internship' : profile.ask === 'full-time' ? 'fulltime' : null)
  const [fresher, setFresher] = useState(true)
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [loadedAt] = useState(() => Date.now())

  useEffect(() => {
    fetchJobs().then(setJobs, (e: Error) => setError(e.message))
  }, [])

  // The best-ranked founder at each company we have, for "Email the founder".
  const founderAt = useMemo(() => {
    const m = new Map<string, Match>()
    for (const x of matches) if (!m.has(companyKey(x.startup.name))) m.set(companyKey(x.startup.name), x)
    return m
  }, [matches])

  if (!jobsReady) return <Empty title="Job feed not connected">This build has no Supabase settings (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).</Empty>
  if (error) return <Empty title="Couldn’t load jobs">{error}. Try again in a minute.</Empty>

  const now = loadedAt
  const want = (j: Job) => (role === 'mine' ? j.roles.some((r) => mine.includes(r)) : !role || j.roles.some((r) => r.id === role))
  const rows = (jobs ?? []).filter((j) => want(j) && (!kind || j.kind === kind) && (!fresher || j.level === 'fresher') && (!q || `${j.title} ${j.org} ${j.location ?? ''}`.toLowerCase().includes(q.toLowerCase())))
  const withFounder = rows.filter((j) => founderAt.has(companyKey(j.org))).length

  return (
    <div>
      <PageHead n="02" kicker="Find jobs" title="Who is hiring for your roles">
        Open roles in India from Opportunity OS’s daily job feed, read from the companies’ own job boards. Apply on their page, or email a founder we have a sourced profile for.
      </PageHead>

      <dl className="rule grid grid-cols-3 divide-x divide-line border-b border-line">
        {(
          [
            ['Open roles in India', jobs ? jobs.length : '…'],
            ['Matching your filters', jobs ? rows.length : '…'],
            ['At companies with a founder here', jobs ? withFounder : '…'],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse py-4 [&:not(:first-child)]:pl-5">
            <dt className="label mt-1">{k}</dt>
            <dd className="t-num text-3xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="mr-3 flex h-9 w-64 items-center gap-2 border-b border-line-strong focus-within:border-fg">
          <input type="search" autoComplete="off" spellCheck={false} value={q} onChange={(e) => (setQ(e.target.value), setShown(PAGE))} placeholder="Title, company, city…" aria-label="Search jobs" className="h-full flex-1 bg-transparent text-sm outline-none" />
        </label>
        {mine.length > 0 && (
          <Chip on={role === 'mine'} onClick={() => setRole('mine')} title={mine.map((r) => r.label).join(', ')}>
            My roles
          </Chip>
        )}
        <Chip on={!role} onClick={() => setRole(null)}>
          All roles
        </Chip>
        {mine.map((r) => (
          <Chip key={r.id} on={role === r.id} onClick={() => setRole(r.id)}>
            {r.label}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        {(
          [
            ['internship', 'Internships'],
            ['fulltime', 'Full-time'],
          ] as const
        ).map(([k, l]) => (
          <Chip key={k} on={kind === k} onClick={() => setKind(kind === k ? null : k)}>
            {l}
          </Chip>
        ))}
        <Chip on={fresher} onClick={() => setFresher(!fresher)} title="Internships, and titles like graduate, trainee, junior or Engineer I">
          Fresher-friendly
        </Chip>
      </div>
      {!mine.length && (
        <p className="mt-3 text-sm text-mute">
          Pick your target roles on{' '}
          <a href="#background" className="link text-fg">
            Background
          </a>{' '}
          to filter this list.
        </p>
      )}

      {!jobs ? (
        <p role="status" className="py-12 text-center text-mute">
          Loading jobs…
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table aria-label="Open roles" className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-fg text-xs text-mute">
              <tr>
                <th scope="col" className="py-2.5 font-normal">Role</th>
                <th scope="col" className="py-2.5 font-normal">Company</th>
                <th scope="col" className="py-2.5 font-normal">Signals</th>
                <th scope="col" className="py-2.5 pr-2 text-right font-normal">Next step</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((j) => {
                const days = Math.floor((now - Date.parse(j.added)) / DAY)
                const f = founderAt.get(companyKey(j.org))
                const applied = outreach[`job:${j.id}`]
                const emailed = f && outreach[f.founder.id]
                const fr = funding.get(companyKey(j.org))
                const inbox = f?.startup.genericEmails.find((e) => HIRING_INBOX.test(e.address))
                return (
                  <tr key={j.id} className="border-b border-line align-top">
                    <td className="py-3.5 pr-4">
                      <p className="font-medium tracking-[-0.01em]">{j.title}</p>
                      <p className="text-xs text-mute">{[j.kind === 'internship' ? 'Internship' : 'Full-time', j.location, ...j.roles.slice(0, 2).map((r) => r.label)].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p>{j.org}</p>
                      {iitb && visitsIITB(j.org) && (
                        <p className="text-xs text-warn" title="Recruits at IIT Bombay. The placement policy bans contacting it directly.">
                          Recruits at IITB
                        </p>
                      )}
                      {/* Who to contact, in order: a hiring inbox the company published, then the founder. shortcut: the
                          hiring manager named in the post comes first in the plan, but the feed's descriptions are mostly empty. */}
                      {inbox && (
                        <p className="text-xs text-mute">
                          Hiring inbox: {inbox.address}{' '}
                          <a href={inbox.source} target="_blank" rel="noreferrer" className="link" title="Where it is published">
                            source ↗
                          </a>
                        </p>
                      )}
                      {f && <p className="text-xs text-mute">Founder here: {f.founder.name}</p>}
                    </td>
                    <td className="py-3.5 pr-4 text-xs whitespace-nowrap">
                      {j.level === 'fresher' && <p className="text-ok">Fresher-friendly</p>}
                      {j.level === 'senior' && <p className="text-mute">Senior title</p>}
                      {fr && (
                        // Outside Way In's own startups the match is by name only, so say so and link the source.
                        <a href={fr.url} target="_blank" rel="noreferrer" className="link block text-info" title={f ? `${fr.source}: ${fr.company}` : `${fr.source}: a company named ${fr.company}. Matched by name only, so open it to check it's this one.`}>
                          Raised {fmtRound(fr)} · {fmtDay(fr.on)}
                          {!f && ' ?'}
                        </a>
                      )}
                      <p className={cx('t-num', days > STALE_DAYS ? 'text-warn' : 'text-dim')} title="When Opportunity OS first saw it">
                        {days < 1 ? 'Found today' : `Found ${days}d ago`}
                        {days > STALE_DAYS && ' · may be stale'}
                      </p>
                    </td>
                    <td className="py-3.5 pr-2">
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        {applied ? (
                          <span className="text-xs text-ok">Applied</span>
                        ) : (
                          <a href={j.url} target="_blank" rel="noreferrer" onClick={(e) => (e.preventDefault(), onApply(j))} className="link text-sm">
                            Apply ↗
                          </a>
                        )}
                        {f && (
                          <Button className="!h-8" onClick={() => onEmail(j, f)}>
                            {emailed ? 'Open email' : `Email ${f.founder.name.split(' ')[0]}`}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && (
            <p role="status" className="py-12 text-center text-mute">
              No open roles match those filters.{' '}
              <button className="link text-fg" onClick={() => (setQ(''), setRole(null), setKind(null), setFresher(false))}>
                Clear filters
              </button>
            </p>
          )}
          {rows.length > shown && (
            <div className="mt-4 text-center">
              <Button onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
