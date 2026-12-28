import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prefer DIRECT_URL for Prisma CLI/migrations when set (Supabase Session Pooler port 5432),
// falling back to DATABASE_URL. Keeping this optional allows offline commands
// (`prisma validate`, `prisma generate`) to run before local backend/.env is populated.
const directUrl = process.env.DIRECT_URL?.trim();
const databaseUrl = process.env.DATABASE_URL?.trim();
const datasourceUrl = directUrl || databaseUrl;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  ...(datasourceUrl
    ? {
        datasource: {
          url: datasourceUrl,
        },
      }
    : {}),
});
