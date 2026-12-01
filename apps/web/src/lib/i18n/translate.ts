import { en } from './en'
import type { MessageKey } from './en'
import { id } from './id'

// The pure half of the language module: no browser access, so tests can import it.

export type { MessageKey }
export type Language = 'en' | 'id'

export const languages: readonly Language[] = ['en', 'id']

const catalogs: Record<Language, Record<MessageKey, string>> = { en, id }

// The locale for month names in dates. Times keep the 24-hour clock with colons in both.
const locales: Record<Language, string> = { en: 'en-GB', id: 'id-ID' }

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'id'
}

/** The browser's first language decides: one starting with `id` gives Indonesian, anything else English. */
export function browserLanguage(preferred: readonly string[]): Language {
  return preferred[0]?.toLowerCase().startsWith('id') ? 'id' : 'en'
}

/** A saved choice wins; without one (or when storage is blocked) the browser language applies. */
export function initialLanguage(saved: unknown, preferred: readonly string[]): Language {
  return isLanguage(saved) ? saved : browserLanguage(preferred)
}

export type Params = Record<string, string | number>

export function format(template: string, params?: Params): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match))
}

export type Translate = ((key: MessageKey, params?: Params) => string) & {
  readonly language: Language
  readonly locale: string
}

function makeTranslator(language: Language): Translate {
  const t = (key: MessageKey, params?: Params) => format(catalogs[language][key], params)
  return Object.assign(t, { language, locale: locales[language] })
}

// One function per language, so its identity changes with the language. Pure display
// modules take it as a parameter, which keeps them testable in both languages.
export const translators: Record<Language, Translate> = { en: makeTranslator('en'), id: makeTranslator('id') }
