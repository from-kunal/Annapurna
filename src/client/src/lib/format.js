// Date/time helpers. The app is Nepal-only, so every displayed time is
// rendered in Asia/Kathmandu (UTC+05:45, no DST) regardless of the browser.

export const TZ = 'Asia/Kathmandu'
export const NEPAL_OFFSET = '+05:45'

const pad = (n) => String(n).padStart(2, '0')

/** "20:30" in Kathmandu time. */
export function fmtTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TZ,
  })
}

/** "20:30–21:30" */
export function fmtWindow(from, until) {
  if (!from || !until) return '—'
  return `${fmtTime(from)}–${fmtTime(until)}`
}

/** "8–9 PM" / "8–9:30 PM" in Kathmandu time. */
export function fmtWindowCompact(from, until) {
  if (!from || !until) return '—'

  const formatParts = (value) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: TZ,
    }).formatToParts(new Date(value))
    return {
      hour: parts.find((part) => part.type === 'hour')?.value,
      minute: parts.find((part) => part.type === 'minute')?.value,
      period: parts.find((part) => part.type === 'dayPeriod')?.value,
    }
  }
  const start = formatParts(from)
  const end = formatParts(until)
  const clock = ({ hour, minute }) =>
    `${hour}${minute === '00' ? '' : `:${minute}`}`

  if (start.period === end.period) {
    return `${clock(start)}–${clock(end)} ${end.period}`
  }
  return `${clock(start)} ${start.period}–${clock(end)} ${end.period}`
}

/** "28 Nov" */
export function fmtDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: TZ,
  })
}

/** "Fri" */
export function fmtDay(value) {
  return new Date(value).toLocaleDateString('en-GB', {
    weekday: 'short',
    timeZone: TZ,
  })
}

/** YYYY-MM-DD for the given instant, in Kathmandu. */
export function nepalDateKey(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const get = (t) => parts.find((p) => p.type === t)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Today's date in Kathmandu, as YYYY-MM-DD. */
export const todayInNepal = () => nepalDateKey(new Date())

/**
 * Build an ISO instant from a Nepal wall-clock date + time.
 * nepalDateTime('2026-11-28', '20:30') -> 2026-11-28T14:45:00.000Z
 */
export function nepalDateTime(dateStr, timeStr) {
  return new Date(`${dateStr}T${timeStr}:00${NEPAL_OFFSET}`)
}

/** Minutes from now until `value` (negative once passed). */
export function minutesUntil(value) {
  return Math.round((new Date(value).getTime() - Date.now()) / 60000)
}

/** "in 20 min" / "20 min left" / "Expired" */
export function countdownLabel(until) {
  const mins = minutesUntil(until)
  if (mins <= 0) return 'Expired'
  if (mins < 60) return `${mins} min left`
  const hours = Math.floor(mins / 60)
  const rest = mins % 60
  return rest ? `${hours} h ${rest} min left` : `${hours} h left`
}

/** "Today" / "Tomorrow" / "28 Nov" for a best-before date. */
export function bestBefore(value) {
  if (!value) return '—'
  const today = todayInNepal()
  const day = nepalDateKey(value)
  if (day === today) return 'Today'
  const tomorrow = nepalDateKey(Date.now() + 86400000)
  if (day === tomorrow) return 'Tomorrow'
  return fmtDate(value)
}

/** "just now" / "5 min ago" / "3 h ago" / "2 d ago" / "28 Nov" */
export function timeAgo(value) {
  if (!value) return '—'
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} d ago`
  return fmtDate(value)
}

/** "Hotel Devotee" -> "HD" */
export function initials(value = '') {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

/** "30 meals" / "12 kg" — quantity + unit, humanised. */
export function quantityLabel(quantity, unit = 'meals') {
  const n = Number(quantity) || 0
  if (unit === 'meals') return `${n} meals`
  return `${n} ${unit}`
}
