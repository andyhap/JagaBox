import { describe, expect, test } from 'bun:test'
import type { TelegramSettings } from '../../../lib/api/endpoints'
import { translators } from '../../../lib/i18n/translate'
import { categoryText, configState, deliveryStatusLabel, failureReason, shortDeliveryTime } from './notificationLabels'

const { en, id } = translators

const telegram = (patch: Partial<TelegramSettings>): TelegramSettings => ({
  configured: true,
  enabled: true,
  token_readable: true,
  bot_token_hint: 'AbCd',
  bot_username: 'smartsafe_bot',
  chat_id: '-100123',
  updated_at: '2026-11-07T08:00:00.000Z',
  last_test: null,
  ...patch,
})

describe('notification labels', () => {
  test('names every category the API can return, and the test message', () => {
    expect(categoryText('motion.unexpected', en)).toEqual({
      label: 'Unexpected movement',
      triggerRule: 'Fixed MPU6050 alarm rule',
    })
    expect(categoryText('alarm.door_forced', en)).toEqual({ label: 'Safe forced open', triggerRule: 'Fixed alarm rule' })
    expect(categoryText('access.denied', en)).toEqual({
      label: 'Access denied (3 failed attempts)',
      triggerRule: 'Fixed access policy',
    })
    expect(categoryText('test', en).label).toBe('Test message')
    expect(categoryText('something.new', en).label).toBe('something.new')
  })

  test('explains a failure code in words, with a fallback', () => {
    expect(failureReason('chat_not_found', en)).toBe('The group chat ID was not found')
    expect(failureReason('a_new_code', en)).toBe('Delivery failed')
    expect(failureReason(null, en)).toBeUndefined()
  })

  test('the status pill follows the saved configuration', () => {
    expect(configState(telegram({ configured: false }), en)).toEqual({ label: 'Not configured', tone: 'neutral' })
    expect(configState(telegram({ token_readable: false }), en)).toEqual({ label: 'Token needed', tone: 'warning' })
    expect(configState(telegram({ enabled: false }), en)).toEqual({ label: 'Paused', tone: 'neutral' })
    expect(configState(telegram({}), en)).toEqual({ label: 'Active', tone: 'active' })
  })

  test('shows only the WIB time within a day, and the date as well after that', () => {
    const now = Date.parse('2026-11-07T10:00:00Z')
    expect(shortDeliveryTime('2026-11-07T07:32:00Z', now)).toBe('14:32')
    expect(shortDeliveryTime('2026-11-05T07:32:00Z', now)).toBe('5 Nov 14:32')
  })

  test('uses Indonesian month names in Indonesian', () => {
    expect(shortDeliveryTime('2026-10-05T07:32:00Z', Date.parse('2026-11-07T10:00:00Z'), 'id')).toBe('5 Okt 14:32')
  })

  test('words every label in Indonesian', () => {
    expect(categoryText('alarm.door_forced', id)).toEqual({
      label: 'Brankas dibuka paksa',
      triggerRule: 'Aturan alarm tetap',
    })
    expect(categoryText('test', id)).toEqual({ label: 'Pesan uji', triggerRule: '' })
    expect(categoryText('something.new', id).label).toBe('something.new')
    expect(failureReason('chat_not_found', id)).toBe('Chat ID grup tidak ditemukan')
    expect(failureReason('a_new_code', id)).toBe('Pengiriman gagal')
    expect(configState(telegram({ enabled: false }), id)).toEqual({ label: 'Dijeda', tone: 'neutral' })
    expect(deliveryStatusLabel('delivered', id)).toBe('Sampai')
    expect(deliveryStatusLabel('delivered', en)).toBe('Delivered')
  })
})
