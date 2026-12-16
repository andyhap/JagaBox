import { describe, expect, test } from 'bun:test'
import { licenseUrl, publicRepositoryUrl, REPOSITORY_URL } from './config'
import { compactFeatures, copy, demoScreens, devices, mainFeatures, techBadges } from './content'
import { isLanguage } from './language'
import { screenshots } from './screens'
import { isTheme } from './theme'

// Lists every string in a copy tree with its path, so EN and ID can be compared.
function leaves(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (Array.isArray(value)) return value.flatMap((item, index) => leaves(item, `${path}[${index}]`))
  return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
    leaves(item, path ? `${path}.${key}` : key),
  )
}

describe('copy', () => {
  const english = leaves(copy.en)
  const indonesian = leaves(copy.id)

  test('Indonesian has exactly the same strings as English', () => {
    expect(indonesian.map(([path]) => path)).toEqual(english.map(([path]) => path))
  })

  test('no string is empty', () => {
    expect([...english, ...indonesian].filter(([, text]) => text.trim() === '')).toEqual([])
  })

  test('lists match the sections that render them', () => {
    for (const language of [copy.en, copy.id]) {
      expect(language.features.main).toHaveLength(mainFeatures.length)
      expect(language.features.compact).toHaveLength(compactFeatures.length)
      expect(language.demo.steps).toHaveLength(demoScreens.length)
      expect(language.tech.layers).toHaveLength(techBadges.length)
      expect(language.how.steps).toHaveLength(4)
      expect(language.about.components).toHaveLength(devices.length)
      expect(language.faq.items).toHaveLength(6)
    }
  })

  test('never offers a sign-in, a live demo, or a dashboard link', () => {
    const everything = [...english, ...indonesian].map(([, text]) => text.toLowerCase())
    expect(everything.filter((text) => text.includes('live demo') || text.includes('see the features'))).toEqual([])
    expect(everything.filter((text) => text === 'sign in' || text === 'masuk')).toEqual([])
  })

  test('the demo subtitle only promises a test message', () => {
    expect(copy.en.demo.subtitle).toContain('test message')
    expect(copy.id.demo.subtitle).toContain('pesan uji')
  })
})

describe('screens', () => {
  test('every previewed screen has an entry, and every screen with sample values says so', () => {
    for (const { screen } of mainFeatures) expect(screenshots[screen]).toBeDefined()
    for (const screen of demoScreens) expect(screenshots[screen]).toBeDefined()
    expect(screenshots.dashboard.sampleData).toBe(true)
    expect(screenshots.login.sampleData).toBe(false)
  })
})

describe('repository links', () => {
  test('point at the public repository', () => {
    expect(publicRepositoryUrl(REPOSITORY_URL)).toBe('https://github.com/andyhap/JagaBox')
    expect(licenseUrl(REPOSITORY_URL)).toBe('https://github.com/andyhap/JagaBox/blob/main/LICENSE')
  })

  test('stay disabled while the repository URL is empty', () => {
    expect(publicRepositoryUrl('')).toBeUndefined()
    expect(licenseUrl('')).toBeUndefined()
  })

  test('accept only an https GitHub repository URL', () => {
    expect(publicRepositoryUrl(' https://github.com/owner/JagaBox/ ')).toBe('https://github.com/owner/JagaBox')
    expect(publicRepositoryUrl('http://github.com/owner/JagaBox')).toBeUndefined()
    expect(publicRepositoryUrl('https://example.com/owner/JagaBox')).toBeUndefined()
    expect(publicRepositoryUrl('javascript:alert(1)')).toBeUndefined()
  })

  test('the license link points at the LICENSE file on main', () => {
    expect(licenseUrl('https://github.com/owner/JagaBox')).toBe('https://github.com/owner/JagaBox/blob/main/LICENSE')
  })
})

describe('theme', () => {
  test('accepts only light and dark', () => {
    expect(isTheme('light')).toBe(true)
    expect(isTheme('dark')).toBe(true)
    expect(isTheme('sepia')).toBe(false)
    expect(isTheme(null)).toBe(false)
  })
})

describe('language', () => {
  test('accepts only the two languages', () => {
    expect(isLanguage('en')).toBe(true)
    expect(isLanguage('id')).toBe(true)
    expect(isLanguage('fr')).toBe(false)
    expect(isLanguage(null)).toBe(false)
  })
})
