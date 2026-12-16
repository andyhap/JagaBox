import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

// A cap in case an entrance animation never reports that it finished.
const MAX_ENTRANCE_WAIT_MS = 2500

/**
 * True once `ready` holds, the element is within 200px of the viewport, the page's entrance
 * animations have finished, and the browser is idle. Heavy panels wait for it so they do not
 * compete with the first paint on slow phones.
 */
export function useWhenSettled(ref: RefObject<Element | null>, ready: boolean): boolean {
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!ready || settled || !element) return
    let cancelled = false
    let cancelIdle = () => {}
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void entranceFinished().then(() => {
          if (!cancelled) cancelIdle = whenIdle(() => setSettled(true))
        })
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(element)
    return () => {
      cancelled = true
      observer.disconnect()
      cancelIdle()
    }
  }, [ref, ready, settled])

  return settled
}

function entranceFinished(): Promise<unknown> {
  const finite = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
  return Promise.race([
    Promise.allSettled(finite.map((animation) => animation.finished)),
    new Promise((resolve) => setTimeout(resolve, MAX_ENTRANCE_WAIT_MS)),
  ])
}

// Safari has no requestIdleCallback.
function whenIdle(callback: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const handle = window.requestIdleCallback(callback, { timeout: 1500 })
    return () => window.cancelIdleCallback(handle)
  }
  const handle = setTimeout(callback, 200)
  return () => clearTimeout(handle)
}
