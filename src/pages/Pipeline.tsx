import { useState } from 'react'
import type { Match, Outreach, Profile, Stage } from '../types'
import { Avatar, Empty, PageHead, cx } from '../ui'
import { followUp } from '../lib/compose'
import { fmtSlot } from '../lib/schedule'
import { iitbRulesApply } from '../lib/rules'

const STAGES: [Stage, string, string][] = [
  ['drafted', 'Drafted', 'border border-line-strong'],
  ['sent', 'Sent', 'bg-info'],
  ['replied', 'Replied', 'bg-ok'],
  ['meeting', 'Meeting', 'bg-fg'],
  ['offer', 'Offer', 'bg-ok'],
  ['closed', 'Closed', 'bg-dim'],
]
const FOLLOW_UP_DAYS = 5
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

export default function Pipeline({ profile, matches, outreach, update, openDraft }: { profile: Profile; matches: Match[]; outreach: Record<string, Outreach>; update: (id: string, o: Partial<Outreach>, label?: string) => void; openDraft: (id: string) => void }) {
  const [over, setOver] = useState<Stage | null>(null)
  const items = matches.filter((m) => outreach[m.founder.id])
  if (!items.length)
    return (
      <Empty title="Nothing to track yet">
        Draft a few emails from the{' '}
        <a href="#people" className="link text-fg">
          People page
        </a>{' '}
        first.
      </Empty>
    )

  const count = (s: Stage) => items.filter((m) => outreach[m.founder.id].stage === s).length
  const sent = items.filter((m) => outreach[m.founder.id].sentAt).length
  const replied = count('replied') + count('meeting') + count('offer')
  const move = (m: Match, stage: Stage) => {
    const o = outreach[m.founder.id]
    if (o.stage === stage) return
    const at = new Date().toISOString()
    update(m.founder.id, { stage, history: [...o.history, { stage, at }], scheduledAt: null, sentAt: stage === 'sent' && !o.sentAt ? at : o.sentAt }, stage === 'offer' && iitbRulesApply(profile) ? `${m.startup.name}: offer logged. Report it to the Placement Office within one working day.` : `${m.founder.name} moved to ${STAGES.find(([s]) => s === stage)![1]}`)
  }

  return (
    <div>
      <PageHead n="04" kicker="Track outreach" title="The pipeline">
        Drag a card to move it, or use its stage menu. Sent emails get a follow-up nudge after {FOLLOW_UP_DAYS} days.
      </PageHead>

      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
        {(
          [
            ['Sent', sent],
            ['Reply rate', sent ? `${Math.round((replied / sent) * 100)}%` : '—'],
            ['Meetings', count('meeting')],
            ['Follow-ups due', items.filter((m) => outreach[m.founder.id].stage === 'sent' && daysSince(outreach[m.founder.id].sentAt!) >= FOLLOW_UP_DAYS).length],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse py-4 sm:[&:not(:first-child)]:pl-5">
            <dt className="label mt-1">{k}</dt>
            <dd className="t-num text-3xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map(([stage, label, dot]) => (
          <section
            key={stage}
            aria-labelledby={`col-${stage}`}
            onDragOver={(e) => (e.preventDefault(), setOver(stage))}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              const m = items.find((x) => x.founder.id === e.dataTransfer.getData('text/plain'))
              if (m) move(m, stage)
            }}
            className={cx('min-h-40 rounded-lg border p-2 transition-colors duration-200', over === stage ? 'border-fg bg-surface' : 'border-line bg-raised/40')}
          >
            <h2 id={`col-${stage}`} className="flex items-center gap-2 px-1.5 py-1 text-sm font-medium">
              <span className={cx('size-2 rounded-full', dot)} />
              {label}
              <span className="t-num ml-auto text-xs font-normal text-dim">{count(stage)}</span>
            </h2>
            <ul className="mt-2 space-y-2">
              {items
                .filter((m) => outreach[m.founder.id].stage === stage)
                .map((m) => {
                  const o = outreach[m.founder.id]
                  const due = stage === 'sent' && o.sentAt && daysSince(o.sentAt) >= FOLLOW_UP_DAYS
                  return (
                    <li key={m.founder.id} className={cx('rounded-md border bg-surface p-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.05)]', due ? 'border-warn/60' : 'border-line')}>
                      {/* Drag from the header only: a draggable ancestor stops text selection in the notes field in Firefox. */}
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', m.founder.id)
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        title="Drag to another stage"
                        className="flex cursor-grab items-center gap-2 select-none active:cursor-grabbing"
                      >
                        <Avatar name={m.founder.name} size={24} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.founder.name}</p>
                          <p className="truncate text-xs text-mute">{m.startup.name}</p>
                        </div>
                      </div>
                      {stage === 'drafted' && o.scheduledAt && <p className="t-num mt-2 text-[11px] text-info">Scheduled {fmtSlot(o.scheduledAt)}</p>}
                      {o.sentAt && <p className="t-num mt-2 text-[11px] text-dim">Sent {daysSince(o.sentAt)}d ago</p>}
                      {due && <p className="mt-1 text-xs text-warn">Follow-up due</p>}
                      <textarea
                        value={o.note}
                        onChange={(e) => update(m.founder.id, { note: e.target.value })}
                        placeholder="Add a note…"
                        aria-label={`Notes on ${m.founder.name}`}
                        rows={1}
                        className="mt-2 w-full resize-none border-b border-transparent bg-transparent text-xs text-mute outline-none focus:border-fg"
                      />
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <label className="sr-only" htmlFor={`st-${m.founder.id}`}>
                          Stage
                        </label>
                        <select id={`st-${m.founder.id}`} value={stage} onChange={(e) => move(m, e.target.value as Stage)} className="h-7 rounded border border-line bg-bg px-1 text-xs">
                          {STAGES.map(([s, l]) => (
                            <option key={s} value={s}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {stage === 'drafted' && (
                          <button className="link text-mute" aria-label={`Open draft for ${m.founder.name}`} onClick={() => openDraft(m.founder.id)}>
                            Open
                          </button>
                        )}
                        {due && (
                          <button className="link text-warn" aria-label={`Draft a follow-up to ${m.founder.name}`} onClick={() => (update(m.founder.id, { ...followUp(profile, m), stage: 'drafted' }, 'Follow-up drafted'), openDraft(m.founder.id))}>
                            Follow up
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
            </ul>
            {!count(stage) && <p className="px-1.5 py-6 text-center text-xs text-dim">Drop a card here</p>}
          </section>
        ))}
      </div>
    </div>
  )
}
