import { createApp } from './app'
import { createPrismaClient } from './lib/db'
import { describeError } from './lib/errors'
import { readEmailFrom, readEnv, readEvidenceDir, readNotificationSecretKey, readResendApiKey } from './lib/env'
import { EvidenceStore } from './lib/evidence-store'
import { createResendMailer } from './lib/mailer'
import { SAFE_PIN_PURPOSE } from './lib/safe-pin'
import { createSecretBox } from './lib/secret-box'
import { createShutdown, type PendingTask } from './lib/shutdown'
import { createTelegramClient } from './lib/telegram'
import { accountRoutes } from './routes/accounts'
import { authRoutes } from './routes/auth'
import { deviceRoutes } from './routes/device'
import { deviceConnectionRoutes } from './routes/device-connection'
import { notificationRoutes } from './routes/notifications'
import { profileRoutes } from './routes/profile'
import { recoveryRoutes } from './routes/recovery'
import { smartSafeRoutes } from './routes/smartsafe'
import { deleteExpiredRecords } from './services/cleanup'
import { ConnectivityMonitor } from './services/device-telemetry'
import { EvidenceMonitor } from './services/evidence'
import { NotificationService } from './services/notifications'

const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000
const NOTIFICATION_WORKER_INTERVAL_MS = 5000
const CONNECTIVITY_SWEEP_INTERVAL_MS = 15_000

const { databaseUrl, host, port, secureCookies, trustedProxyIpHeader } = readEnv()
const mailer = createResendMailer(readResendApiKey(), readEmailFrom())
const secretKey = readNotificationSecretKey()
const secrets = createSecretBox(secretKey, 'telegram-bot-token')
// The same key, bound to another purpose, so neither sealed value opens as the other.
const pinSecrets = createSecretBox(secretKey, SAFE_PIN_PURPOSE)
// Creates the private photo directory and checks it before the API accepts any upload.
const evidence = await EvidenceStore.open(readEvidenceDir())

const db = createPrismaClient(databaseUrl)
const notifications = new NotificationService({ db, secrets, telegram: createTelegramClient(), evidence })
const connectivity = new ConnectivityMonitor({ db, notifications })
const evidenceMonitor = new EvidenceMonitor({ db, notifications })
const app = createApp()
  .use(authRoutes({ db, secureCookies, trustedProxyIpHeader }))
  .use(recoveryRoutes({ db, mailer, trustedProxyIpHeader }))
  .use(profileRoutes({ db }))
  .use(accountRoutes(db))
  .use(notificationRoutes({ db, notifications }))
  .use(deviceConnectionRoutes({ db, pinSecrets }))
  .use(deviceRoutes({ db, notifications, evidence, pinSecrets, trustedProxyIpHeader }))
  .use(smartSafeRoutes({ db, evidence }))
  .listen({ hostname: host, port })

console.log(`SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`)

// Passes of the timers below that are still running, so a shutdown can wait for them.
const backgroundTasks = new Set<PendingTask>()
const timers: ReturnType<typeof setInterval>[] = []
let stopping = false

function track(name: string, task: () => Promise<unknown>) {
  if (stopping) return
  const running: PendingTask = { name, done: task().finally(() => backgroundTasks.delete(running)) }
  backgroundTasks.add(running)
}

function every(ms: number, run: () => void) {
  timers.push(setInterval(run, ms))
}

function runCleanup() {
  track('cleanup', () =>
    deleteExpiredRecords(db, new Date(), evidence).catch((error: unknown) => {
      console.error(`Cleanup failed: ${describeError(error)}`)
    }),
  )
}

runCleanup()
every(CLEANUP_INTERVAL_MS, runCleanup)

// Sends queued Telegram messages, including ones left from before a restart.
function runNotificationWorker() {
  track('notification worker', () =>
    notifications.processDue().catch((error: unknown) => {
      console.error(`Notification worker failed: ${describeError(error)}`)
    }),
  )
}

runNotificationWorker()
every(NOTIFICATION_WORKER_INTERVAL_MS, runNotificationWorker)

// Marks boards Offline after 90 s without a heartbeat. It skips its first 90 s after a start.
function runConnectivitySweep() {
  track('connectivity sweep', () =>
    connectivity.sweep().catch((error: unknown) => {
      console.error(`Connectivity sweep failed: ${describeError(error)}`)
    }),
  )
}

every(CONNECTIVITY_SWEEP_INTERVAL_MS, runConnectivitySweep)

// Raises camera.upload_failed for photo alarms that got no photo within 60 s.
function runEvidenceSweep() {
  track('evidence sweep', () =>
    evidenceMonitor.sweep().catch((error: unknown) => {
      console.error(`Evidence sweep failed: ${describeError(error)}`)
    }),
  )
}

every(CONNECTIVITY_SWEEP_INTERVAL_MS, runEvidenceSweep)

const shutdown = createShutdown({
  stopServer: async (closeActiveConnections) => {
    await app.server?.stop(closeActiveConnections)
  },
  pendingTasks: () => [...backgroundTasks],
  disconnect: () => db.$disconnect(),
  exit: (code) => process.exit(code),
})

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    stopping = true
    for (const timer of timers) clearInterval(timer)
    notifications.stop()
    void shutdown(signal)
  })
}
