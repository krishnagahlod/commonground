import { useState } from 'react'
import type { Match, Outreach, Profile } from '../types'
import { Button, EmailBadge, Empty, PageHead, cx } from '../ui'
import { compose, gmailLink, mailtoLink } from '../lib/compose'
import { MODEL, hasWebGPU, polish } from '../lib/llm'

// The brief forbids emailing real founders, so every send is re-addressed to the user.
// shortcut: hard-coded; a real launch would flip this per user after Gmail OAuth + a daily cap.
export const TEST_MODE = true

export default function Emails({ profile, setProfile, matches, outreach, update, selected, setSelected }: { profile: Profile; setProfile: (p: Profile) => void; matches: Match[]; outreach: Record<string, Outreach>; update: (id: string, o: Partial<Outreach>, label?: string) => void; selected: string | null; setSelected: (id: string) => void }) {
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
    update(m.founder.id, { stage: 'sent', sentAt: at, history: [...o.history, { stage: 'sent', at }] }, `Test sent to you. ${m.founder.name} moved to Sent`)
  }

  return (
    <div>
      <PageHead n="03" kicker="Review and send" title="Short, true, personal.">
        Each email is built only from facts on record. Edit freely; the panel on the right shows where every claim comes from.
      </PageHead>

      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <ol aria-label="Drafts" className="scroll-thin max-h-48 overflow-y-auto border-t border-fg lg:max-h-[72vh]">
          {queue.map((x, i) => {
            const st = outreach[x.founder.id].stage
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
                  <span className={cx('flex items-center gap-1.5 text-[11px] capitalize', st === 'drafted' ? 'text-dim' : 'text-ok')}>
                    <span className={cx('size-1.5 rounded-full', st === 'drafted' ? 'border border-line-strong' : 'bg-ok')} />
                    {st}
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
              <div className="flex flex-wrap items-center gap-1">
                <Button variant="quiet" className="!px-2" onClick={() => update(m.founder.id, compose(profile, m), 'Draft reset to the template')}>
                  Reset
                </Button>
                <Button variant="quiet" className="!px-2" onClick={runPolish} disabled={ai.busy || !hasWebGPU()} title={hasWebGPU() ? `Runs ${MODEL} in your browser` : 'Needs a browser with WebGPU (Chrome/Edge)'}>
                  Polish with local AI
                </Button>
                <span className="t-num ml-2 text-xs text-dim">{o.body.trim().split(/\s+/).filter(Boolean).length} words</span>
              </div>
              <div className="flex items-center gap-4">
                <a href={mailtoLink(sendTo, testDraft)} className="link text-xs text-mute">
                  Mail app
                </a>
                <Button variant="primary" onClick={send} disabled={!sendTo}>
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
