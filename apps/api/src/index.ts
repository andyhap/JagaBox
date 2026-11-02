import { createApp } from './app'
import { createPrismaClient } from './lib/db'
import { readEnv, readResendApiKey } from './lib/env'
import { createResendMailer } from './lib/mailer'
import { accountRoutes } from './routes/accounts'
import { authRoutes } from './routes/auth'
import { profileRoutes } from './routes/profile'
import { recoveryRoutes } from './routes/recovery'
import { deleteExpiredRecords } from './services/cleanup'

const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000

const { databaseUrl, host, port, secureCookies, trustedProxyIpHeader } = readEnv()
const mailer = createResendMailer(readResendApiKey())

const db = createPrismaClient(databaseUrl)
const app = createApp()
  .use(authRoutes({ db, secureCookies, trustedProxyIpHeader }))
  .use(recoveryRoutes({ db, mailer, trustedProxyIpHeader }))
  .use(profileRoutes({ db }))
  .use(accountRoutes(db))
  .listen({ hostname: host, port })

console.log(`SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`)

function runCleanup() {
  deleteExpiredRecords(db).catch((error: unknown) => {
    console.error(`Cleanup failed: ${error instanceof Error ? error.name : typeof error}`)
  })
}

runCleanup()
setInterval(runCleanup, CLEANUP_INTERVAL_MS)
