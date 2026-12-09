import { and, eq, gt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { nanoid } from "nanoid";
import { orders, paymentEvents } from "../../db/schema";
import { expirePendingOrder } from "./expiry";
import { orderNotFound } from "./orderDetail";
import { OrderRequestError } from "./orderService";

export async function markOrderPaid(
  d1: D1Database,
  orderId: string,
  source: (typeof paymentEvents.$inferInsert)["source"],
) {
  const db = drizzle(d1);
  const now = new Date();
  const [, applied, , [order]] = await db.batch([
    expirePendingOrder(db, orderId, now),
    db.update(orders)
      .set({ paymentStatus: "PAID", kitchenStatus: "WAITING", paidAt: now, updatedAt: now })
      .where(and(eq(orders.id, orderId), eq(orders.paymentStatus, "PENDING"), gt(orders.expiresAt, now)))
      .returning({ id: orders.id }),
    // changes() membaca jumlah baris dari UPDATE tepat sebelumnya. Event ikut
    // disimpan dalam batch yang sama, jadi tidak ada transisi PAID tanpa audit.
    db.insert(paymentEvents).select(db.select({
      id: sql`${`evt_${nanoid(16)}`}`.as("event_id"),
      orderId: orders.id,
      source: sql`${source}`.as("source"),
      externalStatus: sql`NULL`.as("external_status"),
      result: sql`CASE
        WHEN changes() = 1 THEN 'APPLIED'
        WHEN ${orders.id} IS NULL THEN 'ORDER_NOT_FOUND'
        WHEN ${orders.paymentStatus} = 'PAID' THEN 'DUPLICATE'
        WHEN ${orders.paymentStatus} = 'EXPIRED' THEN 'IGNORED_EXPIRED'
        ELSE 'ORDER_NOT_PENDING'
      END`.as("result"),
      rawPayload: sql`NULL`.as("raw_payload"),
      createdAt: sql`${sql.param(now, paymentEvents.createdAt)}`.as("created_at"),
    }).from(sql`(SELECT 1)`).leftJoin(orders, eq(orders.id, orderId))),
    db.select().from(orders).where(eq(orders.id, orderId)).limit(1),
  ]);

  if (!order) throw orderNotFound();
  if (applied.length > 0 || order.paymentStatus === "PAID") return order;
  if (order.paymentStatus === "EXPIRED") {
    throw new OrderRequestError(409, "ORDER_EXPIRED", "Waktu pembayaran sudah habis.");
  }
  throw new OrderRequestError(409, "ORDER_NOT_PENDING", "Pesanan sudah tidak menunggu pembayaran.");
}
