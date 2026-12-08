import { Fragment, useState } from 'react'
import type { DB, Round } from '../types'
import { EmailBadge, PageHead, cx } from '../ui'
import { companyKey } from '../lib/rules'
import { fmtDay, fmtRound } from '../lib/funding'

const CONF_BAR = { published: 'bg-ok', pattern: 'bg-info', guess: 'bg-warn/70', none: 'bg-line-strong' } as const

export default function DataPage({ db, funding }: { db: DB; funding: Map<string, Round> }) {
  const [open, setOpen] = useState<string | null>(null)
  const conf = db.founders.reduce<Record<string, number>>((t, f) => ({ ...t, [f.emailStatus?.confidence ?? 'none']: (t[f.emailStatus?.confidence ?? 'none'] ?? 0) + 1 }), {})
  const providers = Object.entries(db.startups.reduce<Record<string, number>>((t, s) => (s.mail?.provider ? { ...t, [s.mail.provider]: (t[s.mail.provider] ?? 0) + 1 } : t), {})).sort((a, b) => b[1] - a[1])
  const gravatar = db.stats?.gravatarConfirmed ?? 0
  const withSchool = db.founders.filter((f) => f.education.length).length
  const mx = db.startups.filter((s) => s.mail?.mx).length
  const ours = new Set(db.startups.map((s) => companyKey(s.name)))
  const newlyFunded = [...funding.values()].filter((r) => !ours.has(r.key)).sort((a, b) => b.on.localeCompare(a.on)).slice(0, 40)

  return (
    <div>
      <PageHead n="06" kicker="The database" title="Sourced from public pages, cited line by line.">
        {db.startups.length} startups in India, picked as places a student engineer would want to work, and their {db.founders.length} founders. Every record links to the public page it came from. Built {new Date(db.builtAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
      </PageHead>

      <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4 md:divide-x md:divide-line">
        {(
          [
            ['Startups', db.startups.length],
            ['Founders with education on record', `${withSchool}/${db.founders.length}`],
            ['Domains that accept mail (MX)', `${mx}/${db.startups.length}`],
            ['Addresses confirmed via Gravatar', gravatar],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse py-5 md:[&:not(:first-child)]:pl-5">
            <dt className="label mt-1">{k}</dt>
            <dd className="t-num text-4xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="border-b border-fg pb-2.5 text-sm font-medium">Founder email confidence</h2>
          <div aria-hidden className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-sm">
            {(['published', 'pattern', 'guess', 'none'] as const).map((c) => (
              <div key={c} className={CONF_BAR[c]} style={{ width: `${((conf[c] ?? 0) / db.founders.length) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-3">
            {(['published', 'pattern', 'guess', 'none'] as const).map((c) => (
              <li key={c} className="flex items-center justify-between border-b border-line py-2.5 text-sm">
                <EmailBadge status={{ confidence: c, address: null, gravatar: false, note: '' }} />
                <span className="t-num">
                  {conf[c] ?? 0} <span className="text-dim">· {Math.round(((conf[c] ?? 0) / db.founders.length) * 100)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="border-b border-fg pb-2.5 text-sm font-medium">Who runs their mail</h2>
          <ul className="mt-1">
            {providers.slice(0, 5).map(([p, n]) => (
              <li key={p} className="border-b border-line py-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="truncate">{p}</span>
                  <span className="t-num">{n}</span>
                </div>
                <div className="mt-1.5 h-[3px] bg-line">
                  <div className="h-full bg-fg" style={{ width: `${(n / providers[0][1]) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-12 overflow-x-auto">
        <table aria-label="Startups in the database" className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-fg text-xs text-mute">
            <tr>
              <th scope="col" className="w-10 py-2.5 font-normal">#</th>
              <th scope="col" className="py-2.5 font-normal">Startup</th>
              <th scope="col" className="py-2.5 font-normal">Sector</th>
              <th scope="col" className="py-2.5 font-normal">Stage</th>
              <th scope="col" className="py-2.5 font-normal">Founders</th>
              <th scope="col" className="py-2.5 font-normal">Mail</th>
            </tr>
          </thead>
          <tbody>
            {db.startups.map((s, i) => (
              <Fragment key={s.id}>
                <tr onClick={() => setOpen(open === s.id ? null : s.id)} className={cx('cursor-pointer border-b border-line transition-colors duration-150 hover:bg-surface', open === s.id && 'bg-surface')}>
                  <td className="t-num py-3 text-xs text-dim">{String(i + 1).padStart(2, '0')}</td>
                  <td className="py-3 pr-4">
                    <button onClick={(e) => (e.stopPropagation(), setOpen(open === s.id ? null : s.id))} aria-expanded={open === s.id} aria-controls={`why-${s.id}`} className="text-left font-medium hover:underline">
                      {s.name}
                    </button>
                    <p className="text-xs text-mute">{s.oneLiner}</p>
                  </td>
                  <td className="py-3 pr-4 text-mute">{s.sector}</td>
                  <td className="py-3 pr-4 text-mute">{s.stage ?? '—'}</td>
                  <td className="py-3 pr-4 text-mute">
                    {db.founders
                      .filter((f) => f.startupId === s.id)
                      .map((f) => f.name)
                      .join(', ')}
                  </td>
                  <td className="py-3 text-xs text-mute">
                    {s.mail?.mx ? s.mail.provider : 'No MX'}
                    {s.mail?.pattern ? <span className="font-mono"> · {s.mail.pattern}@</span> : ''}
                  </td>
                </tr>
                {open === s.id && (
                  <tr id={`why-${s.id}`} className="border-b border-line bg-surface">
                    <td />
                    <td colSpan={5} className="pb-4 pr-4 text-xs">
                      <p className="leading-relaxed">
                        <span className="text-mute">Why work here: </span>
                        {s.whyWorkHere}
                      </p>
                      <ul className="mt-2 space-y-0.5">
                        {s.sources.map((u) => (
                          <li key={u}>
                            <a href={u} target="_blank" rel="noreferrer" className="break-all text-mute hover:text-fg">
                              {u} ↗
                            </a>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* The review list for growing the database: funded in the news, not in it yet. Each one still needs a hand check. */}
      {newlyFunded.length > 0 && (
        <section className="mt-14">
          <h2 className="border-b border-fg pb-2.5 text-sm font-medium">Recently funded, not in Way In yet</h2>
          <p className="mt-2 text-xs text-mute">From Inc42, Entrackr, YourStory, ET Tech and TechCrunch India, via Opportunity OS. Candidates to add, after checking each one by hand.</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {newlyFunded.map((r) => (
              <li key={r.key} className="flex flex-wrap items-baseline gap-x-4 py-2">
                <span className="t-num w-16 text-xs text-dim">{fmtDay(r.on)}</span>
                <span className="font-medium">{r.company}</span>
                <span className="text-mute">{fmtRound(r)}</span>
                <a href={r.url} target="_blank" rel="noreferrer" className="link ml-auto text-xs text-mute">
                  {r.source} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
