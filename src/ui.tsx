import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { EmailStatus, Reason } from './types'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Button({ variant = 'ghost', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'quiet' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex h-9 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-35',
        variant === 'primary' && 'bg-fg text-bg hover:bg-fg/85',
        variant === 'ghost' && 'border border-line-strong bg-surface hover:border-fg',
        variant === 'quiet' && 'text-mute hover:text-fg',
        className,
      )}
    />
  )
}

/** Toggle chip. Selected = inverted ink, like the portfolio's active controls. */
export function Chip({ on, children, onClick, title, remove }: { on?: boolean; children: ReactNode; onClick?: () => void; title?: string; remove?: string }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      title={title ?? remove}
      onClick={onClick}
      aria-label={remove}
      aria-pressed={onClick && !remove ? !!on : undefined}
      className={cx(
        'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-200',
        on ? 'border-fg bg-fg text-bg' : 'border-line-strong text-mute',
        onClick && !on && 'hover:border-fg hover:text-fg',
      )}
    >
      {children}
    </Tag>
  )
}

const HUES = [25, 70, 150, 200, 255, 310]
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
  const hue = HUES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length]
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, background: `oklch(0.9 0.035 ${hue})`, color: `oklch(0.36 0.07 ${hue})`, fontSize: size * 0.36 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight"
    >
      {initials}
    </span>
  )
}

export function Score({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2.5" title={`Match score ${value}/100`}>
      <span className="t-num w-7 text-right text-[15px] font-medium">{value}</span>
      <div className="h-[3px] w-14 bg-line">
        <div className="h-full bg-fg" style={{ width: `${Math.max(3, value)}%` }} />
      </div>
    </div>
  )
}

/** A reason shown as text. Shared school / employer are the warm ones, so they get ink; the rest stay muted. */
export function ReasonTag({ r }: { r: Reason }) {
  const warm = r.kind === 'school' || r.kind === 'company' || r.kind === 'alumni'
  return (
    <span className={cx('inline-flex items-start gap-1.5 text-[13px] leading-snug', warm ? 'text-fg' : 'text-mute')}>
      <span className={cx('mt-[0.42em] size-1.5 shrink-0 rounded-full', warm ? 'bg-fg' : 'border border-line-strong')} />
      {r.text}
    </span>
  )
}

const CONF: Record<EmailStatus['confidence'], [string, string, string]> = {
  published: ['Published', 'bg-ok-tint text-ok', 'Found on a public page, with source'],
  pattern: ['Pattern', 'bg-info-tint text-info', 'Built from the company’s known address format or confirmed by Gravatar'],
  guess: ['Guess', 'bg-warn-tint text-warn', 'Most likely format; needs an SMTP check before a real send'],
  none: ['No MX', 'bg-raised text-mute', 'Domain does not accept email'],
}
export function EmailBadge({ status }: { status?: EmailStatus }) {
  const [label, cls, title] = CONF[status?.confidence ?? 'none']
  return (
    <span title={status?.gravatar ? `${title}. Gravatar confirms the address exists.` : title} className={cx('inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-xs font-medium', cls)}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
      {status?.gravatar && (
        <>
          <span aria-hidden>✓</span>
          <span className="sr-only">, Gravatar confirmed</span>
        </>
      )}
    </span>
  )
}

export function PageHead({ n, kicker, title, children, aside }: { n: string; kicker: string; title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 pb-8">
      <div className="max-w-2xl">
        <p className="label t-num">
          {n} <span className="mx-1 text-dim">/</span> {kicker}
        </p>
        <h1 className="t-title mt-4">{title}</h1>
        {children && <div className="mt-4 text-[15px] leading-relaxed text-mute">{children}</div>}
      </div>
      {aside}
    </header>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong px-6 py-16 text-center">
      <p className="t-big">{title}</p>
      <div className="mt-2 text-sm text-mute">{children}</div>
    </div>
  )
}
