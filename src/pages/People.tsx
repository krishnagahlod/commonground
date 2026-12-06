import { useMemo, useState } from 'react'
import type { Match, Outreach } from '../types'
import { Avatar, Button, Chip, EmailBadge, REASON_ICON, Score, cx } from '../ui'

export default function People({ matches, outreach, onOpen, onDraft }: { matches: Match[]; outreach: Record<string, Outreach>; onOpen: (m: Match) => void; onDraft: (ms: Match[]) => void }) {
  const [q, setQ] = useState('')
  const [sector, setSector] = useState<string | null>(null)
  const [reachable, setReachable] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())

  const sectors = useMemo(() => [...new Set(matches.map((m) => m.startup.sector))].sort(), [matches])
  const rows = matches.filter(
    (m) =>
      (!sector || m.startup.sector === sector) &&
      (!reachable || ['published', 'pattern'].includes(m.founder.emailStatus?.confidence ?? '')) &&
      (!q || `${m.founder.name} ${m.startup.name} ${m.startup.tags.join(' ')} ${m.founder.education.map((e) => e.school).join(' ')}`.toLowerCase().includes(q.toLowerCase())),
  )
  const warm = matches.filter((m) => m.reasons.some((r) => r.kind === 'school' || r.kind === 'company')).length
  const togglePick = (id: string) => setPicked((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])))

  return (
    <div className="rise">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label">Step 02 · Find the right people</p>
          <h1 className="mt-3 font-serif text-5xl">
            Your <em className="text-ember-soft">map</em>
          </h1>
          <p className="mt-2 text-mute">
            {matches.length} founders across {new Set(matches.map((m) => m.startup.id)).size} startups, ranked by what you have in common.{' '}
            <span className="text-paper">{warm} share a school or employer with you.</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button disabled={!picked.size} onClick={() => (onDraft(matches.filter((m) => picked.has(m.founder.id))), setPicked(new Set()))}>
            Draft {picked.size || ''} selected
          </Button>
          <Button variant="primary" onClick={() => onDraft(rows.slice(0, 10))}>
            Draft emails for top 10 →
          </Button>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search founder, company, school, tag…" aria-label="Search" className="mr-2 w-64 rounded-full border border-line bg-panel px-4 py-2 text-sm" />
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
          ✉ Reachable only
        </Chip>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-panel">
            <tr className="label">
              <th className="w-10 p-3" />
              <th className="p-3 font-normal">#</th>
              <th className="p-3 font-normal">Person</th>
              <th className="p-3 font-normal">Company</th>
              <th className="p-3 font-normal">Why them</th>
              <th className="p-3 font-normal">Match</th>
              <th className="p-3 font-normal">Email</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const o = outreach[m.founder.id]
              return (
                <tr key={m.founder.id} onClick={() => onOpen(m)} className="cursor-pointer border-t border-line transition hover:bg-raised">
                  <td className="p-3" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Select ${m.founder.name}`} checked={picked.has(m.founder.id)} onChange={() => togglePick(m.founder.id)} className="accent-[#ff6a1a]" />
                  </td>
                  <td className="p-3 font-mono text-xs text-dim">{matches.indexOf(m) + 1}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.founder.name} />
                      <div>
                        <p className="font-semibold">{m.founder.name}</p>
                        <p className="text-xs text-mute">{m.founder.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    <p className="font-medium">{m.startup.name}</p>
                    <p className="text-xs text-mute">
                      {[m.startup.sector, m.startup.stage, m.startup.city].filter(Boolean).join(' · ')}
                    </p>
                  </td>
                  <td className="p-3">
                    <div className="flex max-w-sm flex-wrap gap-1.5">
                      {m.reasons.slice(0, 3).map((r) => (
                        <span key={r.kind} className={cx('rounded-full px-2 py-0.5 text-xs', r.kind === 'school' || r.kind === 'company' ? 'bg-ember/15 text-ember-soft' : 'bg-raised text-mute')}>
                          {REASON_ICON[r.kind]} {r.text}
                        </span>
                      ))}
                      {!m.reasons.length && <span className="text-xs text-dim">No overlap yet</span>}
                    </div>
                  </td>
                  <td className="p-3">
                    <Score value={m.score} />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <EmailBadge status={m.founder.emailStatus} />
                      {o && <span className="font-mono text-[10px] uppercase text-leaf">{o.stage}</span>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-8 text-center text-mute">No one matches those filters.</p>}
      </div>
    </div>
  )
}
