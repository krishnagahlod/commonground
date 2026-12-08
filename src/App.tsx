import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import rawDb from './data/db.json'
import type { DB, JobRef, Match, Outreach, Profile, Round } from './types'
import { rankAll } from './lib/rank'
import { compose, defaultAsk } from './lib/compose'
import { localAddress } from './lib/email'
import { suppressed } from './lib/optout'
import { iitbRulesApply } from './lib/rules'
import type { Job } from './lib/jobs'
import { fetchFunding } from './lib/funding'
import { DEMO_PROFILE, EMPTY_PROFILE, blankOutreach, useStored } from './lib/store'
import { DEFAULT_CAMPAIGN, type Campaign } from './lib/schedule'
import { Avatar, cx } from './ui'
import Background from './pages/Background'
import People from './pages/People'
import Jobs from './pages/Jobs'
import ProfileDrawer from './pages/ProfileDrawer'
import Emails, { TEST_MODE } from './pages/Emails'
import Pipeline from './pages/Pipeline'
import DataPage from './pages/DataPage'

const shipped = rawDb as unknown as DB
const startupById = new Map(shipped.startups.map((s) => [s.id, s]))
const db: DB = { ...shipped, founders: shipped.founders.map((f) => localAddress(f, startupById.get(f.startupId))) }
const TABS = [
  ['background', '01', 'Background'],
  ['jobs', '02', 'Jobs'],
  ['people', '03', 'People'],
  ['emails', '04', 'Emails'],
  ['pipeline', '05', 'Pipeline'],
  ['data', '06', 'Data'],
] as const
type Tab = (typeof TABS)[number][0]

const parseTab = (h: string): Tab | null => TABS.find(([id]) => id === h)?.[0] ?? null

const knownCompanies = [...new Set([...db.founders.flatMap((f) => f.pastCompanies.map((c) => c.company)), ...db.startups.map((s) => s.name)])]

