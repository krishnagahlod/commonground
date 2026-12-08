import { useState } from 'react'
import type { Profile } from '../types'
import { Button, Chip, PageHead, cx } from '../ui'
import { CITIES, SECTORS, STAGES, canonSchool, canonSkill } from '../lib/dict'
import { IITB_POLICY_URL, IITB_RULE_ENDS, campusListLoaded } from '../lib/rules'

const IITB_SEASON = Date.now() < IITB_RULE_ENDS
import { cvSections, extractProfile, pdfToText } from '../lib/extract'
import { DEMO_PROFILE } from '../lib/store'
import { ROLES, rolesFor } from '../lib/roles'
import db from '../data/db.json'

const FOUNDERS = db.founders.length

type ListKey = 'schools' | 'companies' | 'skills'

const STEPS = [
  ['01', 'Background', 'Your CV is read in this browser. You confirm every fact.'],
  ['02', 'Jobs', 'Open roles in India for the roles you pick, from the companies’ own job boards.'],
  ['03', 'People', `${FOUNDERS} founders of Indian startups, ranked by what you share.`],
  ['04', 'Emails', 'Short drafts built only from sourced facts.'],
  ['05', 'Pipeline', 'Track applications, sends, replies and follow-ups.'],
] as const

export default function Background({ profile, setProfile, knownCompanies, onDone }: { profile: Profile; setProfile: (p: Profile) => void; knownCompanies: string[]; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [paste, setPaste] = useState('')
  const [readFrom, setReadFrom] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile({ ...profile, [k]: v })
  const toggle = (k: 'interests' | 'cities' | 'stages' | 'roles', v: string) => set(k, profile[k].includes(v) ? profile[k].filter((x) => x !== v) : [...profile[k], v])

  function apply(text: string, from: string) {
    const x = extractProfile(text, knownCompanies)
    if (!x.schools?.length && !x.skills?.length) return setError('Could not read much from that. Try pasting the text of your CV instead.')
    // Keep what the user already chose; fill the rest from the CV.
    setProfile({ ...profile, ...Object.fromEntries(Object.entries(x).filter(([, v]) => (Array.isArray(v) ? v.length : v))) })
    const found = Object.keys(cvSections(text)).filter((k) => k !== 'top')
    setReadFrom(found.length ? `${from} · sections found: ${found.join(', ')}` : `${from} · no section headings, read as one block`)
    setError('')
  }

  async function onFile(f: File | undefined) {
    if (!f) return
    setBusy(true)
    try {
      apply(f.type === 'application/pdf' || f.name.endsWith('.pdf') ? await pdfToText(f) : await f.text(), f.name)
    } catch {
      setError('That file could not be read. PDFs and .txt files work; or paste the text.')
    } finally {
      setBusy(false)
    }
  }

  const ready = profile.name && profile.schools.length && profile.interests.length

  return (
    <div className="grid gap-14 lg:grid-cols-[0.85fr_1.15fr]">
      <section>
        <PageHead n="01" kicker="Your background" title="Start with you.">
          Upload your CV. It is read in your browser and never uploaded. Way In pulls out the facts that make an email warm, then ranks <span className="text-fg">{FOUNDERS} founders of Indian startups</span> by what you share with them.
        </PageHead>

        <label
          onDragOver={(e) => (e.preventDefault(), setDragging(true))}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => (e.preventDefault(), setDragging(false), onFile(e.dataTransfer.files[0]))}
          className={cx(
            'group flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center transition-colors duration-300 hover:border-fg has-[:focus-visible]:border-fg has-[:focus-visible]:bg-raised',
            dragging ? 'border-fg bg-raised' : 'border-line-strong bg-surface',
          )}
        >
          <input type="file" accept=".pdf,.txt,.md" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden className="text-dim transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:text-fg">
            <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span aria-live="polite" className="mt-4 text-lg font-medium tracking-[-0.02em]">{busy ? 'Reading…' : 'Drop your CV here, or browse'}</span>
          <span className="mt-1 text-sm text-mute">PDF or text · parsed locally with pdf.js</span>
        </label>

        <details className="group mt-3 border-b border-line text-sm">
          <summary className="flex h-11 cursor-pointer list-none items-center justify-between text-mute hover:text-fg">
            Or paste your CV or LinkedIn text <span aria-hidden className="transition-transform duration-300 group-open:rotate-45">+</span>
          </summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} aria-label="CV text" className="w-full rounded-md border border-line bg-surface p-3" placeholder={'Asha Rao\nEDUCATION\nIIT Bombay, B.Tech, 2022 – 2026…'} />
          <Button className="mt-2 mb-4" onClick={() => apply(paste, 'pasted text')} disabled={!paste.trim()}>
            Read text
          </Button>
        </details>

        {error && (
          <p role="alert" className="mt-3 text-sm text-warn">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-mute">
          <span>No CV handy?</span>
          <Button variant="quiet" className="!h-auto !px-0 text-fg" onClick={() => (setProfile({ ...DEMO_PROFILE, email: profile.email }), setReadFrom('demo profile'))}>
            <span className="link">Load the demo profile (Krishna, IIT Bombay ’27)</span>
          </Button>
        </div>

        <ol className="mt-12">
          {STEPS.map(([n, t, d]) => (
            <li key={n} className="grid grid-cols-[2.5rem_6rem_1fr] gap-2 border-t border-line py-3 text-sm last:border-b">
              <span className="t-num text-dim">{n}</span>
              <span className="font-medium">{t}</span>
              <span className="text-mute">{d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-lg border border-line bg-surface p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="t-big">What Way In read</h2>
          {readFrom && <span className="label truncate">from {readFrom}</span>}
        </div>
        <p className="mt-1.5 text-sm text-mute">Check and edit. Every fact here can end up in an email, so keep only what is true.</p>

        <div className="mt-6 grid gap-x-6 sm:grid-cols-2">
          <Field label="Name" value={profile.name} onChange={(v) => set('name', v)} autoComplete="name" />
          <Field label="Graduation year" value={profile.gradYear} onChange={(v) => set('gradYear', v)} inputMode="numeric" />
          <Field label="Your email (test sends go here)" value={profile.email} onChange={(v) => set('email', v)} type="email" autoComplete="email" spellCheck={false} />
          <Field label="Link (portfolio or GitHub)" value={profile.link} onChange={(v) => set('link', v)} type="url" autoComplete="url" spellCheck={false} />
        </div>

        <ListField label="Education" k="schools" profile={profile} set={set} suggest={['IIT Bombay', 'IIT Delhi', 'IIT Madras', 'BITS Pilani', 'IIIT Hyderabad']} canon={canonSchool} />
        <ListField label="Past companies" k="companies" profile={profile} set={set} suggest={[]} placeholder="e.g. Google, Razorpay…" />
        <ListField label="Skills" k="skills" profile={profile} set={set} suggest={[]} canon={canonSkill} placeholder="e.g. React, Go…" />

        <Group label="Roles you want">
          {ROLES.map((r) => (
            <Chip key={r.id} on={profile.roles.includes(r.id)} onClick={() => toggle('roles', r.id)} title={r.sector}>
              {r.label}
            </Chip>
          ))}
        </Group>
        <Group label="Sectors you want to work in">
          {SECTORS.map(([s]) => (
            <Chip key={s} on={profile.interests.includes(s)} onClick={() => toggle('interests', s)}>
              {s}
            </Chip>
          ))}
        </Group>
        <Group label="Cities">
          {CITIES.map((c) => (
            <Chip key={c} on={profile.cities.includes(c)} onClick={() => toggle('cities', c)}>
              {c}
            </Chip>
          ))}
        </Group>
        <Group label="Company stage">
          {STAGES.filter((s) => s !== 'Public').map((s) => (
            <Chip key={s} on={profile.stages.includes(s)} onClick={() => toggle('stages', s)}>
              {s}
            </Chip>
          ))}
        </Group>
        <Group label="What you are asking for">
          {(
            [
              ['internship', 'An internship'],
              ['full-time', 'A full-time role'],
              ['chat', 'A 15-min chat'],
            ] as const
          ).map(([k, l]) => (
            <Chip key={k} on={profile.ask === k} onClick={() => set('ask', k)}>
              {l}
            </Chip>
          ))}
        </Group>
        {profile.schools.includes('IIT Bombay') && IITB_SEASON && (
          <div className="border-t border-line py-4 text-sm">
            <p className="label">IIT Bombay placement rules</p>
            <label className="mt-2.5 flex items-center gap-2">
              <input type="checkbox" checked={profile.placementRegistered !== false} onChange={(e) => set('placementRegistered', e.target.checked)} />
              I am registered with the Placement Office this season
            </label>
            {profile.placementRegistered !== false && (
              <ul className="mt-2.5 list-disc space-y-1 pl-5 text-mute">
                <li>Until 31 March 2027 you need the Placement Office’s permission to apply off-campus. Way In asks you to confirm it for each company before anything is sent.</li>
                <li>
                  Contacting companies that recruit at IIT Bombay directly is banned.{' '}
                  {campusListLoaded ? 'Way In marks them.' : 'This version cannot mark them yet, so check each company with the Placement Office.'}
                </li>
                <li>Report any off-campus offer within one working day.</li>
                <li>
                  Read the{' '}
                  <a href={IITB_POLICY_URL} target="_blank" rel="noreferrer" className="link text-fg">
                    2026-27 student placement policy
                  </a>
                  . Breaking it can mean debarment from placements.
                </li>
              </ul>
            )}
          </div>
        )}
        <label className="mt-5 block border-t border-line pt-4">
          <span className="label">One thing you built that you’re proud of</span>
          <textarea
            rows={2}
            value={profile.proudestBuild}
            onChange={(e) => set('proudestBuild', e.target.value)}
            placeholder="e.g. a FastAPI + React tool that 2,000 students use to prep for interviews"
            className="mt-2 w-full resize-none border-b border-line-strong bg-transparent pb-2 text-sm outline-none focus:border-fg"
          />
        </label>

        <label className="mt-5 block">
          <span className="label">Proof of work link</span>
          <input
            type="url"
            value={profile.proofUrl}
            onChange={(e) => set('proofUrl', e.target.value)}
            spellCheck={false}
            placeholder={rolesFor(profile).length ? `For ${rolesFor(profile)[0].label}: ${rolesFor(profile)[0].proof}` : 'A demo, teardown or PRD the email can link to'}
            className="mt-1 h-9 w-full border-b border-line-strong bg-transparent text-[15px] transition-colors focus:border-fg"
          />
        </label>

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-xs text-dim">{ready ? 'Looks good.' : 'Add your name, a school and at least one sector.'}</p>
          <Button variant="primary" disabled={!ready} onClick={onDone}>
            See your people →
          </Button>
        </div>
      </section>
    </div>
  )
}

function Field({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="block pb-5">
      <span className="label">{label}</span>
      <input {...rest} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-9 w-full border-b border-line-strong bg-transparent text-[15px] transition-colors focus:border-fg" />
    </label>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-4">
      <p className="label">{label}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

function ListField({ label, k, profile, set, suggest, canon = (s) => s.trim(), placeholder = 'Type and press Enter…' }: { label: string; k: ListKey; profile: Profile; set: (k: ListKey, v: string[]) => void; suggest: string[]; canon?: (s: string) => string; placeholder?: string }) {
  const [draft, setDraft] = useState('')
  const add = (v: string) => {
    const c = canon(v)
    if (c && !profile[k].includes(c)) set(k, [...profile[k], c])
    setDraft('')
  }
  return (
    <Group label={label}>
      {profile[k].map((v) => (
        <Chip key={v} on remove={`Remove ${v}`} onClick={() => set(k, profile[k].filter((x) => x !== v))}>
          {v} <span aria-hidden className="opacity-60">×</span>
        </Chip>
      ))}
      {suggest.filter((s) => !profile[k].includes(s)).slice(0, 3).map((s) => (
        <Chip key={s} onClick={() => add(s)}>
          + {s}
        </Chip>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && draft.trim() && add(draft)}
        onBlur={() => draft.trim() && add(draft)}
        placeholder={placeholder}
        aria-label={`Add ${label.toLowerCase()}`}
        autoComplete="off"
        spellCheck={false}
        className="h-7 min-w-32 flex-1 border-b border-transparent bg-transparent px-1 text-[13px] focus:border-fg"
      />
    </Group>
  )
}
