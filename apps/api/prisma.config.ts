import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// The Prisma CLI does not read .env itself. Production sets the variable directly.
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // The CLI connects as the migration role; the running API uses DATABASE_URL instead.
  // `prisma generate` needs no database, so a missing URL only fails commands that connect.
  // `migrate dev` replays migrations in a shadow database. The migration role cannot create
  // one, so development points it at an empty database prepared for that purpose.
  datasource: {
    url: process.env.MIGRATION_DATABASE_URL ?? '',
    ...(process.env.SHADOW_DATABASE_URL && { shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL }),
  },
})
