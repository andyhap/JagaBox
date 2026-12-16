// Graceful stop for SIGTERM (podman stop, systemctl restart) and SIGINT (Ctrl+C).
// In the container the API runs as PID 1, and the kernel ignores a signal that PID 1 has
// no handler for, so without this Podman waits out StopTimeout (10 s) and sends SIGKILL.

export interface ShutdownSteps {
  // Stops accepting connections. false: wait for in-flight requests; true: drop them.
  stopServer: (closeActiveConnections: boolean) => Promise<void>
  // Background work still running (worker passes, sweeps), by name for the log.
  pendingTasks: () => PendingTask[]
  disconnect: () => Promise<void>
  exit: (code: number) => void
  log?: (message: string) => void
}

export interface PendingTask {
  name: string
  done: Promise<unknown>
}

export interface ShutdownOptions {
  // How long requests and background work may take to finish. Keep it under Podman's
  // StopTimeout (10 s) so the database connections still close before SIGKILL.
  drainMs?: number
  // Exits with code 1 if the steps hang past this.
  hardLimitMs?: number
}

const DEFAULT_DRAIN_MS = 6000
const DEFAULT_HARD_LIMIT_MS = 9000

const TIMED_OUT = Symbol('timed out')

function within<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMED_OUT), Math.max(0, ms))
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

// Returns the handler; a second signal during shutdown exits at once with code 1.
export function createShutdown(steps: ShutdownSteps, options: ShutdownOptions = {}) {
  const drainMs = options.drainMs ?? DEFAULT_DRAIN_MS
  const hardLimitMs = options.hardLimitMs ?? DEFAULT_HARD_LIMIT_MS
  const log = steps.log ?? ((message: string) => console.log(message))
  let started = false

  return async function shutdown(signal: string): Promise<void> {
    if (started) {
      log(`Received ${signal} again, exiting now`)
      steps.exit(1)
      return
    }
    started = true
    log(`Received ${signal}, shutting down`)

    const hardLimit = setTimeout(() => {
      log('Shutdown took too long, exiting')
      steps.exit(1)
    }, hardLimitMs)
    hardLimit.unref?.()

    const deadline = Date.now() + drainMs
    let code = 0
    try {
      if ((await within(steps.stopServer(false), drainMs)) === TIMED_OUT) {
        log('Requests still running at the deadline, closing their connections')
        await steps.stopServer(true)
      }
      const pending = steps.pendingTasks()
      const settled = Promise.allSettled(pending.map((task) => task.done))
      if (pending.length > 0 && (await within(settled, deadline - Date.now())) === TIMED_OUT) {
        const names = steps.pendingTasks().map((task) => task.name)
        log(`Background work still running at the deadline (${names.join(', ')}), stopping without it`)
      }
    } catch (error) {
      code = 1
      log(`Shutdown step failed: ${error instanceof Error ? error.message : String(error)}`)
    }

    try {
      await steps.disconnect()
    } catch (error) {
      code = 1
      log(`Database disconnect failed: ${error instanceof Error ? error.message : String(error)}`)
    }

    clearTimeout(hardLimit)
    steps.exit(code)
  }
}
