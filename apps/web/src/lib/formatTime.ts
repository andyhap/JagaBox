import type { Language } from './i18n'

// Month names follow the chosen language; the clock stays 24-hour with colons, in WIB.
const WIB = 'Asia/Jakarta'
const dateLocales: Record<Language, string> = { en: 'en-GB', id: 'id-ID' }

function formatters(locale: string) {
  return {
    date: new Intl.DateTimeFormat(locale, { timeZone: WIB, day: '2-digit', month: 'short', year: 'numeric' }),
    shortDate: new Intl.DateTimeFormat(locale, { timeZone: WIB, day: 'numeric', month: 'short' }),
  }
}

const dateFormats: Record<Language, ReturnType<typeof formatters>> = {
  en: formatters(dateLocales.en),
  id: formatters(dateLocales.id),
}

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: WIB,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

// Formats an ISO timestamp in WIB (Asia/Jakarta), e.g. "14 Oct 2026 · 21:14:09 WIB" or "14 Okt 2026 · 21:14:09 WIB".
export function formatWibDateTime(iso: string, separator = ' · ', language: Language = 'en') {
  const date = new Date(iso)
  return `${dateFormats[language].date.format(date)}${separator}${timeFormat.format(date)} WIB`
}

// The compact WIB form used in tables, without year or zone, e.g. "15 Oct · 18:42:10".
export function formatWibShortDateTime(iso: string, language: Language = 'en') {
  const date = new Date(iso)
  return `${dateFormats[language].shortDate.format(date)} · ${timeFormat.format(date)}`
}
