import { useSyncExternalStore } from 'react'
import { fetchDeviceConnection } from '../../../lib/api/endpoints'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { getSession } from '../../../lib/session'
import { POLL_INTERVAL_MS } from './deviceConnectionStatus'

// The one 15 s poll of GET /api/v1/settings/device-connection, shared by the app shell
// (sidebar card and header chip) and the Device Connection page (JB-012). It runs while at
// least one component is subscribed and the user is signed in, and stops when the last one
// unmounts, such as on sign-out. A failed request keeps the last answer.

export type DeviceConnectionState = {
  connection: DeviceConnection | null
  /** When `connection` was loaded (ms); 0 before the first answer. */
  loadedAt: number
  /** The last request's error, cleared by the next success. The last answer stays meanwhile. */
  error: unknown
}

const initialState: DeviceConnectionState = { connection: null, loadedAt: 0, error: null }

let state = initialState
const listeners = new Set<() => void>()
// Each load takes a new number; an answer for an older number is dropped, so an older
// answer never overwrites a newer one.
let generation = 0
let timer: ReturnType<typeof setTimeout> | undefined

function setState(next: DeviceConnectionState) {
  state = next
  for (const listener of listeners) listener()
}

function isActive() {
  return listeners.size > 0 && getSession().status === 'signed-in'
}

function schedule(current: number) {
  if (current === generation && isActive()) timer = setTimeout(load, POLL_INTERVAL_MS)
}

function load() {
  clearTimeout(timer)
  const current = ++generation
  if (!isActive()) return
  fetchDeviceConnection()
    .then((connection) => {
      if (current !== generation) return
      setState({ connection, loadedAt: Date.now(), error: null })
    })
    .catch((error: unknown) => {
      if (current !== generation) return
      setState({ ...state, error })
    })
    .finally(() => schedule(current))
}

function stop() {
  clearTimeout(timer)
  generation++
  // Nothing is kept for the next sign-in.
  state = initialState
}

/** Starts the poll with the first subscriber and stops it with the last. */
export function subscribeDeviceConnection(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) load()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) stop()
  }
}

export const getDeviceConnectionState = () => state

export function useDeviceConnection(): DeviceConnectionState {
  return useSyncExternalStore(subscribeDeviceConnection, getDeviceConnectionState)
}

/**
 * Loads again now, cancelling the request in flight, and polls on from there. Without any
 * answer yet the error is cleared first, so a retry shows the loading state again.
 */
export function reloadDeviceConnection() {
  if (!state.connection && state.error) setState({ ...state, error: null })
  load()
}

/**
 * Shows an answer the page already has (such as the Register response, or the saved PIN status)
 * at once, then loads the full state again. A request in flight is dropped, as it is older.
 */
export function applyDeviceConnection(next: DeviceConnection | ((current: DeviceConnection) => DeviceConnection)) {
  if (typeof next === 'function') {
    if (state.connection) setState({ ...state, connection: next(state.connection) })
  } else {
    setState({ connection: next, loadedAt: Date.now(), error: null })
  }
  load()
}
