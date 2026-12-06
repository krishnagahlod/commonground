import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { EmailStatus, Reason } from './types'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Button({ variant = 'ghost', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'quiet' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'primary' && 'bg-gradient-to-r from-ember-soft to-ember text-ink hover:brightness-110',
        variant === 'ghost' && 'border border-line text-paper hover:border-mute',
        variant === 'quiet' && 'text-mute hover:text-paper',
        className,
      )}
    />
  )
}

export function Chip({ on, children, onClick, title }: { on?: boolean; children: ReactNode; onClick?: () => void; title?: string }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      title={title}
      onClick={onClick}
      aria-pressed={onClick ? !!on : undefined}
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition',
        on ? 'border-ember/60 bg-ember/10 text-ember-soft' : 'border-line text-mute',
        onClick && !on && 'hover:border-mute hover:text-paper',
      )}
    >
      {children}
    </Tag>
  )
}

const HUES = [18, 32, 160, 200, 260, 330]
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
  const hue = HUES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length]
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, background: `hsl(${hue} 40% 18%)`, color: `hsl(${hue} 80% 75%)`, fontSize: size * 0.36 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-mono font-medium"
    >
      {initials}
    </span>
  )
}

export function Score({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2" title={`Match score ${value}/100`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-gradient-to-r from-ember-soft to-ember" style={{ width: `${Math.max(4, value)}%` }} />
      </div>
      <span className="w-7 font-mono text-xs text-paper tabular-nums">{value}</span>
    </div>
  )
}

export const REASON_ICON: Record<Reason['kind'], string> = { school: '🎓', alumni: '🏛', company: '💼', skills: '⚙', sector: '◎', expertise: '⌘', city: '⌖', stage: '↗' }

const CONF: Record<EmailStatus['confidence'], [string, string, string]> = {
  published: ['Published', 'text-leaf border-leaf/40', 'Found on a public page, with source'],
  pattern: ['Pattern', 'text-sky border-sky/40', 'Built from the company’s known address format or confirmed by Gravatar'],
  guess: ['Guess', 'text-ember-soft border-ember/40', 'Most likely format; needs an SMTP check before a real send'],
  none: ['No MX', 'text-dim border-line', 'Domain does not accept email'],
}
export function EmailBadge({ status }: { status?: EmailStatus }) {
  const [label, cls, title] = CONF[status?.confidence ?? 'none']
  return (
    <span title={title} className={cx('rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider', cls)}>
      {label}
      {status?.gravatar ? ' ✓' : ''}
    </span>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-10 text-center">
      <p className="font-serif text-2xl italic">{title}</p>
      <div className="mt-2 text-sm text-mute">{children}</div>
    </div>
  )
}
