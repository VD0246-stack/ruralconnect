import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * Helper to treat empty/whitespace strings in .env (e.g., `KEY=`) as undefined
 * so optional variables pass validation cleanly.
 */
const optionalString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().url().optional(),
);

/**
 * Validates a PostgreSQL connection string without printing its value in errors.
 */
const optionalPostgresUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z
    .string()
    .refine(
      (value) =>
        value.startsWith("postgresql://") || value.startsWith("postgres://"),
      { message: "Must be a postgresql:// or postgres:// connection URI" },
    )
    .optional(),
);

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),

  // Supabase Auth & Storage (populated locally; service role key is backend-only)
  SUPABASE_URL: optionalUrl,
  SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,

  // PostgreSQL via Supabase Session Pooler (port 5432) — backend-only secrets
  DATABASE_URL: optionalPostgresUrl,
  DIRECT_URL: optionalPostgresUrl,

  // Future AI integration (backend-only secret)
  GEMINI_API_KEY: optionalString,
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;
