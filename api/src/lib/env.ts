export type Env = {
  databaseUrl: string
  host: string
  port: number
}

// Messages never include the values, because the database URL holds a password.
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const databaseUrl = source.DATABASE_URL?.trim()
  if (!databaseUrl) throw new Error('DATABASE_URL is required. See api/.env.example.')
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) throw new Error('DATABASE_URL must be a PostgreSQL URL.')

  const port = Number(source.PORT ?? 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a whole number from 1 to 65535.')
  }

  return { databaseUrl, host: source.HOST?.trim() || '127.0.0.1', port }
}
