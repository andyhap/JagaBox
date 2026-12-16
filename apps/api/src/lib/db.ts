import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

// pg waits for a new connection without limit by default. A connection attempt that hangs
// would then hold its query, and a shutdown waiting for it, forever; this makes it an error.
export const CONNECTION_TIMEOUT_MS = 5000

export function createPrismaClient(databaseUrl: string) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS }),
  })
}
