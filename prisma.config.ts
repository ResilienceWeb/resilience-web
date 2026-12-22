import nextEnv from '@next/env'
import { defineConfig } from 'prisma/config'

// Load .env the way Next does: plain dotenv leaves ${VAR} references in
// DATABASE_URL unexpanded, which Prisma rejects as an invalid port.
nextEnv.loadEnvConfig(process.cwd())

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // Not env(), which throws when it's unset: `prisma generate` runs on every
    // install, including Trigger.dev's build server, and never connects
    url: process.env.DATABASE_URL,
  },
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.ts',
  },
})
