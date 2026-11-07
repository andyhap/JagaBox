import { categoryLabel } from './notification-catalogue'

// Plain English text, decided by the project owner on 7 Nov 2026
// (docs/system-design/api-contracts.md, section 7.4). No parse mode, so nothing in a
// detail line can be read as markup.

const MAX_DETAIL_LENGTH = 200

const wibFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function testMessage(): string {
  return '✅ SmartSafe test message\nTelegram notifications are working.'
}

/** One line, trimmed and bounded. Returns null when nothing is left. */
export function cleanDetail(detail: string | null | undefined): string | null {
  const line = detail?.replace(/\s+/g, ' ').trim() ?? ''
  if (!line) return null
  return line.length > MAX_DETAIL_LENGTH ? `${line.slice(0, MAX_DETAIL_LENGTH - 1)}…` : line
}

export function eventMessage({
  category,
  detail,
  occurredAt,
}: {
  category: string
  detail?: string | null
  occurredAt: Date
}): string {
  const line = cleanDetail(detail)
  return [`🚨 SmartSafe · ${categoryLabel(category)}`, ...(line ? [line] : []), `${wibFormat.format(occurredAt)} WIB`].join('\n')
}
