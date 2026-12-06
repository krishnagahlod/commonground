import { useState } from 'react'
import type { Match, Outreach, Profile } from '../types'
import { Avatar, Button, EmailBadge, Empty, cx } from '../ui'
import { compose, gmailLink, mailtoLink } from '../lib/compose'
import { MODEL, hasWebGPU, polish } from '../lib/llm'

// The brief forbids emailing real founders, so every send is re-addressed to the user.
// shortcut: hard-coded; a real launch would flip this per user after Gmail OAuth + a daily cap.
export const TEST_MODE = true

export default function Emails({ profile, setProfile, matches, outreach, update, selected, setSelected }: { profile: Profile; setProfile: (p: Profile) => void; matches: Match[]; outreach: Record<string, Outreach>; update: (id: string, o: Partial<Outreach>) => void; selected: string | null; setSelected: (id: string) => void }) {
  const queue = matches.filter((m) => outreach[m.founder.id])
  const m = queue.find((x) => x.founder.id === selected) ?? queue[0]
  const [ai, setAi] = useState<{ busy: boolean; status: string; warn?: string }>({ busy: false, status: '' })

  if (!m) return <Empty title="No drafts yet">Pick people on your map and press “Draft emails”.</Empty>
  const o = outreach[m.founder.id]
  const facts = compose(profile, m).facts
  const to = m.founder.emailStatus?.address ?? ''
  const sendTo = TEST_MODE ? profile.email : to
  const testDraft = { subject: `[TEST → ${to || 'no address'}] ${o.subject}`, body: o.body }

  async function runPolish() {
    setAi({ busy: true, status: 'Loading model…' })
    try {
      const { text, invented } = await polish(o.body, (status, p) => setAi({ busy: true, status: `${status.slice(0, 80)} ${Math.round(p * 100)}%` }))
      if (invented.length) setAi({ busy: false, status: '', warn: `Rewrite rejected: it added ${invented.slice(0, 4).join(', ')}, which are not in your facts. Your draft is unchanged.` })
      else {
        update(m.founder.id, { body: text })
        setAi({ busy: false, status: 'Polished. No new facts added.' })
      }
    } catch (e) {
      setAi({ busy: false, status: '', warn: `Local model unavailable (${(e as Error).message.slice(0, 80)}). The template draft works without it.` })
    }
  }

  function send() {
    window.open(gmailLink(sendTo, testDraft), '_blank', 'noopener')
    const at = new Date().toISOString()
    update(m.founder.id, { stage: 'sent', sentAt: at, history: [...o.history, { stage: 'sent', at }] })
  }

  return (
    <div className="rise">
      <p className="label">Step 03 · Review and send</p>
      <h1 className="mt-3 font-serif text-5xl">
        Short, <em className="text-ember-soft">true</em>, personal.
      </h1>
      <p className="mt-2 max-w-2xl text-mute">Each email is built only from facts you both have on record. Edit freely; the facts panel shows where every claim comes from.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        <ol className="scroll-thin max-h-[70vh] space-y-1 overflow-y-auto rounded-2xl border border-line bg-panel p-2">
          {queue.map((x) => {
            const st = outreach[x.founder.id].stage
            return (
              <li key={x.founder.id}>
                <button onClick={() => setSelected(x.founder.id)} className={cx('flex w-full items-center gap-3 rounded-xl p-2 text-left transition', x === m ? 'bg-raised' : 'hover:bg-raised/60')}>
                  <Avatar name={x.founder.name} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{x.founder.name}</span>
                    <span className="block truncate text-xs text-mute">{x.startup.name}</span>
                  </span>
                  <span className={cx('font-mono text-[10px] uppercase', st === 'drafted' ? 'text-dim' : 'text-leaf')}>{st}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
          <div className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="label w-14">To</span>
              <span className="font-mono">{to || '—'}</span>
              <EmailBadge status={m.founder.emailStatus} />
            </div>
            {TEST_MODE && (
              <div className="mt-3 rounded-lg border border-ember/30 bg-ember/5 px-3 py-2 text-xs text-ember-soft">
                Test mode · sends go to <b>you</b>, not the founder.{' '}
                {!profile.email && (
                  <input
                    type="email"
                    placeholder="your@email.com"
                    aria-label="Your email for test sends"
                    onBlur={(e) => setProfile({ ...profile, email: e.target.value.trim() })}
                    className="ml-1 rounded border border-line bg-ink px-2 py-0.5 text-paper"
                  />
                )}
                {profile.email && <span className="font-mono text-paper">{profile.email}</span>}
              </div>
            )}
            <label className="mt-4 flex items-center gap-2 border-b border-line pb-3">
              <span className="label w-14">Subject</span>
              <input value={o.subject} onChange={(e) => update(m.founder.id, { subject: e.target.value })} className="flex-1 bg-transparent text-sm font-semibold outline-none" />
            </label>
            <textarea
              aria-label="Email body"
              value={o.body}
              onChange={(e) => update(m.founder.id, { body: e.target.value })}
              rows={14}
              className="mt-3 w-full resize-y bg-transparent text-[15px] leading-relaxed outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="quiet" onClick={() => update(m.founder.id, compose(profile, m))}>
                  ↺ Reset
                </Button>
                <Button variant="ghost" onClick={runPolish} disabled={ai.busy || !hasWebGPU()} title={hasWebGPU() ? `Runs ${MODEL} in your browser` : 'Needs a browser with WebGPU (Chrome/Edge)'}>
                  ✦ Polish with local AI
                </Button>
                <span className="self-center font-mono text-xs text-dim">{o.body.split(/\s+/).length} words</span>
              </div>
              <div className="flex gap-2">
                <a href={mailtoLink(sendTo, testDraft)} className="self-center text-xs text-mute underline-offset-4 hover:underline">
                  mail app
                </a>
                <Button variant="primary" onClick={send} disabled={!sendTo}>
                  {o.stage === 'drafted' ? 'Send test via Gmail →' : 'Send again'}
                </Button>
              </div>
            </div>
            {(ai.status || ai.warn) && <p className={cx('mt-3 text-xs', ai.warn ? 'text-ember-soft' : 'text-mute')}>{ai.warn ?? ai.status}</p>}
          </div>

          <aside className="rounded-2xl border border-line p-5 text-sm">
            <p className="label">Facts used</p>
            <ul className="mt-3 space-y-3">
              {facts.map((x) => (
                <li key={x.fact}>
                  <p>{x.fact}</p>
                  <p className="text-xs text-dim">
                    {x.source ? (
                      <a href={x.source} target="_blank" rel="noreferrer" className="hover:text-paper">
                        source ↗
                      </a>
                    ) : (
                      'from your background'
                    )}
                  </p>
                </li>
              ))}
              {profile.proudestBuild && (
                <li>
                  <p>You built {profile.proudestBuild}</p>
                  <p className="text-xs text-dim">from your background</p>
                </li>
              )}
            </ul>
            <p className="mt-6 text-xs leading-relaxed text-dim">The AI polish runs {MODEL} on your device through WebGPU. If it adds a name, number or claim that is not in the draft, the rewrite is thrown away.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}
