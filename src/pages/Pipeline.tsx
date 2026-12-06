import type { Match, Outreach, Profile, Stage } from '../types'
import { Avatar, Button, Empty, cx } from '../ui'
import { followUp } from '../lib/compose'

const STAGES: [Stage, string][] = [
  ['drafted', 'Drafted'],
  ['sent', 'Sent'],
  ['replied', 'Replied'],
  ['meeting', 'Meeting'],
  ['closed', 'Closed'],
]
const FOLLOW_UP_DAYS = 5
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

export default function Pipeline({ profile, matches, outreach, update, openDraft }: { profile: Profile; matches: Match[]; outreach: Record<string, Outreach>; update: (id: string, o: Partial<Outreach>) => void; openDraft: (id: string) => void }) {
  const items = matches.filter((m) => outreach[m.founder.id])
  if (!items.length) return <Empty title="Nothing to track yet">Draft and send a few emails first.</Empty>

  const count = (s: Stage) => items.filter((m) => outreach[m.founder.id].stage === s).length
  const sent = items.filter((m) => outreach[m.founder.id].sentAt).length
  const replied = count('replied') + count('meeting')
  const move = (m: Match, stage: Stage) => {
    const o = outreach[m.founder.id]
    const at = new Date().toISOString()
    update(m.founder.id, { stage, history: [...o.history, { stage, at }], sentAt: stage === 'sent' && !o.sentAt ? at : o.sentAt })
  }

  return (
    <div className="rise">
      <p className="label">Step 04 · Track outreach</p>
      <h1 className="mt-3 font-serif text-5xl">
        The <em className="text-ember-soft">pipeline</em>
      </h1>
      <dl className="mt-6 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ['Sent', sent],
            ['Reply rate', sent ? `${Math.round((replied / sent) * 100)}%` : '—'],
            ['Meetings', count('meeting')],
            ['Follow-ups due', items.filter((m) => outreach[m.founder.id].stage === 'sent' && daysSince(outreach[m.founder.id].sentAt!) >= FOLLOW_UP_DAYS).length],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-panel p-4">
            <dt className="label">{k}</dt>
            <dd className="mt-1 font-serif text-3xl">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-4 md:grid-cols-3 xl:grid-cols-5">
        {STAGES.map(([stage, label]) => (
          <section key={stage} className="rounded-2xl border border-line bg-panel/60 p-3">
            <h2 className="label flex justify-between px-1">
              {label} <span>{count(stage)}</span>
            </h2>
            <ul className="mt-3 space-y-2">
              {items
                .filter((m) => outreach[m.founder.id].stage === stage)
                .map((m) => {
                  const o = outreach[m.founder.id]
                  const due = stage === 'sent' && o.sentAt && daysSince(o.sentAt) >= FOLLOW_UP_DAYS
                  return (
                    <li key={m.founder.id} className={cx('rounded-xl border bg-raised p-3 text-sm', due ? 'border-ember/50' : 'border-line')}>
                      <div className="flex items-center gap-2">
                        <Avatar name={m.founder.name} size={26} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.founder.name}</p>
                          <p className="truncate text-xs text-mute">{m.startup.name}</p>
                        </div>
                      </div>
                      {o.sentAt && <p className="mt-2 font-mono text-[10px] text-dim">sent {daysSince(o.sentAt)}d ago</p>}
                      {due && <p className="mt-1 text-xs text-ember-soft">Follow-up due</p>}
                      <textarea
                        value={o.note}
                        onChange={(e) => update(m.founder.id, { note: e.target.value })}
                        placeholder="Notes…"
                        aria-label={`Notes on ${m.founder.name}`}
                        rows={1}
                        className="mt-2 w-full resize-none rounded border border-transparent bg-transparent text-xs text-mute outline-none focus:border-line"
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <label className="sr-only" htmlFor={`st-${m.founder.id}`}>
                          Stage
                        </label>
                        <select id={`st-${m.founder.id}`} value={stage} onChange={(e) => move(m, e.target.value as Stage)} className="rounded border border-line bg-ink px-1 py-0.5 text-xs">
                          {STAGES.map(([s, l]) => (
                            <option key={s} value={s}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {stage === 'drafted' && (
                          <Button variant="quiet" className="!px-2 !py-0.5 text-xs" onClick={() => openDraft(m.founder.id)}>
                            open
                          </Button>
                        )}
                        {due && (
                          <Button variant="quiet" className="!px-2 !py-0.5 text-xs" onClick={() => (update(m.founder.id, { ...followUp(profile, m), stage: 'drafted' }), openDraft(m.founder.id))}>
                            follow up
                          </Button>
                        )}
                      </div>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
