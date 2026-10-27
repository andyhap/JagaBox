import { describe, expect, test } from 'bun:test'
import { demoEvidence } from './demoData'
import {
  defaultEvidenceFilters,
  filterEvidence,
  isDefaultEvidenceFilters,
  summarizeEvidence,
} from './evidenceFilters'

const now = Date.parse('2026-10-27T12:00:00+07:00')
const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('filterEvidence', () => {
  test('default filters keep every sample item in gallery order', () => {
    expect(ids(filterEvidence(demoEvidence, defaultEvidenceFilters, now))).toEqual([
      'EV-0268',
      'EV-0269',
      'EV-0270',
      'EV-0265',
      'EV-0262',
      'EV-0257',
    ])
  })

  test('search matches ID, title, summary, or related event', () => {
    const search = (query: string) =>
      ids(filterEvidence(demoEvidence, { ...defaultEvidenceFilters, query }, now))

    expect(search('ev-0270')).toEqual(['EV-0270'])
    expect(search('door')).toEqual(['EV-0269', 'EV-0265'])
    expect(search('motion warning')).toEqual(['EV-0262'])
    expect(search('no such evidence')).toEqual([])
  })

  test('trigger and upload status filters combine', () => {
    const result = filterEvidence(
      demoEvidence,
      { ...defaultEvidenceFilters, trigger: 'movement', status: 'uploaded' },
      now,
    )
    expect(ids(result)).toEqual(['EV-0268', 'EV-0262'])
    expect(ids(filterEvidence(demoEvidence, { ...defaultEvidenceFilters, status: 'failed' }, now))).toEqual([
      'EV-0257',
    ])
  })

  test('date range excludes older items', () => {
    const lastDay = Date.parse('2026-10-15T12:00:00+07:00')
    const result = filterEvidence(demoEvidence, { ...defaultEvidenceFilters, range: 'last-24h' }, lastDay)
    expect(ids(result)).toEqual(['EV-0268', 'EV-0269', 'EV-0270', 'EV-0265', 'EV-0262', 'EV-0257'])

    const later = Date.parse('2026-10-15T20:30:00+07:00')
    const recent = filterEvidence(demoEvidence, { ...defaultEvidenceFilters, range: 'last-24h' }, later)
    expect(ids(recent)).toEqual(['EV-0268', 'EV-0269', 'EV-0270', 'EV-0265'])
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
