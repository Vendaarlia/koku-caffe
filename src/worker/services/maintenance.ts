import { and, eq, isNull, lt, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { orders, paymentEvents } from "../../db/schema";
import { ORDER_RETENTION_DAYS } from "../../shared/constants";

/** Sweep PENDING yang sudah lewat expiresAt (PRD 4.6). */
export const EXPIRY_SWEEP_CRON = "*/5 * * * *";

/** Retensi harian pukul 00:00 WIB (17:00 UTC). */
export const RETENTION_CRON = "0 17 * * *";

export type MaintenanceTask = "expiry" | "retention";

export async function sweepExpiredOrders(d1: D1Database, now = new Date()) {
  const updated = await drizzle(d1)
    .update(orders)
    .set({ paymentStatus: "EXPIRED", updatedAt: now })
    .where(and(eq(orders.paymentStatus, "PENDING"), lte(orders.expiresAt, now)))
    .returning({ id: orders.id });
  return updated.length;
}

/**
 * Menghapus pesanan lama beserta item dan event terkait lewat cascade.
 * Event tanpa order dibersihkan berdasarkan waktunya sendiri.
 */
export async function purgeOldOrders(
  d1: D1Database,
  now = new Date(),
  retentionDays = ORDER_RETENTION_DAYS,
) {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const db = drizzle(d1);
  const [deletedOrders] = await db.batch([
    db.delete(orders).where(lt(orders.createdAt, cutoff)).returning({ id: orders.id }),
    db.delete(paymentEvents).where(and(isNull(paymentEvents.orderId), lt(paymentEvents.createdAt, cutoff))),
  ]);
  return deletedOrders.length;
}

export async function runMaintenanceCron(
  cron: string,
  scheduledTime: number | Date,
  d1: D1Database,
): Promise<{ task: MaintenanceTask; changed: number }> {
  const now = new Date(scheduledTime);
  if (cron === RETENTION_CRON) {
    return { task: "retention", changed: await purgeOldOrders(d1, now) };
  }
  return { task: "expiry", changed: await sweepExpiredOrders(d1, now) };
}
