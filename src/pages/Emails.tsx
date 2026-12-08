import { useState } from 'react'
import type { Ask, Match, Outreach, Profile } from '../types'
import { Button, Chip, EmailBadge, Empty, PageHead, cx } from '../ui'
import { compose, defaultAsk, gmailLink, mailtoLink } from '../lib/compose'
import { MODEL, hasWebGPU, polish } from '../lib/llm'
import { type Campaign, fmtSlot, nextSlots, toLocalInput } from '../lib/schedule'
import { IITB_POLICY_URL, iitbRulesApply, visitsIITB } from '../lib/rules'
import { OPT_OUT_URL } from '../lib/optout'

// Added to every email at send time, outside the editable draft, so neither edits nor the AI polish can drop it.
const FOOTER = `

--
If you'd rather not get emails like this: ${OPT_OUT_URL}`

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = Array.from({ length: 24 }, (_, h) => h)

// The brief forbids emailing real founders, so every send is re-addressed to the user.
// shortcut: hard-coded; a real launch would flip this per user after Gmail OAuth + a daily cap.
export const TEST_MODE = true

type Props = {
  profile: Profile
  setProfile: (p: Profile) => void
  matches: Match[]
  outreach: Record<string, Outreach>
  update: (id: string, o: Partial<Outreach>, label?: string) => void
  setOutreach: (f: (all: Record<string, Outreach>) => Record<string, Outreach>) => void
  remove: (id: string, name: string) => void
  notify: (msg: string, undo?: () => void) => void
  campaign: Campaign
  setCampaign: (c: Campaign) => void
  now: number
  optedOut: Set<string>
  selected: string | null
  setSelected: (id: string) => void
}

