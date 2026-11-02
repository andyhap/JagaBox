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
