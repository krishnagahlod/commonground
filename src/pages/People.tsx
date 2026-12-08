import { useEffect, useMemo, useRef, useState } from 'react'
import type { Match, Outreach } from '../types'
import { Avatar, Button, Chip, EmailBadge, PageHead, ReasonTag, Score } from '../ui'
import { visitsIITB } from '../lib/rules'
import { fmtDay, fmtRound } from '../lib/funding'

export default function People({ matches, outreach, onOpen, onDraft, iitb }: { matches: Match[]; outreach: Record<string, Outreach>; onOpen: (m: Match) => void; onDraft: (ms: Match[]) => void; iitb: boolean }) {
  const [q, setQ] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [reachable, setReachable] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [active, setActive] = useState(-1)
  const search = useRef<HTMLInputElement>(null)

  const sectors = useMemo(() => [...new Set(matches.map((m) => m.startup.sector))].sort(), [matches])
  const rows = matches.filter(
    (m) =>
      (!sector || m.startup.sector === sector) &&
      (!reachable || ['published', 'pattern'].includes(m.founder.emailStatus?.confidence ?? '')) &&
      (!q || `${m.founder.name} ${m.startup.name} ${m.startup.tags.join(' ')} ${m.founder.education.map((e) => e.school).join(' ')}`.toLowerCase().includes(q.toLowerCase())),
  )
  const warm = matches.filter((m) => m.reasons.some((r) => r.kind === 'school' || r.kind === 'company')).length
  const togglePick = (id: string) => setPicked((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])))

  // Keyboard triage, as in the Karya CRM: J/K move, Enter opens, X selects, / searches.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, button, a, summary, [role=button], [role=dialog]') || document.querySelector('[role=dialog]')) return
      const k = e.key.toLowerCase()
      if (k === '/') {
        e.preventDefault()
        search.current?.focus()
      } else if (k === 'j') setActive((a) => Math.min(rows.length - 1, a + 1))
      else if (k === 'k') setActive((a) => Math.max(0, a - 1))
      else if (k === 'enter' && rows[active]) onOpen(rows[active])
      else if (k === 'x' && rows[active]) togglePick(rows[active].founder.id)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [rows, active, onOpen])
  useEffect(() => {
    document.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <div>
      <PageHead
        n="03"
        kicker="Find people"
        title="The founders you share the most with"
        aside={
          <div className="flex gap-2">
            <Button disabled={!picked.size} onClick={() => (onDraft(matches.filter((m) => picked.has(m.founder.id))), setPicked(new Set()))}>
              {picked.size ? `Draft ${picked.size} selected` : 'Select people to draft'}
            </Button>
            <Button variant="primary" disabled={!rows.length} onClick={() => onDraft(rows.slice(0, 10))}>
              Draft the top 10
            </Button>
          </div>
        }
      >
        Ranked by what you actually have in common. Every row says why.
      </PageHead>

      <dl className="rule grid grid-cols-3 divide-x divide-line border-b border-line">
        {(
          [
            ['Founders', matches.length],
            ['Startups', new Set(matches.map((m) => m.startup.id)).size],
            ['Share a school or employer with you', warm],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse py-4 [&:not(:first-child)]:pl-5">
            <dt className="label mt-1">{k}</dt>
            <dd className="t-num text-3xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="mr-3 flex h-9 w-72 items-center gap-2 border-b border-line-strong focus-within:border-fg">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden className="text-dim">
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <input ref={search} type="search" name="q" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Founder, company, school, tag…" aria-label="Search founders" className="h-full flex-1 bg-transparent text-sm outline-none" />
          <kbd>/</kbd>
        </label>
        <Chip on={!sector} onClick={() => setSector(null)}>
          All
        </Chip>
        {sectors.map((s) => (
          <Chip key={s} on={sector === s} onClick={() => setSector(sector === s ? null : s)}>
            {s}
          </Chip>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <Chip on={reachable} onClick={() => setReachable(!reachable)} title="Only founders with a published or pattern-confirmed address">
          Reachable only
        </Chip>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table aria-label="Founders ranked by match" className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-fg text-xs text-mute">
            <tr>
              <th scope="col" className="w-8 py-2.5 font-normal">
                <span className="sr-only">Select</span>
              </th>
              <th scope="col" className="w-10 py-2.5 font-normal">#</th>
              <th scope="col" className="py-2.5 font-normal">Person</th>
              <th scope="col" className="py-2.5 font-normal">Company</th>
              <th scope="col" className="py-2.5 font-normal">Why them</th>
              <th scope="col" className="py-2.5 font-normal">Match</th>
              <th scope="col" className="py-2.5 pr-2 font-normal">Email</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => {
              const o = outreach[m.founder.id]
              return (
                <tr key={m.founder.id} data-row={i} data-active={i === active} onClick={() => (setActive(i), onOpen(m))} className="group cursor-pointer border-b border-line transition-colors duration-150 hover:bg-surface">
                  <td onClick={(e) => e.stopPropagation()}>
                    <label className="flex cursor-pointer items-center py-4 pr-2 pl-1">
                      <input type="checkbox" aria-label={`Select ${m.founder.name}`} checked={picked.has(m.founder.id)} onChange={() => togglePick(m.founder.id)} className="size-4 accent-fg" />
                    </label>
                  </td>
                  <td className="t-num py-3.5 text-xs text-dim">{String(matches.indexOf(m) + 1).padStart(2, '0')}</td>
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.founder.name} />
                      <div className="min-w-0">
                        <button onClick={(e) => (e.stopPropagation(), setActive(i), onOpen(m))} className="text-left font-medium tracking-[-0.01em] hover:underline">
                          {m.founder.name}
                        </button>
                        <p className="truncate text-xs text-mute">{m.founder.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4">
                    <p>{m.startup.name}</p>
                    {iitb && visitsIITB(m.startup.name) && (
                      <p className="text-xs text-warn" title="Recruits at IIT Bombay. The placement policy bans contacting it directly.">
                        Recruits at IITB
                      </p>
                    )}
                    <p className="text-xs text-mute">{[m.startup.sector, m.startup.stage, m.startup.city].filter(Boolean).join(' · ')}</p>
                    {m.funding && (
                      <a href={m.funding.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="link text-xs text-info" title={`${m.funding.source}, ${m.funding.on}`}>
                        Raised {fmtRound(m.funding)} · {fmtDay(m.funding.on)}
                      </a>
                    )}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="flex max-w-xs flex-col gap-1">
                      {m.reasons.slice(0, 2).map((r) => (
                        <ReasonTag key={r.kind} r={r} />
                      ))}
                      {m.reasons.length > 2 && <span className="pl-3 text-xs text-dim">+{m.reasons.length - 2} more</span>}
                      {!m.reasons.length && <span className="text-xs text-dim">No overlap yet</span>}
                    </div>
                  </td>
                  <td className="py-3.5 pr-4">
                    <Score value={m.score} />
                  </td>
                  <td className="py-3.5 pr-2">
                    <div className="flex items-center gap-2">
                      <EmailBadge status={m.founder.emailStatus} />
                      {o && <span className="text-xs text-mute capitalize">{o.stage}</span>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && (
          <p role="status" className="py-12 text-center text-mute">
            No one matches those filters.{' '}
            <button className="link text-fg" onClick={() => (setQ(''), setSector(null), setReachable(false))}>
              Clear filters
            </button>
          </p>
        )}
      </div>
      <p className="mt-4 hidden items-center gap-4 text-xs text-dim sm:flex">
        <span>
          <kbd>J</kbd> <kbd>K</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> open
        </span>
        <span>
          <kbd>X</kbd> select
        </span>
        <span>
          <kbd>/</kbd> search
        </span>
      </p>
    </div>
  )
}
