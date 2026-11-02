import { createApp } from './app'
import { createPrismaClient } from './lib/db'
import { readEnv } from './lib/env'
import { authRoutes } from './routes/auth'

const { databaseUrl, host, port, secureCookies, trustedProxyIpHeader } = readEnv()

const db = createPrismaClient(databaseUrl)
const app = createApp()
  .use(authRoutes({ db, secureCookies, trustedProxyIpHeader }))
  .listen({ hostname: host, port })

console.log(`SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`)
