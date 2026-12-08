import { useState } from 'react'
import { Button } from '../ui'
import { optOut, optOutReady } from '../lib/optout'

/** Public page linked from every email: one field, no login. */
export default function OptOut() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('busy')
    try {
      await optOut(email)
      setState('done')
    } catch {
      setState('error')
    }
  }

  return (
    <main id="main" className="mx-auto max-w-lg px-6 py-16 text-[15px] leading-relaxed">
      <p className="label">Way In, by golash</p>
      <h1 className="t-big mt-2">Stop emails from Way In users</h1>
      <p className="mt-4 text-mute">
        Way In helps students write short, personal emails to people at startups. Each email is sent by the student from their own account. If you would rather not get them, enter your address: no Way In user will be able to draft or send to it again.
      </p>
      <p className="mt-3 text-mute">
        We store only a one-way hash of the address (SHA-256), never the address itself. Way In does not keep a shared list of contact addresses: guessed addresses are built on each user’s own device. Questions or a deletion request: write to the contact on golash.in.
      </p>
      {state === 'done' ? (
        <p role="status" className="mt-8 rounded-md border border-line bg-surface p-4">
          Done. {email} is on the opt-out list.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-8 flex flex-wrap gap-2">
          <label htmlFor="optout-email" className="sr-only">
            Your email address
          </label>
          <input
            id="optout-email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-3"
          />
          <Button variant="primary" disabled={!optOutReady || state === 'busy'}>
            {state === 'busy' ? 'Saving…' : 'Opt out'}
          </Button>
        </form>
      )}
      {state === 'error' && (
        <p role="alert" className="mt-3 text-sm text-warn">
          That did not go through. Please try again in a minute.
        </p>
      )}
      {!optOutReady && <p className="mt-3 text-sm text-warn">The opt-out list is not connected on this deployment yet.</p>}
    </main>
  )
}
