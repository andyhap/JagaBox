import { createApp } from './app'
import { createPrismaClient } from './lib/db'
import { describeError } from './lib/errors'
import { readEmailFrom, readEnv, readEvidenceDir, readNotificationSecretKey, readResendApiKey } from './lib/env'
import { EvidenceStore } from './lib/evidence-store'
import { createResendMailer } from './lib/mailer'
import { SAFE_PIN_PURPOSE } from './lib/safe-pin'
import { createSecretBox } from './lib/secret-box'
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

function runCleanup() {
  deleteExpiredRecords(db, new Date(), evidence).catch((error: unknown) => {
    console.error(`Cleanup failed: ${describeError(error)}`)
  })
}

runCleanup()
setInterval(runCleanup, CLEANUP_INTERVAL_MS)

// Sends queued Telegram messages, including ones left from before a restart.
function runNotificationWorker() {
  notifications.processDue().catch((error: unknown) => {
    console.error(`Notification worker failed: ${describeError(error)}`)
  })
}

runNotificationWorker()
setInterval(runNotificationWorker, NOTIFICATION_WORKER_INTERVAL_MS)

// Marks boards Offline after 90 s without a heartbeat. It skips its first 90 s after a start.
function runConnectivitySweep() {
  connectivity.sweep().catch((error: unknown) => {
    console.error(`Connectivity sweep failed: ${describeError(error)}`)
  })
}

setInterval(runConnectivitySweep, CONNECTIVITY_SWEEP_INTERVAL_MS)

// Raises camera.upload_failed for photo alarms that got no photo within 60 s.
function runEvidenceSweep() {
  evidenceMonitor.sweep().catch((error: unknown) => {
    console.error(`Evidence sweep failed: ${describeError(error)}`)
  })
}

setInterval(runEvidenceSweep, CONNECTIVITY_SWEEP_INTERVAL_MS)
