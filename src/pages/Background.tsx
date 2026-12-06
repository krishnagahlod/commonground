import { useState } from 'react'
import type { Profile } from '../types'
import { Button, Chip, cx } from '../ui'
import { CITIES, SECTORS, STAGES, canonSchool, canonSkill } from '../lib/dict'
import { extractProfile, pdfToText } from '../lib/extract'
import { DEMO_PROFILE } from '../lib/store'

type ListKey = 'schools' | 'companies' | 'skills'

export default function Background({ profile, setProfile, knownCompanies, onDone }: { profile: Profile; setProfile: (p: Profile) => void; knownCompanies: string[]; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [paste, setPaste] = useState('')
  const [readFrom, setReadFrom] = useState<string | null>(null)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile({ ...profile, [k]: v })
  const toggle = (k: 'interests' | 'cities' | 'stages', v: string) => set(k, profile[k].includes(v) ? profile[k].filter((x) => x !== v) : [...profile[k], v])

  function apply(text: string, from: string) {
    const x = extractProfile(text, knownCompanies)
    if (!x.schools?.length && !x.skills?.length) return setError('Could not read much from that. Try pasting the text of your CV instead.')
    // Keep what the user already chose; fill the rest from the CV.
    setProfile({ ...profile, ...Object.fromEntries(Object.entries(x).filter(([, v]) => (Array.isArray(v) ? v.length : v))) })
    setReadFrom(from)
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
    <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
      <section className="rise">
        <p className="label">Step 01 · Your background</p>
        <h1 className="mt-3 font-serif text-5xl leading-[1.05] sm:text-6xl">
          Start with <em className="text-ember-soft">you</em>.
        </h1>
        <p className="mt-4 max-w-md text-mute">
          Upload your CV. CommonGround reads it in your browser (nothing is uploaded), pulls out the facts that make an email warm, and ranks{' '}
          <span className="text-paper">108 founders of Indian startups</span> by what you share with them.
        </p>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => (e.preventDefault(), onFile(e.dataTransfer.files[0]))}
          className="mt-8 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-panel px-6 py-10 text-center transition hover:border-ember/60"
        >
          <input type="file" accept=".pdf,.txt,.md" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          <span className="font-serif text-2xl italic">{busy ? 'Reading…' : 'Drop your CV here'}</span>
          <span className="mt-1 text-sm text-mute">PDF or text · parsed locally with pdf.js</span>
        </label>

        <details className="mt-4 rounded-xl border border-line bg-panel p-4 text-sm">
          <summary className="cursor-pointer text-mute">Or paste your CV / LinkedIn text</summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} className="mt-3 w-full rounded-lg border border-line bg-ink p-3 text-paper" placeholder="Paste here…" />
          <Button className="mt-2" onClick={() => apply(paste, 'pasted text')} disabled={!paste.trim()}>
            Read text
          </Button>
        </details>

        {error && <p className="mt-3 text-sm text-ember-soft">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-mute">
          <span>No CV handy?</span>
          <Button variant="ghost" onClick={() => (setProfile({ ...DEMO_PROFILE, email: profile.email }), setReadFrom('demo profile'))}>
            Load the demo profile (Krishna, IIT Bombay ’27)
          </Button>
        </div>
      </section>

      <section className="rise rounded-3xl border border-line bg-panel p-6 sm:p-8" style={{ animationDelay: '80ms' }}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-3xl">What CommonGround read</h2>
          {readFrom && <span className="label truncate">from {readFrom}</span>}
        </div>
        <p className="mt-1 text-sm text-mute">Check and edit. Every fact here can end up in an email, so only keep what is true.</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field label="Name" value={profile.name} onChange={(v) => set('name', v)} />
          <Field label="Graduation year" value={profile.gradYear} onChange={(v) => set('gradYear', v)} />
          <Field label="Your email (test sends go here)" value={profile.email} onChange={(v) => set('email', v)} type="email" />
          <Field label="Link (portfolio / GitHub)" value={profile.link} onChange={(v) => set('link', v)} />
        </div>

        <ListField label="Education" k="schools" profile={profile} set={set} suggest={['IIT Bombay', 'IIT Delhi', 'IIT Madras', 'BITS Pilani', 'IIIT Hyderabad']} canon={canonSchool} />
        <ListField label="Past companies" k="companies" profile={profile} set={set} suggest={[]} placeholder="e.g. Google, Razorpay" />
        <ListField label="Skills" k="skills" profile={profile} set={set} suggest={[]} canon={canonSkill} placeholder="e.g. React, Go" />

        <Group label="Sectors you want to work in">
          {SECTORS.map(([s]) => (
            <Chip key={s} on={profile.interests.includes(s)} onClick={() => toggle('interests', s)}>
              {s}
            </Chip>
          ))}
        </Group>
        <div className="grid gap-x-6 sm:grid-cols-2">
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
        </div>
        <Group label="What are you asking for?">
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
        <label className="mt-5 block">
          <span className="label">One thing you built that you’re proud of</span>
          <textarea
            rows={2}
            value={profile.proudestBuild}
            onChange={(e) => set('proudestBuild', e.target.value)}
            placeholder="e.g. a FastAPI + React tool that 2,000 students use to prep for interviews"
            className="mt-2 w-full rounded-lg border border-line bg-ink p-3 text-sm"
          />
        </label>

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-xs text-dim">{ready ? 'Looks good.' : 'Add your name, a school and at least one sector.'}</p>
          <Button variant="primary" disabled={!ready} onClick={onDone}>
            See your map →
          </Button>
        </div>
      </section>
    </div>
  )
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-2 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm" />
    </label>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="label">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function ListField({ label, k, profile, set, suggest, canon = (s) => s.trim(), placeholder = 'Type and press Enter' }: { label: string; k: ListKey; profile: Profile; set: (k: ListKey, v: string[]) => void; suggest: string[]; canon?: (s: string) => string; placeholder?: string }) {
  const [draft, setDraft] = useState('')
  const add = (v: string) => {
    const c = canon(v)
    if (c && !profile[k].includes(c)) set(k, [...profile[k], c])
    setDraft('')
  }
  return (
    <Group label={label}>
      {profile[k].map((v) => (
        <Chip key={v} on onClick={() => set(k, profile[k].filter((x) => x !== v))} title="Remove">
          {v} <span aria-hidden>×</span>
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
        className={cx('min-w-32 flex-1 rounded-full border border-line bg-ink px-3 py-1 text-xs')}
      />
    </Group>
  )
}
