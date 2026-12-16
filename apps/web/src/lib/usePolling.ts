import { useCallback, useEffect, useEffectEvent, useState } from 'react'

// Live pages poll every 15 s (device-communication.md, section 7). A failed request keeps the
// last answer and shows the error next to it; an answer for older inputs is dropped.

export const LIVE_POLL_MS = 15_000

export type PollState<T> = {
  data: T | null
  /** The key `data` was loaded for; differs from the current key while the next answer loads. */
  dataKey: string | null
  /** The last request's error, cleared by the next success. */
  error: unknown
  /** True until the first answer for the current inputs arrives. */
  loading: boolean
  /** Loads again now and polls on from there. */
  reload: () => void
}

/**
 * Loads with `load` now and every `intervalMs` while mounted. `key` names the inputs: when it
 * changes, the request starts again at once (filters, page). `intervalMs` 0 loads only once per key.
 */
export function usePolling<T>(load: () => Promise<T>, key: string, intervalMs = LIVE_POLL_MS): PollState<T> {
  const [state, setState] = useState<{ key: string; data: T | null; dataKey: string | null; error: unknown }>({
    key,
    data: null,
    dataKey: null,
    error: null,
  })
  // Bumped by reload() to start the loop again at once.
  const [round, setRound] = useState(0)
  const request = useEffectEvent(load)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = () => {
      request()
        .then((data) => {
          if (!cancelled) setState({ key, data, dataKey: key, error: null })
        })
        .catch((error: unknown) => {
          if (!cancelled) setState((previous) => ({ ...previous, key, error }))
        })
        .finally(() => {
          if (!cancelled && intervalMs > 0) timer = setTimeout(tick, intervalMs)
        })
    }
    tick()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key, intervalMs, round])

  const reload = useCallback(() => setRound((value) => value + 1), [])
  const fresh = state.key === key
  return {
    data: state.data,
    dataKey: state.dataKey,
    error: fresh ? state.error : null,
    loading: !fresh || (state.data === null && state.error === null),
    reload,
  }
}

/** The browser time, refreshed every `intervalMs`, for "12s ago" texts. */
export function useNow(intervalMs = LIVE_POLL_MS): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
