import { useCallback, useEffect, useMemo, useState } from 'react'
import rawDb from './data/db.json'
import type { DB, Match, Outreach, Profile } from './types'
import { rankAll } from './lib/rank'
import { compose } from './lib/compose'
import { DEMO_PROFILE, EMPTY_PROFILE, blankOutreach, useStored } from './lib/store'
import { cx } from './ui'
import Background from './pages/Background'
import People from './pages/People'
import ProfileDrawer from './pages/ProfileDrawer'
import Emails, { TEST_MODE } from './pages/Emails'
import Pipeline from './pages/Pipeline'
import DataPage from './pages/DataPage'

const db = rawDb as unknown as DB
const TABS = [
  ['background', '01', 'Background'],
  ['people', '02', 'People'],
  ['emails', '03', 'Emails'],
  ['pipeline', '04', 'Pipeline'],
  ['data', '—', 'Data'],
] as const
type Tab = (typeof TABS)[number][0]

const knownCompanies = [...new Set([...db.founders.flatMap((f) => f.pastCompanies.map((c) => c.company)), ...db.startups.map((s) => s.name)])]

export default function App() {
  // ?demo opens the app with the demo profile, so a reviewer lands on a populated map.
  const [profile, setProfile] = useStored<Profile>('cg.profile', new URLSearchParams(location.search).has('demo') ? DEMO_PROFILE : EMPTY_PROFILE)
  const [outreach, setOutreach] = useStored<Record<string, Outreach>>('cg.outreach', {})
  const [tab, setTabState] = useState<Tab>(() => (location.hash.slice(1) as Tab) || (profile.name ? 'people' : 'background'))
  const [open, setOpen] = useState<Match | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  const setTab = (t: Tab) => {
    history.replaceState(null, '', `#${t}`)
    setTabState(t)
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const on = () => setTabState((location.hash.slice(1) as Tab) || 'background')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const matches = useMemo(() => rankAll(profile, db.founders, db.startups), [profile])
  const update = useCallback((id: string, o: Partial<Outreach>) => setOutreach((all) => ({ ...all, [id]: { ...all[id], ...o } })), [setOutreach])

  function draft(ms: Match[]) {
    setOutreach((all) => {
      const next = { ...all }
      for (const m of ms) if (!next[m.founder.id]) {
        const d = compose(profile, m)
        next[m.founder.id] = blankOutreach(m.founder.id, d.subject, d.body)
      }
      return next
    })
    if (ms[0]) setSelected(ms[0].founder.id)
    setOpen(null)
    setTab('emails')
  }

  const drafted = Object.keys(outreach).length

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-3">
          <button onClick={() => setTab('background')} className="flex items-center gap-2" aria-label="CommonGround home">
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
              <circle cx="13" cy="16" r="7" fill="none" stroke="#ff6a1a" strokeWidth="2.5" />
              <circle cx="19" cy="16" r="7" fill="none" stroke="#f5f1ea" strokeWidth="2.5" />
            </svg>
            <span className="font-serif text-xl">
              Common<em>Ground</em>
            </span>
          </button>
          <nav className="flex flex-1 gap-1 overflow-x-auto">
            {TABS.map(([id, n, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                disabled={id !== 'background' && id !== 'data' && !profile.name}
                aria-current={tab === id ? 'page' : undefined}
                className={cx('flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm transition disabled:opacity-30', tab === id ? 'bg-raised text-paper' : 'text-mute hover:text-paper')}
              >
                <span className="font-mono text-[10px] text-dim">{n}</span>
                {label}
                {id === 'emails' && drafted > 0 && <span className="rounded-full bg-ember px-1.5 font-mono text-[10px] text-ink">{drafted}</span>}
              </button>
            ))}
          </nav>
          {TEST_MODE && <span className="hidden rounded-full border border-ember/40 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-ember-soft sm:inline">Test mode</span>}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 sm:py-14">
        {tab === 'background' && <Background profile={profile} setProfile={setProfile} knownCompanies={knownCompanies} onDone={() => setTab('people')} />}
        {tab === 'people' && <People matches={matches} outreach={outreach} onOpen={setOpen} onDraft={draft} />}
        {tab === 'emails' && <Emails profile={profile} setProfile={setProfile} matches={matches} outreach={outreach} update={update} selected={selected} setSelected={setSelected} />}
        {tab === 'pipeline' && <Pipeline profile={profile} matches={matches} outreach={outreach} update={update} openDraft={(id) => (setSelected(id), setTab('emails'))} />}
        {tab === 'data' && <DataPage db={db} />}
      </main>

      <footer className="mx-auto max-w-7xl px-5 pb-10 text-xs text-dim">
        Built by Krishna Gahlod for the Proofr founding-engineer assignment · runs fully in your browser · no API keys ·{' '}
        <a className="hover:text-paper" href="https://github.com/krishnagahlod/commonground" target="_blank" rel="noreferrer">
          source ↗
        </a>
      </footer>

      {open && <ProfileDrawer m={open} drafted={!!outreach[open.founder.id]} onClose={() => setOpen(null)} onDraft={() => (outreach[open.founder.id] ? (setSelected(open.founder.id), setOpen(null), setTab('emails')) : draft([open]))} />}
    </div>
  )
}
