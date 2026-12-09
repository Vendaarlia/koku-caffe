import { and, eq, lte } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { orders } from "../../db/schema";

/** Statement untuk lazy expiry; pembaca dan pembayaran menjalankannya dalam batch. */
export function expirePendingOrder(db: DrizzleD1Database, orderId: string, now: Date) {
  return db.update(orders)
    .set({ paymentStatus: "EXPIRED", updatedAt: now })
    .where(and(eq(orders.id, orderId), eq(orders.paymentStatus, "PENDING"), lte(orders.expiresAt, now)));
}
