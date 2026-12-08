import type { Outreach } from '../types'

/** Campaign send window. Founders in the database are all in India, so slots use the browser's local time (IST for an Indian user). */
export interface Campaign {
  paused: boolean
  days: number[] // 0 = Sunday … 6 = Saturday
  start: number // first hour of the window, 0-23
  end: number // window closes at this hour
  perDay: number // most sends on one day
  gapMin: number // minutes between two sends
}

export const DEFAULT_CAMPAIGN: Campaign = { paused: false, days: [1, 2, 3, 4, 5], start: 10, end: 13, perDay: 8, gapMin: 15 }

const MIN = 60_000

/** The next `n` free send times after `from`, inside the window, under the daily cap, at least `gapMin` from every taken time. */
export function nextSlots(c: Campaign, taken: string[], n: number, from = new Date()): Date[] {
  const out: Date[] = []
  if (!c.days.length || c.start >= c.end || c.perDay < 1) return out
  const busy = taken.map((t) => new Date(t).getTime())
  const gap = Math.max(1, c.gapMin) * MIN
  const onDay = (d: Date) => busy.filter((t) => new Date(t).toDateString() === d.toDateString()).length
  const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, c.start)
  let t = new Date(Math.ceil(from.getTime() / (5 * MIN)) * 5 * MIN) // round up to the next 5 minutes
  for (let guard = 0; out.length < n && guard < 5000; guard++) {
    if (!c.days.includes(t.getDay()) || t.getHours() >= c.end || onDay(t) >= c.perDay) {
      t = nextDay(t)
      continue
    }
    if (t.getHours() < c.start) {
      t = new Date(t.getFullYear(), t.getMonth(), t.getDate(), c.start)
      continue
    }
    const clash = busy.filter((b) => Math.abs(b - t.getTime()) < gap)
    if (clash.length) {
      t = new Date(Math.max(...clash) + gap)
      continue
    }
    out.push(t)
    busy.push(t.getTime())
    t = new Date(t.getTime() + gap)
  }
  return out
}

export const fmtSlot = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Value for <input type="datetime-local">, in local time. */
export const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * MIN).toISOString().slice(0, 16)
}

// Follow-ups in the same thread: the first 4 days after the email, the last at 14. Then stop.
export const FOLLOW_UPS = [4, 14]
export const sends = (o: Outreach) => Math.max(1, o.history.filter((h) => h.stage === 'sent').length)
export const followUpDue = (o: Outreach, now = Date.now()) =>
  o.stage === 'sent' && !!o.sentAt && sends(o) <= FOLLOW_UPS.length && now - Date.parse(o.sentAt) >= FOLLOW_UPS[sends(o) - 1] * 86_400_000
