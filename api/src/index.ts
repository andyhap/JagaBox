import { createApp } from './app'
import { readEnv } from './lib/env'

const { host, port } = readEnv()

const app = createApp().listen({ hostname: host, port })

console.log(`SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`)
