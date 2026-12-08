import { useState } from 'react'
import type { Match, Outreach, Profile, Stage } from '../types'
import { Avatar, Empty, PageHead, cx } from '../ui'
import { followUp } from '../lib/compose'
import { FOLLOW_UPS, fmtSlot, followUpDue, sends } from '../lib/schedule'
import { iitbRulesApply } from '../lib/rules'

const STAGES: [Stage, string, string][] = [
  ['drafted', 'Drafted', 'border border-line-strong'],
  ['applied', 'Applied', 'border border-info'],
  ['sent', 'Sent', 'bg-info'],
  ['replied', 'Replied', 'bg-ok'],
  ['meeting', 'Meeting', 'bg-fg'],
  ['offer', 'Offer', 'bg-ok'],
  ['closed', 'Closed', 'bg-dim'],
]
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

/** A pipeline card: an email to a founder, or a job applied to (key "job:<id>"). */
type Card = { id: string; o: Outreach; m?: Match; name: string; sub: string }

export default function Pipeline({ profile, matches, outreach, update, openDraft }: { profile: Profile; matches: Match[]; outreach: Record<string, Outreach>; update: (id: string, o: Partial<Outreach>, label?: string) => void; openDraft: (id: string) => void }) {
  const [over, setOver] = useState<Stage | null>(null)
  const byId = new Map(matches.map((m) => [m.founder.id, m]))
  const items: Card[] = Object.entries(outreach).flatMap(([id, o]) => {
    const m = byId.get(id)
    if (m) return [{ id, o, m, name: m.founder.name, sub: o.job ? `${m.startup.name} · ${o.job.title}` : m.startup.name }]
    return o.job ? [{ id, o, name: o.job.title, sub: o.job.org }] : []
  })
  if (!items.length)
    return (
      <Empty title="Nothing to track yet">
        Apply to a role on the{' '}
        <a href="#jobs" className="link text-fg">
          Jobs page
        </a>{' '}
        or draft emails from the{' '}
        <a href="#people" className="link text-fg">
          People page
        </a>
        .
      </Empty>
    )

  const count = (s: Stage) => items.filter((c) => c.o.stage === s).length
  const sent = items.filter((c) => c.o.sentAt).length
  const replied = items.filter((c) => c.o.sentAt && ['replied', 'meeting', 'offer'].includes(c.o.stage)).length
  const move = (c: Card, stage: Stage) => {
    const { o } = c
    if (o.stage === stage) return
    const at = new Date().toISOString()
    const org = c.m?.startup.name ?? c.o.job!.org
    update(c.id, { stage, history: [...o.history, { stage, at }], scheduledAt: null, sentAt: stage === 'sent' && !o.sentAt ? at : o.sentAt }, stage === 'offer' && iitbRulesApply(profile) ? `${org}: offer logged. Report it to the Placement Office within one working day.` : `${c.name} moved to ${STAGES.find(([s]) => s === stage)![1]}`)
  }

  return (
    <div>
      <PageHead n="05" kicker="Track outreach" title="The pipeline">
        Drag a card to move it, or use its stage menu. Sent emails get a follow-up nudge after {FOLLOW_UPS[0]} days, and a last one at {FOLLOW_UPS[1]}.
      </PageHead>

      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-5 sm:divide-x sm:divide-line">
        {(
          [
            ['Sent', sent],
            ['Applied', count('applied')],
            ['Reply rate', sent ? `${Math.round((replied / sent) * 100)}%` : '—'],
            ['Meetings', count('meeting')],
            ['Follow-ups due', items.filter((c) => followUpDue(c.o)).length],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse py-4 sm:[&:not(:first-child)]:pl-5">
            <dt className="label mt-1">{k}</dt>
            <dd className="t-num text-3xl font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-3 md:grid-cols-4 xl:grid-cols-7">
        {STAGES.map(([stage, label, dot]) => (
          <section
            key={stage}
            aria-labelledby={`col-${stage}`}
            onDragOver={(e) => (e.preventDefault(), setOver(stage))}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              const c = items.find((x) => x.id === e.dataTransfer.getData('text/plain'))
              if (c) move(c, stage)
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
                .filter((c) => c.o.stage === stage)
                .map((c) => {
                  const { o, m } = c
                  const due = followUpDue(o)
                  return (
                    <li key={c.id} className={cx('rounded-md border bg-surface p-2.5 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.05)]', due ? 'border-warn/60' : 'border-line')}>
                      {/* Drag from the header only: a draggable ancestor stops text selection in the notes field in Firefox. */}
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', c.id)
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        title="Drag to another stage"
                        className="flex cursor-grab items-center gap-2 select-none active:cursor-grabbing"
                      >
                        <Avatar name={m ? c.name : c.sub} size={24} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="truncate text-xs text-mute">{c.sub}</p>
                        </div>
                      </div>
                      {o.job && (
                        <a href={o.job.url} target="_blank" rel="noreferrer" className="link mt-2 block truncate text-[11px] text-mute">
                          Job post ↗
                        </a>
                      )}
                      {stage === 'applied' && <p className="t-num mt-2 text-[11px] text-dim">Applied {daysSince(o.history[0].at)}d ago</p>}
                      {stage === 'drafted' && o.scheduledAt && <p className="t-num mt-2 text-[11px] text-info">Scheduled {fmtSlot(o.scheduledAt)}</p>}
                      {o.sentAt && <p className="t-num mt-2 text-[11px] text-dim">Sent {daysSince(o.sentAt)}d ago</p>}
                      {due && <p className="mt-1 text-xs text-warn">{sends(o) > 1 ? 'Last follow-up due' : 'Follow-up due'}</p>}
                      <textarea
                        value={o.note}
                        onChange={(e) => update(c.id, { note: e.target.value })}
                        placeholder="Add a note…"
                        aria-label={`Notes on ${c.name}`}
                        rows={1}
                        className="mt-2 w-full resize-none border-b border-transparent bg-transparent text-xs text-mute outline-none focus:border-fg"
                      />
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <label className="sr-only" htmlFor={`st-${c.id}`}>
                          Stage
                        </label>
                        <select id={`st-${c.id}`} value={stage} onChange={(e) => move(c, e.target.value as Stage)} className="h-7 rounded border border-line bg-bg px-1 text-xs">
                          {/* An application has no email to draft or send. */}
                          {STAGES.filter(([s]) => (m ? s !== 'applied' : s !== 'drafted' && s !== 'sent')).map(([s, l]) => (
                            <option key={s} value={s}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {stage === 'drafted' && (
                          <button className="link text-mute" aria-label={`Open draft for ${c.name}`} onClick={() => openDraft(c.id)}>
                            Open
                          </button>
                        )}
                        {due && m && (
                          <button className="link text-warn" aria-label={`Draft a follow-up to ${c.name}`} onClick={() => (update(c.id, { ...followUp(profile, m, o.subject), stage: 'drafted' }, 'Follow-up drafted'), openDraft(c.id))}>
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
