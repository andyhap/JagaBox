import { describe, expect, test } from 'bun:test'
import { translators } from '../../lib/i18n/translate'
import { demoEvidence, triggerLabels, uploadStatusLabels } from './demoData'
import {
  defaultEvidenceFilters,
  filterEvidence,
  isDefaultEvidenceFilters,
  summarizeEvidence,
} from './evidenceFilters'
import type { EvidenceFilters } from './evidenceFilters'

const now = Date.parse('2026-10-27T12:00:00+07:00')
const { en, id } = translators
const ids = (filters: Partial<EvidenceFilters>, t = en, at = now) =>
  filterEvidence(demoEvidence, { ...defaultEvidenceFilters, ...filters }, at, t).map((item) => item.id)

describe('filterEvidence', () => {
  test('default filters keep every sample item in gallery order', () => {
    expect(ids({})).toEqual(['EV-0268', 'EV-0269', 'EV-0270', 'EV-0265', 'EV-0262', 'EV-0257'])
  })

  test('search matches ID, title, summary, or related event', () => {
    expect(ids({ query: 'ev-0270' })).toEqual(['EV-0270'])
    expect(ids({ query: 'door' })).toEqual(['EV-0269', 'EV-0265'])
    expect(ids({ query: 'motion warning' })).toEqual(['EV-0262'])
    expect(ids({ query: 'no such evidence' })).toEqual([])
  })

  test('search matches the texts as shown in Indonesian, and the ID in either language', () => {
    expect(ids({ query: 'ev-0270' }, id)).toEqual(['EV-0270'])
    expect(ids({ query: 'Pintu' }, id)).toEqual(['EV-0269', 'EV-0265'])
    expect(ids({ query: 'peringatan gerakan' }, id)).toEqual(['EV-0262'])
    expect(ids({ query: 'door' }, id)).toEqual([])
  })

  test('trigger and upload status filters compare codes in either language', () => {
    for (const t of [en, id]) {
      expect(ids({ trigger: 'movement', status: 'uploaded' }, t)).toEqual(['EV-0268', 'EV-0262'])
      expect(ids({ status: 'failed' }, t)).toEqual(['EV-0257'])
    }
  })

  test('date range excludes older items', () => {
    const lastDay = Date.parse('2026-10-15T12:00:00+07:00')
    expect(ids({ range: 'last-24h' }, en, lastDay)).toEqual([
      'EV-0268',
      'EV-0269',
      'EV-0270',
      'EV-0265',
      'EV-0262',
      'EV-0257',
    ])

    const later = Date.parse('2026-10-15T20:30:00+07:00')
    expect(ids({ range: 'last-24h' }, en, later)).toEqual(['EV-0268', 'EV-0269', 'EV-0270', 'EV-0265'])
  })
})

describe('labels', () => {
  test('trigger and upload status labels read in both languages', () => {
    expect(en(triggerLabels.door)).toBe('Reed switch change')
    expect(id(triggerLabels.door)).toBe('Perubahan reed switch')
    expect(en(uploadStatusLabels.pending)).toBe('Pending')
    expect(id(uploadStatusLabels.pending)).toBe('Tertunda')
  })
})

describe('summarizeEvidence', () => {
  test('counts items, linked events, and pending uploads from the data', () => {
    expect(summarizeEvidence(demoEvidence)).toEqual({ total: 6, linked: 5, pending: 1 })
  })
})

describe('isDefaultEvidenceFilters', () => {
  test('detects changes from the defaults', () => {
    expect(isDefaultEvidenceFilters(defaultEvidenceFilters)).toBe(true)
    expect(isDefaultEvidenceFilters({ ...defaultEvidenceFilters, query: 'x' })).toBe(false)
  })
})
