const SWEEP_THRESHOLD = 10_000

// Counts live in this process, which fits the one API process on the VPS.
// A restart clears them.
export class AttemptLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>()

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Counts one attempt. Returns the seconds to wait when the limit is already reached. */
  take(key: string): number | undefined {
    const now = this.now()
    const window = this.windows.get(key)

    if (!window || window.resetAt <= now) {
      if (this.windows.size >= SWEEP_THRESHOLD) this.sweep(now)
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs })
      return undefined
    }

    if (window.count >= this.limit) return Math.ceil((window.resetAt - now) / 1000)
    window.count += 1
    return undefined
  }

  refund(key: string): void {
    const window = this.windows.get(key)
    if (window && window.count > 0) window.count -= 1
  }

  private sweep(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key)
    }
  }
}
