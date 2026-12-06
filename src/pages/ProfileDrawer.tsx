import { useEffect } from 'react'
import type { Match } from '../types'
import { Avatar, Button, EmailBadge } from '../ui'

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return u
  }
}

export default function ProfileDrawer({ m, onClose, onDraft, drafted }: { m: Match; onClose: () => void; onDraft: () => void; drafted: boolean }) {
  const { founder: f, startup: s } = m
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const links = Object.entries(f.links).filter(([, v]) => v) as [string, string][]
  const max = Math.max(35, ...m.reasons.map((r) => r.weight))

  return (
    <div className="fade-in fixed inset-0 z-40 flex justify-end bg-fg/25 backdrop-blur-[2px]" onClick={onClose}>
      <aside role="dialog" aria-modal aria-label={`${f.name} profile`} onClick={(e) => e.stopPropagation()} className="slide-in scroll-thin flex h-full w-full max-w-[580px] flex-col overflow-y-auto border-l border-line bg-bg shadow-[0_0_60px_-20px_rgb(0_0_0/0.35)]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-6 py-3 backdrop-blur sm:px-8">
          <p className="label">Profile</p>
          <button onClick={onClose} className="flex items-center gap-2 text-xs text-mute hover:text-fg" aria-label="Close">
            <kbd>Esc</kbd> Close
          </button>
        </div>

        <div className="flex-1 px-6 sm:px-8">
          <div className="mt-8 flex items-center gap-4">
            <Avatar name={f.name} size={52} />
            <div className="min-w-0">
              <h2 className="text-[1.9rem] leading-none font-medium tracking-[-0.035em]">{f.name}</h2>
              <p className="mt-1.5 text-sm text-mute">
                {f.role} · <span className="text-fg">{s.name}</span>
                {f.location ? ` · ${f.location}` : ''}
              </p>
            </div>
          </div>
          {f.bio && <p className="mt-5 text-[15px] leading-relaxed">{f.bio}</p>}
          {links.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-4 text-xs">
              {links.map(([k, v]) => (
                <a key={k} href={v} target="_blank" rel="noreferrer" className="link capitalize">
                  {k} ↗
                </a>
              ))}
            </div>
          )}

          <section className="mt-8 rounded-lg border border-line bg-surface p-5">
            <div className="flex items-end justify-between">
              <p className="text-sm font-medium">What you have in common</p>
              <p className="t-num text-4xl leading-none font-medium">
                {m.score}
                <span className="text-sm text-dim">/100</span>
              </p>
            </div>
            <ul className="mt-4 space-y-3">
              {m.reasons.map((r) => (
                <li key={r.kind}>
                  <div className="flex justify-between gap-4 text-sm">
                    <span>{r.text}</span>
                    <span className="t-num text-xs text-mute">+{r.weight}</span>
                  </div>
                  <div className="mt-1.5 h-[3px] bg-line">
                    <div className="h-full bg-fg" style={{ width: `${(r.weight / max) * 100}%` }} />
                  </div>
                </li>
              ))}
              {!m.reasons.length && <li className="text-sm text-mute">Nothing shared yet. Add more to your background.</li>}
            </ul>
          </section>

          <dl className="mt-6 text-sm">
            <Row k="Experience">
              {f.pastCompanies.length ? (
                <ul className="space-y-1.5">
                  <li>
                    {f.role}, {s.name} <span className="text-mute">· now</span>
                  </li>
                  {f.pastCompanies.map((c, i) => (
                    <li key={i}>
                      {c.company}
                      {c.role && <span className="text-mute"> · {c.role}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-mute">Not on public record</span>
              )}
            </Row>
            <Row k="Education">
              {f.education.length ? (
                <ul className="space-y-1.5">
                  {f.education.map((e, i) => (
                    <li key={i}>
                      {e.school}
                      <span className="text-mute">{[e.degree, e.year].filter(Boolean).map((x) => ` · ${x}`)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-mute">Not on public record</span>
              )}
            </Row>
            {f.expertise.length > 0 && <Row k="Works on">{f.expertise.join(', ')}</Row>}
            <Row k="Email">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px]">{f.emailStatus?.address ?? 'none'}</span>
                <EmailBadge status={f.emailStatus} />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-mute">{f.emailStatus?.note}</p>
              {s.mail && (
                <p className="mt-1 text-xs text-dim">
                  {s.domain}: {s.mail.mx ? `accepts mail via ${s.mail.provider}` : 'no MX record'}
                  {s.mail.pattern ? ` · format ${s.mail.pattern}@` : ''}
                </p>
              )}
            </Row>
          </dl>

          <h3 className="mt-10 text-lg font-medium tracking-[-0.02em]">{s.name}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-mute">{s.oneLiner}</p>
          <dl className="mt-4 text-sm">
            {(
              [
                ['Sector', s.sector],
                ['Stage', s.stage],
                ['Founded', s.founded],
                ['City', s.city],
                ['Team', s.teamSize],
                ['Funding', s.fundingNote],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <Row key={k} k={k}>
                  {v}
                </Row>
              ))}
            <Row k="Why work here">{s.whyWorkHere}</Row>
            <Row k="Links">
              <span className="flex gap-4">
                <a href={s.website} target="_blank" rel="noreferrer" className="link">
                  {host(s.website)} ↗
                </a>
                {s.careersUrl && (
                  <a href={s.careersUrl} target="_blank" rel="noreferrer" className="link">
                    Careers ↗
                  </a>
                )}
              </span>
            </Row>
            <Row k="Sources">
              <ul className="space-y-1 text-xs">
                {[...new Set([...f.sources, ...s.sources])].map((u) => (
                  <li key={u}>
                    <a href={u} target="_blank" rel="noreferrer" className="break-all text-mute hover:text-fg">
                      {host(u)} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </Row>
          </dl>
        </div>

        <div className="sticky bottom-0 mt-8 border-t border-line bg-bg/90 px-6 py-4 backdrop-blur sm:px-8">
          <Button variant="primary" className="h-10 w-full" onClick={onDraft}>
            {drafted ? 'Open draft' : 'Write email'}
          </Button>
        </div>
      </aside>
    </div>
  )
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4 border-t border-line py-3">
      <dt className="text-mute">{k}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
