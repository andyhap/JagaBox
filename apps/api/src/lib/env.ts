import { isAbsolute, resolve } from 'node:path'

export type Env = {
  databaseUrl: string
  host: string
  port: number
  secureCookies: boolean
  trustedProxyIpHeader?: string
}

/** Read separately so the CLI, which sends no email, does not need this key. */
export function readResendApiKey(source: Record<string, string | undefined> = process.env): string {
  const key = source.RESEND_API_KEY?.trim()
  if (!key || key === 'your-resend-api-key-here') throw new Error('RESEND_API_KEY is required. See apps/api/.env.example.')
  return key
}

const EMAIL_FROM_PLACEHOLDER = 'SmartSafe <no-reply@your-domain.example>'
// `addr@domain` or `Name <addr@domain>`.
const EMAIL_FROM_PATTERN = /^(?:[^<>@\r\n]+ <[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/

/**
 * The sender of recovery email, on a domain verified in Resend. Required, with no default,
 * so a self-hosted API never sends from someone else's domain.
 */
export function readEmailFrom(source: Record<string, string | undefined> = process.env): string {
  const value = source.EMAIL_FROM?.trim()
  if (!value || value === EMAIL_FROM_PLACEHOLDER) throw new Error('EMAIL_FROM is required. See apps/api/.env.example.')
  if (!EMAIL_FROM_PATTERN.test(value)) {
    throw new Error('EMAIL_FROM must be an address or "Name <address>". See apps/api/.env.example.')
  }
  return value
}

const NOTIFICATION_KEY_PLACEHOLDER = 'your-notification-secret-key-here'

/**
 * The key that encrypts the Telegram Bot Token in the database: 32 random bytes in
 * base64. Read separately so the CLI, which sends no notification, does not need it.
 */
export function readNotificationSecretKey(source: Record<string, string | undefined> = process.env): Uint8Array {
  const value = source.NOTIFICATION_SECRET_KEY?.trim()
  if (!value || value === NOTIFICATION_KEY_PLACEHOLDER) {
    throw new Error('NOTIFICATION_SECRET_KEY is required. See apps/api/.env.example.')
  }
  const key = /^[A-Za-z0-9+/]{43}=$/.test(value) ? Buffer.from(value, 'base64') : undefined
  if (key?.length !== 32) {
    throw new Error('NOTIFICATION_SECRET_KEY must be 32 random bytes in base64. See apps/api/.env.example.')
  }
  return key
}

const EVIDENCE_DIR_PLACEHOLDER = '/absolute/path/to/private/evidence'

/**
 * The private directory for alarm photos. Required and absolute, with no
 * default, so photos never land in the working directory by accident. Read separately so
 * the CLI and scripts, which store no photos, do not need it.
 */
export function readEvidenceDir(source: Record<string, string | undefined> = process.env): string {
  const value = source.EVIDENCE_DIR?.trim()
  if (!value || value === EVIDENCE_DIR_PLACEHOLDER) {
    throw new Error('EVIDENCE_DIR is required. See apps/api/.env.example.')
  }
  if (!isAbsolute(value)) throw new Error('EVIDENCE_DIR must be an absolute path. See apps/api/.env.example.')
  return resolve(value)
}

// Messages never include the values, because the database URL holds a password.
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const databaseUrl = source.DATABASE_URL?.trim()
  if (!databaseUrl) throw new Error('DATABASE_URL is required. See apps/api/.env.example.')
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) throw new Error('DATABASE_URL must be a PostgreSQL URL.')

  const port = Number(source.PORT ?? 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a whole number from 1 to 65535.')
  }

  const trustedProxyIpHeader = source.TRUSTED_PROXY_IP_HEADER?.trim() || undefined

  return {
    databaseUrl,
    host: source.HOST?.trim() || '127.0.0.1',
    port,
    // Only an explicit development setting turns this off, so a forgotten value stays safe.
    secureCookies: source.NODE_ENV !== 'development',
    ...(trustedProxyIpHeader && { trustedProxyIpHeader }),
  }
}