export default function App() {
  // ?demo opens the app with the demo profile, so a reviewer lands on a populated map.
  const [profile, setProfile] = useStored<Profile>('cg.profile', new URLSearchParams(location.search).has('demo') ? DEMO_PROFILE : EMPTY_PROFILE)
  const [outreach, setOutreach] = useStored<Record<string, Outreach>>('cg.outreach', {})
  const [campaign, setCampaign] = useStored<Campaign>('cg.campaign', DEFAULT_CAMPAIGN)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(i)
  }, [])
  const [tab, setTabState] = useState<Tab>(() => parseTab(location.hash.slice(1)) ?? (profile.name ? 'people' : 'background'))
  const [open, setOpen] = useState<Match | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  // Navigation goes through the hash, so Back/Forward work; the hashchange listener below updates the view.
  const setTab = (t: Tab) => {
    location.hash = t
  }
  useEffect(() => {
    const on = () => {
      setTabState(parseTab(location.hash.slice(1)) ?? 'background')
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  // Funding rounds from the news (Opportunity OS, migration 0030); empty until that table exists.
  const [funding, setFunding] = useState<Map<string, Round>>(() => new Map())
  useEffect(() => {
    fetchFunding().then(setFunding)
  }, [])
  const matches = useMemo(() => rankAll(profile, db.founders, db.startups, funding), [profile, funding])
  const iitb = iitbRulesApply(profile)
  // People who used the public opt-out page: hidden from People, and Emails refuses to send to them.
  const [optedOut, setOptedOut] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    suppressed([...new Set(db.founders.map((f) => f.emailStatus?.address).filter((a): a is string => !!a))]).then(setOptedOut)
  }, [])
  const reachable = useMemo(() => matches.filter((m) => !optedOut.has(m.founder.emailStatus?.address ?? '')), [matches, optedOut])
  const [toast, setToast] = useState<{ id: number; msg: string; undo?: () => void } | null>(null)
  const notify = useCallback((msg: string, undo?: () => void) => setToast({ id: Date.now(), msg, undo }), [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(t)
  }, [toast])

  // A `label` marks a change worth announcing; it gets a toast whose Undo restores the record as it was.
  const update = useCallback(
    (id: string, o: Partial<Outreach>, label?: string) => {
      const before = outreach[id]
      setOutreach((all) => ({ ...all, [id]: { ...all[id], ...o } }))
      if (label) notify(label, () => setOutreach((all) => ({ ...all, [id]: before })))
    },
    [outreach, setOutreach, notify],
  )

  const remove = (id: string, name: string) => {
    const before = outreach
    setOutreach((all) => {
      const { [id]: _, ...rest } = all
      return rest
    })
    notify(`${name} removed from the campaign`, () => setOutreach(before))
  }

  // Scheduling runs in the tab: when a slot passes, the email moves to "Due now" for a one-click send.
  const due = campaign.paused ? 0 : Object.values(outreach).filter((o) => o.stage === 'drafted' && o.scheduledAt && Date.parse(o.scheduledAt) <= now).length
  const lastDue = useRef(due)
  useEffect(() => {
    if (due > lastDue.current) notify(`${due} scheduled email${due > 1 ? 's are' : ' is'} due. Send from the Emails page.`)
    lastDue.current = due
  }, [due, notify])

  function draft(ms: Match[], job?: JobRef) {
    const before = outreach
    const added = ms.filter((m) => !outreach[m.founder.id]).length
    if (added) notify(`Drafted ${added} email${added > 1 ? 's' : ''}`, () => setOutreach(before))
    setOutreach((all) => {
      const next = { ...all }
      for (const m of ms) if (!next[m.founder.id]) {
        const ask = job ? 'job' : defaultAsk(profile)
        const d = compose(profile, m, { ask, job })
        next[m.founder.id] = { ...blankOutreach(m.founder.id, d.subject, d.body), ask, job }
      }
      return next
    })
    if (ms[0]) setSelected(ms[0].founder.id)
    setOpen(null)
    setTab('emails')
  }

  // Applying logs the job to the pipeline under "job:<id>"; it has no email, so Emails ignores it.
  function apply(j: Job) {
    if (iitb && !confirm(`Until 31 March 2027, IIT Bombay needs the Placement Office's permission before you apply off-campus. Do you have it for ${j.org}?`)) return
    window.open(j.url, '_blank', 'noopener')
    const id = `job:${j.id}`
    if (outreach[id]) return
    const at = new Date().toISOString()
    update(id, { founderId: id, subject: '', body: '', stage: 'applied', sentAt: null, history: [{ stage: 'applied', at }], note: '', job: { id: j.id, title: j.title, org: j.org, url: j.url } }, `${j.title} at ${j.org} logged as Applied`)
  }
  function emailAbout(j: Job, m: Match) {
    if (!outreach[m.founder.id]) return draft([m], { id: j.id, title: j.title, org: j.org, url: j.url })
    setSelected(m.founder.id)
    setTab('emails')
  }

  const drafted = Object.keys(outreach).filter((id) => !id.startsWith('job:')).length
  const sent = Object.values(outreach).filter((o) => o.sentAt || o.stage === 'applied').length
  const counts: Partial<Record<Tab, number>> = { people: profile.name ? matches.length : undefined, emails: drafted || undefined, pipeline: sent || undefined }
  // Pages that need a profile first; a deep link to one of them shows Background instead of an empty page.
  const locked = (id: Tab) => id !== 'background' && id !== 'data' && !profile.name
  const view: Tab = locked(tab) ? 'background' : tab
  // Real links, so the hash router gets Back/Forward and Ctrl-click for free.
  const nav = (mobile: boolean) =>
    TABS.map(([id, n, label]) => (
      <a
        key={id}
        href={`#${id}`}
        onClick={(e) => locked(id) && e.preventDefault()}
        aria-disabled={locked(id) || undefined}
        tabIndex={locked(id) ? -1 : undefined}
        title={locked(id) ? 'Add your background first' : undefined}
        aria-current={view === id ? 'page' : undefined}
        className={cx(
          'flex h-9 shrink-0 items-center gap-3 rounded-md px-2.5 text-sm transition-colors duration-200',
          !mobile && 'w-full',
          locked(id) && 'cursor-not-allowed opacity-40',
          view === id ? 'bg-surface text-fg shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-mute hover:text-fg',
        )}
      >
        <span className="t-num w-4 text-[11px] text-dim">{n}</span>
        <span className="flex-1 text-left">{label}</span>
        {counts[id] !== undefined && <span className="t-num text-xs text-dim">{counts[id]}</span>}
      </a>
    ))
  const brand = (
    <a href="#background" className="flex items-center gap-2.5" aria-label="Way In home">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
        <circle cx="12" cy="16" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="20" cy="16" r="8" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="2.2" />
      </svg>
      <span className="text-[15px] font-semibold tracking-[-0.02em]">Way In</span>
    </a>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[236px_1fr]">
      <a
        href="#main"
        onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}
        className="sr-only z-50 rounded-md bg-fg px-3 py-2 text-sm text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <div className="px-1.5">{brand}</div>
        <p className="mt-2 px-1.5 text-xs leading-relaxed text-dim">Find who is hiring, and your way in</p>
        <nav aria-label="Main" className="mt-8 space-y-0.5">{nav(false)}</nav>

        <div className="mt-auto space-y-4">
          {TEST_MODE && (
            <div className="rounded-md border border-line p-3 text-xs leading-relaxed">
              <p className="flex items-center gap-2 font-medium">
                <span className="live-dot" /> Test mode
              </p>
              <p className="mt-1 text-mute">Every send is addressed to you, never to a founder.</p>
            </div>
          )}
          {profile.name && (
            <button onClick={() => setTab('background')} className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-surface" title="Edit your background">
              <Avatar name={profile.name} size={30} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{profile.name}</span>
                <span className="block truncate text-xs text-mute">{[profile.schools[0], profile.gradYear && `’${profile.gradYear.slice(-2)}`].filter(Boolean).join(' ')}</span>
              </span>
            </button>
          )}
          <p className="px-1.5 text-[11px] leading-relaxed text-dim">
            Runs in your browser · no API keys ·{' '}
            <a className="link text-mute" href="https://github.com/krishnagahlod/commonground" target="_blank" rel="noreferrer">
              source
            </a>
          </p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md backdrop-saturate-150 lg:hidden">
          <div className="flex items-center justify-between px-5 pt-3">
            {brand}
            {TEST_MODE && (
              <span className="flex items-center gap-2 text-xs text-mute">
                <span className="live-dot" /> Test mode
              </span>
            )}
          </div>
          <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 py-2">{nav(true)}</nav>
        </header>

        <main id="main" tabIndex={-1} key={view} className="rise mx-auto outline-none w-full max-w-[1180px] px-5 py-10 sm:px-10 lg:py-14">
          {view === 'background' && <Background profile={profile} setProfile={setProfile} knownCompanies={knownCompanies} onDone={() => setTab('people')} />}
          {view === 'jobs' && <Jobs profile={profile} matches={reachable} outreach={outreach} funding={funding} iitb={iitb} onApply={apply} onEmail={emailAbout} />}
          {view === 'people' && <People matches={reachable} outreach={outreach} onOpen={setOpen} onDraft={draft} iitb={iitb} />}
          {view === 'emails' && <Emails profile={profile} setProfile={setProfile} matches={matches} outreach={outreach} update={update} setOutreach={setOutreach} remove={remove} notify={notify} campaign={campaign} setCampaign={setCampaign} now={now} optedOut={optedOut} selected={selected} setSelected={setSelected} />}
          {view === 'pipeline' && <Pipeline profile={profile} matches={matches} outreach={outreach} update={update} openDraft={(id) => (setSelected(id), setTab('emails'))} />}
          {view === 'data' && <DataPage db={db} funding={funding} />}
        </main>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toast && (
          <div key={toast.id} className="rise pointer-events-auto flex items-center gap-4 rounded-md bg-fg py-2.5 pr-2.5 pl-4 text-sm text-bg shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]">
            {toast.msg}
            {toast.undo && (
              <button onClick={() => (toast.undo!(), setToast(null))} className="rounded px-2 py-1 font-medium text-bg underline-offset-4 hover:underline">
                Undo
              </button>
            )}
            <button onClick={() => setToast(null)} aria-label="Dismiss" className="px-1 text-bg/60 hover:text-bg">
              ×
            </button>
          </div>
        )}
      </div>

      {open && <ProfileDrawer iitb={iitb} notify={notify} m={open} drafted={!!outreach[open.founder.id]} onClose={() => setOpen(null)} onDraft={() => (outreach[open.founder.id] ? (setSelected(open.founder.id), setOpen(null), setTab('emails')) : draft([open]))} />}
    </div>
  )
}
