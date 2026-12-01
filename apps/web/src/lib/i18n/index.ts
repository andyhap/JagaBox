import { useSyncExternalStore } from 'react'
import { initialLanguage, translators } from './translate'
import type { Language, Translate } from './translate'

export { isLanguage, languages, translators } from './translate'
export type { Language, MessageKey, Params, Translate } from './translate'

// The only place the choice is kept: this browser. Not a secret, and not tied to the account.
const STORAGE_KEY = 'smartsafe-language'

function savedLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage can be blocked (private mode, site data off); the browser language applies.
    return null
  }
}

function preferredLanguages(): readonly string[] {
  try {
    if (navigator.languages?.length) return navigator.languages
    return navigator.language ? [navigator.language] : []
  } catch {
    return []
  }
}

function applyToDocument(language: Language) {
  if (typeof document !== 'undefined') document.documentElement.lang = language
}

let current: Language = initialLanguage(savedLanguage(), preferredLanguages())
applyToDocument(current)

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getLanguage = () => current

/** The translator for code outside components, such as a click handler's message. */
export function getT(): Translate {
  return translators[current]
}

/** Switches at once, without a reload, and keeps the choice for the next visit if storage allows. */
export function setLanguage(next: Language) {
  if (next === current) return
  current = next
  applyToDocument(next)
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // The choice still applies for this visit.
  }
  for (const listener of listeners) listener()
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage)
}

/** The translator for components. The component draws again when the language changes. */
export function useT(): Translate {
  return translators[useLanguage()]
}
