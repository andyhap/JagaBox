import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// The Prisma CLI does not read .env itself. Production sets the variable directly.
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` needs no database, so a missing URL only fails commands that connect.
  datasource: { url: process.env.DATABASE_URL ?? '' },
})
