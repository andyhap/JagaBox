import { describe, expect, test } from 'bun:test'
import type { TelegramSettings } from '../../../lib/api/endpoints'
import { categoryText, configState, failureReason, shortDeliveryTime } from './notificationLabels'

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
    expect(categoryText('motion.unexpected')).toEqual({
      label: 'Unexpected movement',
      triggerRule: 'Fixed MPU6050 alarm rule',
    })
    expect(categoryText('alarm.door_forced')).toEqual({ label: 'Safe forced open', triggerRule: 'Fixed alarm rule' })
    expect(categoryText('access.denied')).toEqual({
      label: 'Access denied (3 failed attempts)',
      triggerRule: 'Fixed access policy',
    })
    expect(categoryText('test').label).toBe('Test message')
    expect(categoryText('something.new').label).toBe('something.new')
  })

  test('explains a failure code in words, with a fallback', () => {
    expect(failureReason('chat_not_found')).toBe('The group chat ID was not found')
    expect(failureReason('a_new_code')).toBe('Delivery failed')
    expect(failureReason(null)).toBeUndefined()
  })

  test('the status pill follows the saved configuration', () => {
    expect(configState(telegram({ configured: false }))).toEqual({ label: 'Not configured', tone: 'neutral' })
    expect(configState(telegram({ token_readable: false }))).toEqual({ label: 'Token needed', tone: 'warning' })
    expect(configState(telegram({ enabled: false }))).toEqual({ label: 'Paused', tone: 'neutral' })
    expect(configState(telegram({}))).toEqual({ label: 'Active', tone: 'active' })
  })

  test('shows only the WIB time within a day, and the date as well after that', () => {
    const now = Date.parse('2026-11-07T10:00:00Z')
    expect(shortDeliveryTime('2026-11-07T07:32:00Z', now)).toBe('14:32')
    expect(shortDeliveryTime('2026-11-05T07:32:00Z', now)).toBe('5 Nov 14:32')
  })
})
