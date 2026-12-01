import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, mock, spyOn, test } from 'bun:test'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { signIn, signOut } from '../../../lib/session'
import { POLL_INTERVAL_MS } from './deviceConnectionStatus'
import {
  applyDeviceConnection,
  getDeviceConnectionState,
  reloadDeviceConnection,
  subscribeDeviceConnection,
} from './deviceConnectionStore'

const diagnostics = {
  last_telemetry_at: null,
  sensors_reporting: null,
  device_clock_synced: null,
  last_photo_at: null,
  last_photo_failed_at: null,
  pin_in_sync: null,
}

const answer = (deviceId: string): DeviceConnection => ({
  smart_safe: {
    device_id: deviceId,
    name: 'SmartSafe',
    registration_status: 'active',
    registered_at: '2026-11-30T08:00:00.000Z',
    last_sync_at: null,
  },
  components: [],
  diagnostics,
})

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

const DEVICE_CONNECTION_URL = '/api/v1/settings/device-connection'

// Requests to the device connection route wait here until a test answers them, in any order.
type Pending = { resolve: (response: Response) => void; reject: (error: unknown) => void }
let pending: Pending[] = []

const fetchMock = mock<typeof fetch>()
let restoreFetch: () => void

const flush = () => new Promise((resolve) => setImmediate(resolve))
const deviceRequests = () => fetchMock.mock.calls.filter(([url]) => url === DEVICE_CONNECTION_URL).length

async function answerWith(index: number, body: DeviceConnection) {
  pending[index].resolve(json(200, body))
  await flush()
}

let unsubscribers: (() => void)[] = []
const subscribe = () => {
  const unsubscribe = subscribeDeviceConnection(() => {})
  unsubscribers.push(unsubscribe)
  return unsubscribe
}

beforeAll(async () => {
  const spy = spyOn(globalThis, 'fetch').mockImplementation(fetchMock as unknown as typeof fetch)
  restoreFetch = () => spy.mockRestore()
  fetchMock.mockResolvedValue(
    json(200, {
      user: { id: '1', name: 'Member', email: 'member@example.com', role: 'member' },
      must_change_password: false,
      session: { expires_at: '2026-11-09T00:00:00Z' },
      csrf_token: 'csrf-value',
    }),
  )
  await signIn({ email: 'a@b.co', password: 'x', remember_me: false })
})

afterAll(() => restoreFetch())

beforeEach(() => {
  jest.useFakeTimers()
  pending = []
  fetchMock.mockReset()
  fetchMock.mockImplementation(
    (url) =>
      new Promise<Response>((resolve, reject) => {
        if (url === DEVICE_CONNECTION_URL) pending.push({ resolve, reject })
        else resolve(new Response(null, { status: 204 }))
      }),
  )
})

afterEach(() => {
  for (const unsubscribe of unsubscribers) unsubscribe()
  unsubscribers = []
  jest.useRealTimers()
})

describe('device connection store', () => {
  test('the first subscriber starts one shared poll; more subscribers add no request', async () => {
    subscribe()
    subscribe()
    expect(deviceRequests()).toBe(1)

    await answerWith(0, answer('JB-SAFE-0001'))
    expect(getDeviceConnectionState()).toMatchObject({ connection: answer('JB-SAFE-0001'), error: null })

    jest.advanceTimersByTime(POLL_INTERVAL_MS - 1)
    expect(deviceRequests()).toBe(1)
    jest.advanceTimersByTime(1)
    expect(deviceRequests()).toBe(2)
  })

  test('a change reaches subscribers within one polling interval', async () => {
    const seen: (string | undefined)[] = []
    unsubscribers.push(
      subscribeDeviceConnection(() => seen.push(getDeviceConnectionState().connection?.smart_safe?.device_id)),
    )
    await answerWith(0, answer('first'))
    jest.advanceTimersByTime(POLL_INTERVAL_MS)
    await answerWith(1, answer('second'))
    expect(seen).toEqual(['first', 'second'])
  })

  test('a failed poll keeps the last answer and records the error', async () => {
    subscribe()
    await answerWith(0, answer('JB-SAFE-0001'))
    const { loadedAt } = getDeviceConnectionState()

    jest.advanceTimersByTime(POLL_INTERVAL_MS)
    pending[1].reject(new TypeError('Failed to fetch'))
    await flush()

    const state = getDeviceConnectionState()
    expect(state.connection).toEqual(answer('JB-SAFE-0001'))
    expect(state.loadedAt).toBe(loadedAt)
    expect(state.error).toMatchObject({ code: 'network_error' })

    // It keeps polling, and the next success clears the error.
    jest.advanceTimersByTime(POLL_INTERVAL_MS)
    await answerWith(2, answer('JB-SAFE-0001'))
    expect(getDeviceConnectionState().error).toBeNull()
  })

  test('an older answer never overwrites a newer one', async () => {
    subscribe()
    reloadDeviceConnection()
    expect(deviceRequests()).toBe(2)

    await answerWith(1, answer('newer'))
    await answerWith(0, answer('older'))
    expect(getDeviceConnectionState().connection?.smart_safe?.device_id).toBe('newer')
  })

  test('an applied answer shows at once, drops the request in flight, and reloads', async () => {
    subscribe()
    applyDeviceConnection(answer('registered'))
    expect(getDeviceConnectionState().connection?.smart_safe?.device_id).toBe('registered')
    expect(deviceRequests()).toBe(2)

    await answerWith(0, answer('stale'))
    expect(getDeviceConnectionState().connection?.smart_safe?.device_id).toBe('registered')

    applyDeviceConnection((current) => ({ ...current, safe_pin: { status: 'pending', set_at: null, applied_at: null } }))
    expect(getDeviceConnectionState().connection?.safe_pin?.status).toBe('pending')
    expect(deviceRequests()).toBe(3)
  })

  test('a retry before any answer clears the first-load error', async () => {
    subscribe()
    pending[0].reject(new TypeError('Failed to fetch'))
    await flush()
    expect(getDeviceConnectionState().error).not.toBeNull()

    reloadDeviceConnection()
    expect(getDeviceConnectionState().error).toBeNull()
    expect(deviceRequests()).toBe(2)
  })

  test('the last unsubscribe stops polling, drops the answer in flight, and forgets the data', async () => {
    const first = subscribe()
    const second = subscribe()
    await answerWith(0, answer('JB-SAFE-0001'))

    first()
    jest.advanceTimersByTime(POLL_INTERVAL_MS)
    expect(deviceRequests()).toBe(2)

    second()
    await answerWith(1, answer('late'))
    expect(getDeviceConnectionState()).toEqual({ connection: null, loadedAt: 0, error: null })

    jest.advanceTimersByTime(POLL_INTERVAL_MS * 3)
    expect(deviceRequests()).toBe(2)
  })

  test('sends nothing while signed out', async () => {
    jest.useRealTimers()
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }))
    await signOut()
    jest.useFakeTimers()

    fetchMock.mockClear()
    subscribe()
    reloadDeviceConnection()
    jest.advanceTimersByTime(POLL_INTERVAL_MS * 2)
    expect(deviceRequests()).toBe(0)
  })
})
