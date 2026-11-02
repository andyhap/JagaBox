import { createApp } from './app'
import { createPrismaClient } from './lib/db'
import { readEnv } from './lib/env'
import { accountRoutes } from './routes/accounts'
import { authRoutes } from './routes/auth'
import { profileRoutes } from './routes/profile'

const { databaseUrl, host, port, secureCookies, trustedProxyIpHeader } = readEnv()

const db = createPrismaClient(databaseUrl)
const app = createApp()
  .use(authRoutes({ db, secureCookies, trustedProxyIpHeader }))
  .use(profileRoutes({ db }))
  .use(accountRoutes(db))
  .listen({ hostname: host, port })

console.log(`SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`)
