import { useEffect } from 'react'
import type { Match } from '../types'
import { Avatar, Button, EmailBadge, REASON_ICON, Score } from '../ui'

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

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside role="dialog" aria-modal aria-label={`${f.name} profile`} onClick={(e) => e.stopPropagation()} className="scroll-thin h-full w-full max-w-xl overflow-y-auto border-l border-line bg-panel px-6 pt-6 sm:px-8 sm:pt-8">
        <div className="flex items-start justify-between">
          <p className="label">Profile</p>
          <button onClick={onClose} className="text-mute hover:text-paper" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <Avatar name={f.name} size={56} />
          <div>
            <h2 className="font-serif text-4xl leading-none">{f.name}</h2>
            <p className="mt-1 text-mute">
              {f.role} · <span className="text-paper">{s.name}</span>
              {f.location ? ` · ${f.location}` : ''}
            </p>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-paper/90">{f.bio}</p>
        {links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            {links.map(([k, v]) => (
              <a key={k} href={v} target="_blank" rel="noreferrer" className="text-ember-soft underline-offset-4 hover:underline">
                {k} ↗
              </a>
            ))}
          </div>
        )}

        <section className="mt-6 rounded-2xl border border-ember/30 bg-ember/5 p-4">
          <div className="flex items-center justify-between">
            <p className="label !text-ember-soft">What you have in common</p>
            <Score value={m.score} />
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {m.reasons.map((r) => (
              <li key={r.kind} className="flex justify-between gap-4">
                <span>
                  {REASON_ICON[r.kind]} {r.text}
                </span>
                <span className="font-mono text-xs text-dim">+{r.weight}</span>
              </li>
            ))}
            {!m.reasons.length && <li className="text-mute">Nothing shared yet. Add more to your background.</li>}
          </ul>
        </section>

        <Section title="Experience">
          {f.pastCompanies.length ? (
            <ul className="space-y-2">
              <li>
                <span className="font-medium">{f.role}</span> <span className="text-mute">· {s.name} (now)</span>
              </li>
              {f.pastCompanies.map((c, i) => (
                <li key={i}>
                  <span className="font-medium">{c.company}</span>
                  {c.role && <span className="text-mute"> · {c.role}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">Not on public record.</p>
          )}
        </Section>

        <Section title="Education">
          {f.education.length ? (
            <ul className="space-y-2">
              {f.education.map((e, i) => (
                <li key={i}>
                  <span className="font-medium">{e.school}</span>
                  <span className="text-mute">{[e.degree, e.year].filter(Boolean).map((x) => ` · ${x}`)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">Not on public record.</p>
          )}
        </Section>

        {f.expertise.length > 0 && (
          <Section title="Works on">
            <div className="flex flex-wrap gap-1.5">
              {f.expertise.map((x) => (
                <span key={x} className="rounded-full bg-raised px-2 py-0.5 text-xs text-mute">
                  {x}
                </span>
              ))}
            </div>
          </Section>
        )}

        <Section title={`About ${s.name}`}>
          <p>{s.oneLiner}</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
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
                <div key={k} className={k === 'Funding' ? 'col-span-2' : ''}>
                  <dt className="label">{k}</dt>
                  <dd className="mt-0.5 text-paper">{v}</dd>
                </div>
              ))}
          </dl>
          <p className="mt-3 text-sm italic text-mute">“{s.whyWorkHere}”</p>
          <div className="mt-3 flex gap-4 text-xs">
            <a href={s.website} target="_blank" rel="noreferrer" className="text-ember-soft hover:underline">
              {host(s.website)} ↗
            </a>
            {s.careersUrl && (
              <a href={s.careersUrl} target="_blank" rel="noreferrer" className="text-ember-soft hover:underline">
                careers ↗
              </a>
            )}
          </div>
        </Section>

        <Section title="Email">
          <div className="flex items-center gap-2">
            <EmailBadge status={f.emailStatus} />
            <span className="font-mono text-sm">{f.emailStatus?.address ?? 'none'}</span>
          </div>
          <p className="mt-2 text-xs text-mute">{f.emailStatus?.note}</p>
          {s.mail && (
            <p className="mt-1 text-xs text-dim">
              {s.domain}: {s.mail.mx ? `accepts mail via ${s.mail.provider}` : 'no MX record'}
              {s.mail.pattern ? ` · format ${s.mail.pattern}@` : ''}
            </p>
          )}
        </Section>

        <Section title="Sources">
          <ul className="space-y-1 text-xs">
            {[...new Set([...f.sources, ...s.sources])].map((u) => (
              <li key={u}>
                <a href={u} target="_blank" rel="noreferrer" className="break-all text-mute hover:text-paper">
                  {host(u)} ↗
                </a>
              </li>
            ))}
          </ul>
        </Section>

        <div className="sticky bottom-0 -mx-6 mt-8 border-t border-line bg-panel px-6 py-4 sm:-mx-8 sm:px-8">
          <Button variant="primary" className="w-full" onClick={onDraft}>
            {drafted ? 'Open draft →' : 'Write email →'}
          </Button>
        </div>
      </aside>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 border-t border-line pt-5 text-sm">
      <p className="label mb-3">{title}</p>
      {children}
    </section>
  )
}
