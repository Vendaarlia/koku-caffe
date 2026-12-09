import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { orderItems, orders, tables } from "../../db/schema";
import { computeLineTotal } from "../../shared/pricing";
import { getDisplayStatus } from "../../shared/status";
import { expirePendingOrder } from "./expiry";
import { OrderRequestError } from "./orderService";

export function orderNotFound() {
  return new OrderRequestError(404, "ORDER_NOT_FOUND", "Pesanan tidak ditemukan.");
}

export function orderSummary(order: typeof orders.$inferSelect) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    subtotal: order.subtotal,
    taxAmount: order.taxAmount,
    grandTotal: order.grandTotal,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    kitchenStatus: order.kitchenStatus,
    displayStatus: getDisplayStatus(order.paymentStatus, order.kitchenStatus),
    createdAt: order.createdAt.toISOString(),
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    preparingAt: order.preparingAt?.toISOString() ?? null,
    readyAt: order.readyAt?.toISOString() ?? null,
    servedAt: order.servedAt?.toISOString() ?? null,
  };
}

export async function getOrderDetail(d1: D1Database, orderId: string) {
  const db = drizzle(d1);
  const [, [row], items] = await db.batch([
    expirePendingOrder(db, orderId, new Date()),
    db.select({
      order: orders,
      table: { tableNumber: tables.tableNumber, qrToken: tables.qrToken },
    }).from(orders).innerJoin(tables, eq(tables.id, orders.tableId)).where(eq(orders.id, orderId)).limit(1),
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
  ]);
  if (!row) throw orderNotFound();

  const { order, table } = row;
  return {
    order: orderSummary(order),
    table,
    items: items.map((item) => ({
      name: item.menuNameSnapshot,
      quantity: item.quantity,
      basePrice: item.basePriceSnapshot,
      unitPrice: item.unitPriceSnapshot,
      lineTotal: computeLineTotal(item.unitPriceSnapshot, item.quantity),
      modifiers: item.selectedModifiers.map(({ groupName, optionLabel, extraPrice }) => ({ groupName, optionLabel, extraPrice })),
      notes: item.notes,
    })),
    payment: order.paymentStatus === "PENDING" ? {
      provider: order.paymentProvider,
      qrString: order.paymentPayload?.qrString ?? null,
      qrUrl: order.paymentPayload?.qrUrl ?? null,
      deeplinkUrl: order.paymentPayload?.deeplinkUrl ?? null,
    } : null,
    serverTime: new Date().toISOString(),
  };
}
