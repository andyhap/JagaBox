import { describe, expect, test } from 'bun:test'
import { createShutdown, type ShutdownSteps } from './shutdown'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => (resolve = r))
  return { promise, resolve }
}

function setup(overrides: Partial<ShutdownSteps> = {}) {
  const calls: string[] = []
  const exited = deferred()
  const exitCodes: number[] = []
  const steps: ShutdownSteps = {
    stopServer: async (force) => {
      calls.push(`stop:${force}`)
    },
    pendingTasks: () => [],
    disconnect: async () => {
      calls.push('disconnect')
    },
    exit: (code) => {
      calls.push(`exit:${code}`)
      exitCodes.push(code)
      exited.resolve()
    },
    log: () => {},
    ...overrides,
  }
  return { steps, calls, exitCodes, exited: exited.promise }
}

describe('createShutdown', () => {
  test('stops the server gracefully, disconnects, then exits 0', async () => {
    const { steps, calls } = setup()
    await createShutdown(steps)('SIGTERM')
    expect(calls).toEqual(['stop:false', 'disconnect', 'exit:0'])
  })

  test('waits for running background work before disconnecting', async () => {
    const work = deferred()
    const { steps, calls } = setup({ pendingTasks: () => [{ name: 'worker', done: work.promise.then(() => calls.push('work done')) }] })
    const done = createShutdown(steps)('SIGTERM')
    await Bun.sleep(10)
    expect(calls).toEqual(['stop:false'])
    work.resolve()
    await done
    expect(calls).toEqual(['stop:false', 'work done', 'disconnect', 'exit:0'])
  })

  test('closes open connections when requests outlast the drain time', async () => {
    const { steps, calls } = setup({
      stopServer: (force) => {
        calls.push(`stop:${force}`)
        return force ? Promise.resolve() : new Promise(() => {})
      },
    })
    await createShutdown(steps, { drainMs: 20 })('SIGTERM')
    expect(calls).toEqual(['stop:false', 'stop:true', 'disconnect', 'exit:0'])
  })

  test('does not wait for background work past the drain time, and names it', async () => {
    const logs: string[] = []
    const { steps, calls } = setup({
      pendingTasks: () => [{ name: 'notification worker', done: new Promise(() => {}) }],
      log: (message) => logs.push(message),
    })
    await createShutdown(steps, { drainMs: 20 })('SIGTERM')
    expect(calls).toEqual(['stop:false', 'disconnect', 'exit:0'])
    expect(logs).toContain('Background work still running at the deadline (notification worker), stopping without it')
  })

  test('exits 1 when disconnecting fails', async () => {
    const { steps, exitCodes } = setup({
      disconnect: () => Promise.reject(new Error('gone')),
    })
    await createShutdown(steps)('SIGTERM')
    expect(exitCodes).toEqual([1])
  })

  test('exits 1 at the hard limit when a step hangs', async () => {
    const { steps, exitCodes, exited } = setup({ disconnect: () => new Promise(() => {}) })
    void createShutdown(steps, { drainMs: 10, hardLimitMs: 30 })('SIGTERM')
    await exited
    expect(exitCodes).toEqual([1])
  })

  test('a second signal exits at once', async () => {
    const work = deferred()
    const { steps, exitCodes } = setup({ pendingTasks: () => [{ name: 'worker', done: work.promise }] })
    const shutdown = createShutdown(steps)
    const first = shutdown('SIGTERM')
    await shutdown('SIGINT')
    expect(exitCodes).toEqual([1])
    work.resolve()
    await first
  })
})
