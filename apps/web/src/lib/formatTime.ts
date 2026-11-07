const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

const shortDateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
})

// Formats an ISO timestamp in WIB (Asia/Jakarta), e.g. "14 Oct 2026 · 21:14:09 WIB".
export function formatWibDateTime(iso: string, separator = ' · ') {
  const date = new Date(iso)
  return `${dateFormat.format(date)}${separator}${timeFormat.format(date)} WIB`
}

// The compact WIB form used in tables, without year or zone, e.g. "15 Oct · 18:42:10".
export function formatWibShortDateTime(iso: string) {
  const date = new Date(iso)
  return `${shortDateFormat.format(date)} · ${timeFormat.format(date)}`
}
