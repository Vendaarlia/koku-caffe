import { and, eq, lt, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { orders } from "../../db/schema";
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
 * Menghapus pesanan yang lebih tua dari masa retensi. `order_items` dan
 * `payment_events` ikut terhapus lewat foreign key cascade di D1.
 */
export async function purgeOldOrders(
  d1: D1Database,
  now = new Date(),
  retentionDays = ORDER_RETENTION_DAYS,
) {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const deleted = await drizzle(d1)
    .delete(orders)
    .where(lt(orders.createdAt, cutoff))
    .returning({ id: orders.id });
  return deleted.length;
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
