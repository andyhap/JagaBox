import { afterAll, describe, expect, test } from 'bun:test'
import { en } from './en'
import { id } from './id'
import { browserLanguage, format, initialLanguage, isLanguage, translators } from './translate'

describe('catalogs', () => {
  test('Indonesian has every English key, and no key English lacks', () => {
    const englishKeys = Object.keys(en).sort()
    const indonesianKeys = Object.keys(id).sort()
    expect(englishKeys.filter((key) => !(key in id))).toEqual([])
    expect(indonesianKeys.filter((key) => !(key in en))).toEqual([])
  })

  test('no value is empty in either language', () => {
    for (const catalog of [en, id] as Record<string, string>[]) {
      expect(Object.entries(catalog).filter(([, value]) => value.trim() === '')).toEqual([])
    }
  })

  test('both languages use the same {name} parameters for each key', () => {
    const params = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
    const differing = (Object.keys(en) as (keyof typeof en)[]).filter(
      (key) => params(en[key]).join() !== params(id[key]).join(),
    )
    expect(differing).toEqual([])
  })
})

describe('translate', () => {
  test('fills {name} parameters and leaves unknown ones as they are', () => {
    expect(format('Remove {name}?', { name: 'Rani' })).toBe('Remove Rani?')
    expect(format('{n} of {total}', { n: 2 })).toBe('2 of {total}')
  })

  test('each translator knows its language and locale', () => {
    expect(translators.en('accounts.removeLabel', { name: 'Rani' })).toBe('Remove Rani')
    expect(translators.id('accounts.removeLabel', { name: 'Rani' })).toBe('Hapus Rani')
    expect(translators.id.language).toBe('id')
    expect(translators.id.locale).toBe('id-ID')
    expect(translators.en.locale).toBe('en-GB')
  })
})

describe('language choice', () => {
  test('accepts only the two languages', () => {
    expect(isLanguage('en')).toBe(true)
    expect(isLanguage('id')).toBe(true)
    expect(isLanguage('ID')).toBe(false)
    expect(isLanguage(null)).toBe(false)
  })

  test('the browser language decides by default: id gives Indonesian, anything else English', () => {
    expect(browserLanguage(['id-ID', 'en-US'])).toBe('id')
    expect(browserLanguage(['id'])).toBe('id')
    expect(browserLanguage(['en-US', 'id-ID'])).toBe('en')
    expect(browserLanguage(['ms-MY'])).toBe('en')
    expect(browserLanguage([])).toBe('en')
  })

  test('a saved choice wins over the browser language', () => {
    expect(initialLanguage('en', ['id-ID'])).toBe('en')
    expect(initialLanguage('id', ['en-GB'])).toBe('id')
  })

  test('without a valid saved choice, or with storage blocked, the browser language applies', () => {
    expect(initialLanguage(null, ['id-ID'])).toBe('id')
    expect(initialLanguage('fr', ['id-ID'])).toBe('id')
    expect(initialLanguage(null, ['en-US'])).toBe('en')
  })
})

describe('language store', () => {
  const globals = globalThis as Record<string, unknown>
  const originalStorage = globals.localStorage
  afterAll(() => {
    globals.localStorage = originalStorage
  })

  test('still switches for the visit when storage throws', async () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    globals.localStorage = blocked
    const store = await import('./index')

    const start = store.getLanguage()
    const other = start === 'en' ? 'id' : 'en'
    store.setLanguage(other)
    expect(store.getLanguage()).toBe(other)
    expect(store.getT().language).toBe(other)
    store.setLanguage(start)
    expect(store.getLanguage()).toBe(start)
  })

  test('saves the choice when storage works', async () => {
    const saved = new Map<string, string>()
    globals.localStorage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    }
    const store = await import('./index')

    const other = store.getLanguage() === 'en' ? 'id' : 'en'
    store.setLanguage(other)
    expect(saved.get('smartsafe-language')).toBe(other)
  })
})
