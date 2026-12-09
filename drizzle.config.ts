import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit hanya dipakai untuk menghasilkan SQL ke folder `migrations/`.
 * Migrasi diterapkan ke D1 dengan:
 *   npx wrangler d1 migrations apply koku-caffe-db --local
 *   npx wrangler d1 migrations apply koku-caffe-db --remote
 */
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./migrations",
  dialect: "sqlite",
});
