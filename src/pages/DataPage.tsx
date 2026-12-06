import { Fragment, useState } from 'react'
import type { DB } from '../types'
import { EmailBadge } from '../ui'

export default function DataPage({ db }: { db: DB }) {
  const [open, setOpen] = useState<string | null>(null)
  const conf = db.founders.reduce<Record<string, number>>((t, f) => ({ ...t, [f.emailStatus?.confidence ?? 'none']: (t[f.emailStatus?.confidence ?? 'none'] ?? 0) + 1 }), {})
  const providers = db.startups.reduce<Record<string, number>>((t, s) => (s.mail?.provider ? { ...t, [s.mail.provider]: (t[s.mail.provider] ?? 0) + 1 } : t), {})
  const gravatar = db.founders.filter((f) => f.emailStatus?.gravatar).length
  const withSchool = db.founders.filter((f) => f.education.length).length

  return (
    <div className="rise">
      <p className="label">The database</p>
      <h1 className="mt-3 font-serif text-5xl">
        Sourced by hand, <em className="text-ember-soft">cited</em> line by line.
      </h1>
      <p className="mt-2 max-w-2xl text-mute">
        {db.startups.length} startups in India I would want to work at, {db.founders.length} founders. Every record links to the public page it came from. Built {new Date(db.builtAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Stat k="Founders with education on record" v={`${withSchool}/${db.founders.length}`} />
        <Stat k="Domains that accept mail (MX)" v={`${db.startups.filter((s) => s.mail?.mx).length}/${db.startups.length}`} />
        <Stat k="Addresses confirmed via Gravatar" v={String(gravatar)} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-5 text-sm">
          <p className="label">Founder email confidence</p>
          <ul className="mt-3 space-y-2">
            {(['published', 'pattern', 'guess', 'none'] as const).map((c) => (
              <li key={c} className="flex items-center justify-between">
                <EmailBadge status={{ confidence: c, address: null, gravatar: false, note: '' }} />
                <span className="font-mono">{conf[c] ?? 0}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-5 text-sm">
          <p className="label">Who runs their mail</p>
          <ul className="mt-3 space-y-2">
            {Object.entries(providers)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([p, n]) => (
                <li key={p} className="flex justify-between gap-4">
                  <span className="truncate">{p}</span>
                  <span className="font-mono">{n}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-panel">
            <tr className="label">
              <th className="p-3 font-normal">Startup</th>
              <th className="p-3 font-normal">Sector</th>
              <th className="p-3 font-normal">Stage</th>
              <th className="p-3 font-normal">Founders</th>
              <th className="p-3 font-normal">Mail</th>
            </tr>
          </thead>
          <tbody>
            {db.startups.map((s) => (
              <Fragment key={s.id}>
                <tr onClick={() => setOpen(open === s.id ? null : s.id)} className="cursor-pointer border-t border-line hover:bg-raised">
                  <td className="p-3">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-mute">{s.oneLiner}</p>
                  </td>
                  <td className="p-3 text-mute">{s.sector}</td>
                  <td className="p-3 text-mute">{s.stage ?? '—'}</td>
                  <td className="p-3 text-mute">
                    {db.founders
                      .filter((f) => f.startupId === s.id)
                      .map((f) => f.name)
                      .join(', ')}
                  </td>
                  <td className="p-3 font-mono text-xs text-mute">
                    {s.mail?.mx ? s.mail.provider : 'no MX'}
                    {s.mail?.pattern ? ` · ${s.mail.pattern}@` : ''}
                  </td>
                </tr>
                {open === s.id && (
                  <tr className="bg-panel">
                    <td colSpan={5} className="p-4 text-xs">
                      <p className="text-paper/80">Why: {s.whyWorkHere}</p>
                      <p className="mt-2 text-dim">Sources:</p>
                      <ul className="mt-1 space-y-0.5">
                        {s.sources.map((u) => (
                          <li key={u}>
                            <a href={u} target="_blank" rel="noreferrer" className="break-all text-mute hover:text-paper">
                              {u}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <p className="label">{k}</p>
      <p className="mt-1 font-serif text-4xl">{v}</p>
    </div>
  )
}
