import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { env } from "../config/env";
import { PrismaClient } from "../generated/prisma/client";

type GlobalWithPrisma = typeof globalThis & {
  __ruralConnectPrisma?: PrismaClient;
  __ruralConnectPgPool?: Pool;
};

const globalForPrisma = globalThis as GlobalWithPrisma;

function createPrismaClient(): PrismaClient {
  if (!env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not configured. Copy backend/.env.example to backend/.env and enter your Supabase Session Pooler URL.",
    );
  }

  // Reuse a single pg.Pool instance in both development and production
  // so disconnectPrisma() can always close it cleanly and avoid duplicates.
  const pool =
    globalForPrisma.__ruralConnectPgPool ??
    new Pool({
      connectionString: env.DATABASE_URL,
    });

  globalForPrisma.__ruralConnectPgPool = pool;

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

/**
 * Lazy singleton Prisma Client instance.
 *
 * Creating the client lazily ensures modules that import `prisma` do not crash
 * on startup when DATABASE_URL is absent (for example, GET /api/health or unit tests
 * that do not touch the database).
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__ruralConnectPrisma) {
    globalForPrisma.__ruralConnectPrisma = createPrismaClient();
  }
  return globalForPrisma.__ruralConnectPrisma;
}

/**
 * Closes the Prisma Client and underlying pg.Pool cleanly (e.g., on shutdown).
 */
export async function disconnectPrisma(): Promise<void> {
  try {
    if (globalForPrisma.__ruralConnectPrisma) {
      await globalForPrisma.__ruralConnectPrisma.$disconnect();
    }
  } finally {
    globalForPrisma.__ruralConnectPrisma = undefined;
    if (globalForPrisma.__ruralConnectPgPool) {
      const pool = globalForPrisma.__ruralConnectPgPool;
      globalForPrisma.__ruralConnectPgPool = undefined;
      await pool.end();
    }
  }
}
