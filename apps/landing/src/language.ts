import { useCallback, useEffect, useState } from 'react'
import { copy } from './content'
import type { Language } from './content'

// The only thing the landing page stores: the visitor's language choice, in their browser.
const STORAGE_KEY = 'jagabox-landing-language'

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'id'
}

function savedLanguage(): Language {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isLanguage(value) ? value : 'en'
  } catch {
    // Storage can be blocked (private mode, site data off); English is the default.
    return 'en'
  }
}

export function useLanguage() {
  const [language, setLanguageState] = useState<Language>(savedLanguage)

  useEffect(() => {
    const root = document.documentElement
    root.lang = language
    document.title = copy[language].meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy[language].meta.description)
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // The choice still applies for this visit.
    }
  }, [])

  return { language, setLanguage, t: copy[language] }
}