export default function Emails({ profile, setProfile, matches, outreach, update, setOutreach, remove, notify, campaign, setCampaign, now, optedOut, selected, setSelected }: Props) {
  const queue = matches.filter((m) => outreach[m.founder.id])
  const m = queue.find((x) => x.founder.id === selected) ?? queue[0]
  const [ai, setAi] = useState<{ busy: boolean; status: string; warn?: string }>({ busy: false, status: '' })

  if (!m)
    return (
      <Empty title="No drafts yet">
        Pick people on the{' '}
        <a href="#people" className="link text-fg">
          People page
        </a>{' '}
        and press “Draft the top 10”.
      </Empty>
    )
  const o = outreach[m.founder.id]
  const drafts = queue.filter((x) => outreach[x.founder.id].stage === 'drafted')
  const isScheduled = (x: Match) => outreach[x.founder.id].stage === 'drafted' && !!outreach[x.founder.id].scheduledAt
  const isDue = (x: Match) => !campaign.paused && isScheduled(x) && Date.parse(outreach[x.founder.id].scheduledAt!) <= now
  const unscheduled = drafts.filter((x) => !isScheduled(x))
  const scheduled = drafts.filter(isScheduled).sort((a, b) => outreach[a.founder.id].scheduledAt!.localeCompare(outreach[b.founder.id].scheduledAt!))
  const dueNow = scheduled.filter(isDue)
  const sentCount = queue.filter((x) => outreach[x.founder.id].sentAt).length
  const replied = queue.filter((x) => ['replied', 'meeting', 'offer'].includes(outreach[x.founder.id].stage)).length

  // IITB placement policy: nothing is sent or scheduled without the user confirming permission for that company.
  const rules = iitbRulesApply(profile)
  const blocked = (x: Match) => optedOut.has(x.founder.emailStatus?.address ?? '') || (rules && !outreach[x.founder.id].permission)

  // Give each listed draft the next free slot, in ranked order, as one undoable change.
  function slot(all: Match[], label: string) {
    const list = all.filter((x) => !blocked(x))
    if (!list.length) return notify('Confirm Placement Office permission for each company first (above the email).')
    const ids = new Set(list.map((x) => x.founder.id))
    const taken = scheduled.filter((x) => !ids.has(x.founder.id)).map((x) => outreach[x.founder.id].scheduledAt!)
    const times = nextSlots(campaign, taken, list.length, new Date(now))
    if (!times.length) return notify('No free slot: pick at least one day and an end hour after the start hour.')
    const before = outreach
    setOutreach((all) => {
      const next = { ...all }
      list.forEach((x, i) => {
        if (times[i]) next[x.founder.id] = { ...next[x.founder.id], scheduledAt: times[i].toISOString() }
      })
      return next
    })
    const waiting = all.length - list.length
    const msg = label.replace('{first}', fmtSlot(times[0].toISOString())).replace('{n}', `${list.length} email${list.length > 1 ? 's' : ''}`)
    notify(waiting ? `${msg}. ${waiting} still need Placement Office permission.` : msg, () => setOutreach(() => before))
  }
  function clearSchedule() {
    const before = outreach
    setOutreach((all) => Object.fromEntries(Object.entries(all).map(([id, x]) => [id, x.stage === 'drafted' ? { ...x, scheduledAt: null } : x])))
    notify('Schedule cleared', () => setOutreach(() => before))
  }
  function togglePause() {
    setCampaign({ ...campaign, paused: !campaign.paused })
    // Slots that passed while paused move to fresh slots, so resuming doesn't release a burst of sends.
    const missed = scheduled.filter((x) => Date.parse(outreach[x.founder.id].scheduledAt!) <= now)
    if (campaign.paused && missed.length) slot(missed, `Resumed. ${missed.length} missed slot${missed.length > 1 ? 's' : ''} moved; next at {first}`)
    else notify(campaign.paused ? 'Campaign resumed' : 'Campaign paused. Nothing comes due until you resume.')
  }
  const template = (ask: Ask = o.ask ?? defaultAsk(profile)) => compose(profile, m, { ask, job: o.job })
  const facts = template().facts
  const to = m.founder.emailStatus?.address ?? ''
  const sendTo = TEST_MODE ? profile.email : to
  const testDraft = { subject: `[TEST → ${to || 'no address'}] ${o.subject}`, body: o.body + FOOTER }

  async function runPolish() {
    setAi({ busy: true, status: 'Loading model…' })
    try {
      const { text, invented } = await polish(o.body, (status, p) => setAi({ busy: true, status: `${status.slice(0, 80)} ${Math.round(p * 100)}%` }))
      if (invented.length) setAi({ busy: false, status: '', warn: `Rewrite rejected: it added ${invented.slice(0, 4).join(', ')}, which are not in your facts. Your draft is unchanged.` })
      else {
        update(m.founder.id, { body: text }, 'Polished by the local model')
        setAi({ busy: false, status: 'Polished. No new facts added.' })
      }
    } catch (e) {
      setAi({ busy: false, status: '', warn: `Local model unavailable (${(e as Error).message.slice(0, 80)}). The template draft works without it.` })
    }
  }

  function send() {
    window.open(gmailLink(sendTo, testDraft), '_blank', 'noopener')
    const at = new Date().toISOString()
    update(m.founder.id, { stage: 'sent', sentAt: at, scheduledAt: null, history: [...o.history, { stage: 'sent', at }] }, `Test sent to you. ${m.founder.name} moved to Sent`)
  }
  const setC = (c: Partial<Campaign>) => setCampaign({ ...campaign, ...c })
  const sel = 't-num h-7 rounded border border-line bg-bg px-1 text-xs text-fg'

  return (
    <div>
      <PageHead n="04" kicker="Review and send" title="Short, true, personal.">
        Each email is built only from facts on record. Edit freely; the panel on the right shows where every claim comes from.
      </PageHead>

      <section aria-labelledby="campaign-h" className="mb-8 rounded-lg border border-line bg-raised/40 p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <h2 id="campaign-h" className="flex items-center gap-2 text-sm font-medium">
            <span className={cx('size-2 rounded-full', campaign.paused ? 'bg-warn' : 'bg-ok')} />
            Campaign {campaign.paused ? 'paused' : 'running'}
          </h2>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute">
            {(
              [
                ['Unscheduled', unscheduled.length],
                ['Scheduled', scheduled.length - dueNow.length],
                ['Due now', dueNow.length],
                ['Sent', sentCount],
                ['Replied', `${replied}${sentCount ? ` (${Math.round((replied / sentCount) * 100)}%)` : ''}`],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex gap-1.5">
                <dt>{k}</dt>
                <dd className={cx('t-num font-medium', k === 'Due now' && dueNow.length ? 'text-warn' : 'text-fg')}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="quiet" className="!px-2" onClick={clearSchedule} disabled={!scheduled.length}>
              Clear schedule
            </Button>
            <Button variant="ghost" onClick={togglePause}>
              {campaign.paused ? 'Resume' : 'Pause'}
            </Button>
            <Button variant="primary" onClick={() => slot(unscheduled, 'Scheduled {n}; first at {first}')} disabled={!unscheduled.length}>
              {unscheduled.length ? `Schedule ${unscheduled.length} draft${unscheduled.length > 1 ? 's' : ''}` : 'All drafts scheduled'}
            </Button>
          </div>
        </div>

        <fieldset className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-mute">
          <legend className="sr-only">Send window</legend>
          <span>Send on</span>
          <span className="flex gap-1">
            {DAYS.map((d, i) => (
              <button
                key={d}
                aria-pressed={campaign.days.includes(i)}
                onClick={() => setC({ days: campaign.days.includes(i) ? campaign.days.filter((x) => x !== i) : [...campaign.days, i] })}
                className={cx('h-7 rounded border px-1.5 transition-colors', campaign.days.includes(i) ? 'border-fg bg-fg text-bg' : 'border-line-strong hover:border-fg')}
              >
                {d}
              </button>
            ))}
          </span>
          <label className="flex items-center gap-1.5">
            from
            <select className={sel} value={campaign.start} onChange={(e) => setC({ start: +e.target.value })}>
              {HOURS.map((h) => (
                <option key={h} value={h}>{`${h}:00`}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            to
            <select className={sel} value={campaign.end} onChange={(e) => setC({ end: +e.target.value })}>
              {HOURS.map((h) => h + 1).map((h) => (
                <option key={h} value={h}>{`${h}:00`}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            at most
            <input type="number" min={1} max={50} value={campaign.perDay} onChange={(e) => setC({ perDay: Math.max(1, +e.target.value || 1) })} className={cx(sel, 'w-12')} />
            a day,
          </label>
          <label className="flex items-center gap-1.5">
            <input type="number" min={1} max={240} value={campaign.gapMin} onChange={(e) => setC({ gapMin: Math.max(1, +e.target.value || 1) })} className={cx(sel, 'w-12')} />
            min apart
          </label>
          {campaign.start >= campaign.end && <span className="text-warn">The window closes before it opens.</span>}
        </fieldset>

        {dueNow.length > 0 && (
          <div className="mt-3 border-t border-line pt-3 text-xs">
            <p className="text-warn">Due now. Open each one and press Send.</p>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {dueNow.map((x) => (
                <li key={x.founder.id}>
                  <button onClick={() => setSelected(x.founder.id)} className="rounded border border-warn/50 bg-warn-tint/60 px-2 py-1 text-warn hover:border-warn">
                    {x.founder.name} · {fmtSlot(outreach[x.founder.id].scheduledAt!)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-dim">
          Times are your local time. Scheduling runs in this tab, with no server and no API key: when a slot arrives, the email moves to Due now and you send it with one click. A live version would hand the same queue to a server worker that sends through the Gmail API.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <ol aria-label="Drafts" className="scroll-thin max-h-48 overflow-y-auto border-t border-fg lg:max-h-[72vh]">
          {queue.map((x, i) => {
            const st = outreach[x.founder.id].stage
            const label = st !== 'drafted' ? st : isDue(x) ? 'due' : isScheduled(x) ? fmtSlot(outreach[x.founder.id].scheduledAt!).split(', ').pop() : st
            return (
              <li key={x.founder.id} className="border-b border-line">
                <button
                  onClick={() => setSelected(x.founder.id)}
                  aria-current={x === m}
                  className={cx('flex w-full items-center gap-3 px-2 py-3 text-left transition-colors duration-150', x === m ? 'bg-surface shadow-[inset_2px_0_0_var(--color-fg)]' : 'hover:bg-surface/60')}
                >
                  <span className="t-num w-5 text-[11px] text-dim">{String(i + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{x.founder.name}</span>
                    <span className="block truncate text-xs text-mute">{x.startup.name}</span>
                  </span>
                  <span title={isScheduled(x) ? `Scheduled ${fmtSlot(outreach[x.founder.id].scheduledAt!)}` : undefined} className={cx('flex shrink-0 items-center gap-1.5 text-[11px]', st !== 'drafted' ? 'text-ok capitalize' : isDue(x) ? 'text-warn' : isScheduled(x) ? 't-num text-info' : 'text-dim capitalize')}>
                    <span className={cx('size-1.5 rounded-full', st !== 'drafted' ? 'bg-ok' : isDue(x) ? 'bg-warn' : isScheduled(x) ? 'bg-info' : 'border border-line-strong')} />
                    {label}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="grid gap-6 xl:grid-cols-[1fr_270px]">
          <div className="self-start rounded-lg border border-line bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-18px_rgb(0_0_0/0.18)]">
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 text-sm">
              <span className="w-14 text-mute">To</span>
              <span className="font-mono text-[13px]">{to || '—'}</span>
              <EmailBadge status={m.founder.emailStatus} />
            </div>
            {TEST_MODE && (
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-warn-tint/60 px-5 py-2 text-xs text-warn">
                <span className="live-dot" />
                Test mode: this send goes to <b className="font-medium">you</b>, not the founder.
                {!profile.email && (
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    spellCheck={false}
                    placeholder="you@example.com…"
                    aria-label="Your email for test sends"
                    onBlur={(e) => setProfile({ ...profile, email: e.target.value.trim() })}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    className="ml-1 h-6 rounded border border-line-strong bg-surface px-2 text-fg"
                  />
                )}
                {profile.email && <span className="font-mono text-fg">{profile.email}</span>}
              </div>
            )}
            {optedOut.has(to) && (
              <p role="alert" className="border-b border-line bg-warn-tint/60 px-5 py-2.5 text-xs text-warn">
                {m.founder.name} asked not to be contacted through Way In. This email can’t be sent.
              </p>
            )}
            {rules && (
              <div className="border-b border-line px-5 py-2.5 text-xs">
                {visitsIITB(m.startup.name) && (
                  <p className="mb-1.5 text-warn">
                    {m.startup.name} recruits at IIT Bombay. The{' '}
                    <a href={IITB_POLICY_URL} target="_blank" rel="noreferrer" className="link">
                      placement policy
                    </a>{' '}
                    bans contacting it directly.
                  </p>
                )}
                <label className="flex items-center gap-2 text-mute">
                  <input type="checkbox" checked={!!o.permission} onChange={(e) => update(m.founder.id, { permission: e.target.checked })} />
                  I have the Placement Office’s permission to contact {m.startup.name}
                </label>
              </div>
            )}
            {o.stage === 'drafted' && !o.subject.startsWith('Re: ') && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-5 py-2.5">
                <span className="w-14 text-sm text-mute">Ask for</span>
                {(
                  [
                    ['job', o.job ? 'This job' : 'A role'],
                    ['referral', 'A referral'],
                    ['chat', 'A 15-min chat'],
                  ] as const
                ).map(([k, l]) => (
                  <Chip key={k} on={(o.ask ?? defaultAsk(profile)) === k} onClick={() => update(m.founder.id, { ...template(k), ask: k }, 'Draft rewritten for the new ask')}>
                    {l}
                  </Chip>
                ))}
              </div>
            )}
            <label className="flex items-center gap-3 border-b border-line px-5 py-3">
              <span className="w-14 text-sm text-mute">Subject</span>
              <input value={o.subject} onChange={(e) => update(m.founder.id, { subject: e.target.value })} className="flex-1 rounded-sm bg-transparent text-[15px] font-medium tracking-[-0.01em] focus-visible:outline-offset-4" />
            </label>
            <textarea
              aria-label="Email body"
              value={o.body}
              onChange={(e) => update(m.founder.id, { body: e.target.value })}
              rows={15}
              className="block w-full resize-y bg-transparent px-5 py-4 text-[15px] leading-relaxed focus-visible:outline-offset-[-6px]"
            />
            <p className="px-5 pb-3 text-xs text-dim">Added below your signature: “If you’d rather not get emails like this: {OPT_OUT_URL.replace('https://', '')}”</p>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
              <div className="flex flex-wrap items-center gap-1">
                <Button variant="quiet" className="!px-2" onClick={() => update(m.founder.id, template(), 'Draft reset to the template')}>
                  Reset
                </Button>
                <Button variant="quiet" className="!px-2" onClick={runPolish} disabled={ai.busy || !hasWebGPU()} title={hasWebGPU() ? `Runs ${MODEL} in your browser` : 'Needs a browser with WebGPU (Chrome/Edge)'}>
                  Polish with local AI
                </Button>
                <Button variant="quiet" className="!px-2" onClick={() => remove(m.founder.id, m.founder.name)}>
                  Remove
                </Button>
                <span className="t-num ml-2 text-xs text-dim">{o.body.trim().split(/\s+/).filter(Boolean).length} words</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {o.stage === 'drafted' &&
                  (o.scheduledAt ? (
                    <span className="flex items-center gap-2 text-xs text-mute">
                      <label htmlFor="sched-at">Send at</label>
                      <input
                        id="sched-at"
                        type="datetime-local"
                        value={toLocalInput(o.scheduledAt)}
                        onChange={(e) => e.target.value && update(m.founder.id, { scheduledAt: new Date(e.target.value).toISOString() })}
                        className="t-num h-7 rounded border border-line bg-bg px-1 text-xs text-fg"
                      />
                      <button className="link" onClick={() => update(m.founder.id, { scheduledAt: null }, 'Unscheduled')}>
                        Unschedule
                      </button>
                    </span>
                  ) : (
                    <button className="link text-xs text-mute disabled:opacity-40" disabled={blocked(m)} onClick={() => slot([m], `${m.founder.name} scheduled for {first}`)}>
                      Schedule
                    </button>
                  ))}
                {!blocked(m) && (
                  <a href={mailtoLink(sendTo, testDraft)} className="link text-xs text-mute">
                    Mail app
                  </a>
                )}
                <Button variant="primary" onClick={send} disabled={!sendTo || blocked(m)} title={blocked(m) ? 'Confirm Placement Office permission first' : undefined}>
                  {o.stage === 'drafted' ? 'Send test via Gmail' : 'Send again'}
                </Button>
              </div>
            </div>
            <p aria-live="polite" className={cx('px-5 text-xs empty:hidden', (ai.status || ai.warn || !hasWebGPU()) && 'border-t border-line py-2.5', ai.warn ? 'text-warn' : 'text-mute')}>
              {ai.warn ?? (ai.status || (!hasWebGPU() ? 'Local AI polish needs a browser with WebGPU (recent Chrome or Edge). The draft works without it.' : ''))}
            </p>
          </div>

          <aside className="text-sm">
            <p className="border-b border-fg pb-2.5 text-xs text-mute">Facts used</p>
            <ul>
              {facts.map((x) => (
                <li key={x.fact} className="border-b border-line py-3">
                  <p>{x.fact}</p>
                  <p className="mt-0.5 text-xs text-dim">
                    {x.source ? (
                      <a href={x.source} target="_blank" rel="noreferrer" className="link text-mute">
                        Source ↗
                      </a>
                    ) : (
                      'From your background'
                    )}
                  </p>
                </li>
              ))}
              {profile.proudestBuild && (
                <li className="border-b border-line py-3">
                  <p>You built {profile.proudestBuild}</p>
                  <p className="mt-0.5 text-xs text-dim">From your background</p>
                </li>
              )}
            </ul>
            <p className="mt-5 text-xs leading-relaxed text-dim">The AI polish runs {MODEL} on your device through WebGPU. If it adds a name, number or claim that is not in the draft, the rewrite is thrown away.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}
