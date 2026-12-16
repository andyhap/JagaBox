import { afterAll, expect, test } from 'bun:test'
import { CONNECTION_TIMEOUT_MS, createPrismaClient } from './db'

// Accepts the TCP connection and never answers, like a connection that hangs on the way.
const silent = Bun.listen({
  hostname: '127.0.0.1',
  port: 0,
  socket: { data() {} },
})

afterAll(() => silent.stop(true))

test(
  'a connection that never answers fails after the timeout instead of hanging',
  async () => {
    const db = createPrismaClient(`postgresql://user:pass@127.0.0.1:${silent.port}/db`)
    const started = Date.now()
    // A PrismaPromise is lazy and not a plain Promise, so it is awaited here rather than in expect().
    const error = await db.$queryRaw`SELECT 1`.then(
      () => undefined,
      (reason: unknown) => reason,
    )
    expect(error).toBeInstanceOf(Error)
    const elapsed = Date.now() - started
    expect(elapsed).toBeGreaterThanOrEqual(CONNECTION_TIMEOUT_MS - 500)
    expect(elapsed).toBeLessThan(CONNECTION_TIMEOUT_MS + 3000)
    await db.$disconnect()
  },
  CONNECTION_TIMEOUT_MS + 5000,
)
