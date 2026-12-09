import { and, count, eq, gt, lte, min, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { kitchenPinAttempts } from "../../db/schema";

const MAX_FAILURES = 5;
const WINDOW_MS = 60_000;

export async function checkPinAttempt(d1: D1Database, ipHash: string, failed: boolean, now = new Date()) {
  const db = drizzle(d1);
  const cutoff = new Date(now.getTime() - WINDOW_MS);
  const recent = and(eq(kitchenPinAttempts.ipHash, ipHash), gt(kitchenPinAttempts.attemptedAt, cutoff));
  const cleanup = db.delete(kitchenPinAttempts).where(lte(kitchenPinAttempts.attemptedAt, cutoff));
  const snapshot = db.select({ total: count(), oldest: min(kitchenPinAttempts.attemptedAt) })
    .from(kitchenPinAttempts).where(recent);

  // Baca dan, jika perlu, catat gagal dalam satu batch atomik. Percobaan
  // bersamaan tidak bisa masing-masing lolos saat sisa kuota hanya satu.
  const failures = db.select({ total: count() }).from(kitchenPinAttempts).where(recent);
  const insertFailure = db.insert(kitchenPinAttempts).select(db.select({
    id: sql`${crypto.randomUUID()}`.as("id"),
    ipHash: sql`${ipHash}`.as("ip_hash"),
    attemptedAt: sql`${sql.param(now, kitchenPinAttempts.attemptedAt)}`.as("attempted_at"),
  }).from(sql`(SELECT 1)`).where(sql`(${failures}) < ${MAX_FAILURES}`));
  const [, [current]] = await db.batch([cleanup, snapshot, ...(failed ? [insertFailure] : [])]);

  if (!current || current.total < MAX_FAILURES || !current.oldest) return null;
  return Math.max(1, Math.ceil((current.oldest.getTime() + WINDOW_MS - now.getTime()) / 1000));
}
