import { and, asc, eq, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { categories, menuItems, orderItems, orders, tables } from "../../db/schema";
import type { KitchenStatus } from "../../db/schema";
import type { KitchenMenu, KitchenOrders, KitchenStatusResult, KitchenTicket } from "../../shared/kitchen";

export async function getKitchenOrders(d1: D1Database): Promise<KitchenOrders> {
  const db = drizzle(d1);
  const queued = and(eq(orders.paymentStatus, "PAID"), ne(orders.kitchenStatus, "SERVED"));
  const [rows, items] = await db.batch([
    db.select({
      id: orders.id, orderNumber: orders.orderNumber, tableNumber: tables.tableNumber, customerName: orders.customerName,
      kitchenStatus: orders.kitchenStatus, paidAt: orders.paidAt, preparingAt: orders.preparingAt, readyAt: orders.readyAt,
    }).from(orders).innerJoin(tables, eq(orders.tableId, tables.id)).where(queued).orderBy(asc(orders.paidAt), asc(orders.id)),
    db.select({
      orderId: orderItems.orderId, name: orderItems.menuNameSnapshot, quantity: orderItems.quantity,
      selectedModifiers: orderItems.selectedModifiers, notes: orderItems.notes,
    }).from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id)).where(queued),
  ]);
  const itemsByOrder = new Map<string, KitchenTicket["items"]>();
  for (const { orderId, name, quantity, selectedModifiers, notes } of items) {
    const lines = itemsByOrder.get(orderId) ?? [];
    lines.push({ name, quantity, modifiers: selectedModifiers.map(({ optionLabel }) => optionLabel), notes });
    itemsByOrder.set(orderId, lines);
  }

  return {
    orders: rows.map(({ paidAt, kitchenStatus, preparingAt, readyAt, ...row }) => {
      if (!paidAt || !kitchenStatus || kitchenStatus === "SERVED") throw new Error("Status pesanan dapur tidak konsisten.");
      const lines = itemsByOrder.get(row.id) ?? [];
      return {
        ...row, kitchenStatus, paidAt: paidAt.toISOString(), preparingAt: preparingAt?.toISOString() ?? null,
        readyAt: readyAt?.toISOString() ?? null, items: lines, itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      };
    }),
    serverTime: new Date().toISOString(),
  };
}

function transitionTimestamp(from: KitchenStatus, to: KitchenStatus, now: Date): Partial<Pick<typeof orders.$inferInsert, "preparingAt" | "readyAt" | "servedAt">> {
  if (to === "WAITING") return { preparingAt: null };
  if (from === "READY" && to === "PREPARING") return { readyAt: null };
  if (to === "PREPARING") return { preparingAt: now };
  if (to === "READY") return { readyAt: now };
  return { servedAt: now };
}

type StatusChange = { kind: "updated"; order: KitchenStatusResult }
  | { kind: "missing" | "unpaid" }
  | { kind: "conflict"; currentStatus: KitchenStatus | null };

export async function updateKitchenStatus(d1: D1Database, id: string, from: KitchenStatus, to: KitchenStatus): Promise<StatusChange> {
  const db = drizzle(d1);
  const now = new Date();
  const stamps = transitionTimestamp(from, to, now);
  const [[updated], [current]] = await db.batch([
    db.update(orders).set({ ...stamps, kitchenStatus: to, updatedAt: now })
      .where(and(eq(orders.id, id), eq(orders.paymentStatus, "PAID"), eq(orders.kitchenStatus, from)))
      .returning({ id: orders.id, kitchenStatus: orders.kitchenStatus }),
    db.select({ paymentStatus: orders.paymentStatus, kitchenStatus: orders.kitchenStatus }).from(orders).where(eq(orders.id, id)).limit(1),
  ]);
  if (updated) {
    const order: KitchenStatusResult = { id: updated.id, kitchenStatus: to };
    if (stamps.preparingAt !== undefined) order.preparingAt = stamps.preparingAt?.toISOString() ?? null;
    if (stamps.readyAt !== undefined) order.readyAt = stamps.readyAt?.toISOString() ?? null;
    if (stamps.servedAt !== undefined) order.servedAt = stamps.servedAt?.toISOString() ?? null;
    return { kind: "updated", order };
  }
  if (!current) return { kind: "missing" };
  if (current.paymentStatus !== "PAID") return { kind: "unpaid" };
  return { kind: "conflict", currentStatus: current.kitchenStatus };
}

export async function getKitchenMenu(d1: D1Database): Promise<KitchenMenu> {
  const db = drizzle(d1);
  const [groups, items] = await db.batch([
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
    db.select({ id: menuItems.id, categoryId: menuItems.categoryId, name: menuItems.name, price: menuItems.price, isAvailable: menuItems.isAvailable })
      .from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id)),
  ]);
  return { categories: groups, items, serverTime: new Date().toISOString() };
}

export async function updateKitchenStock(d1: D1Database, id: string, isAvailable: boolean) {
  const [item] = await drizzle(d1).update(menuItems).set({ isAvailable, updatedAt: new Date() })
    .where(eq(menuItems.id, id)).returning({ id: menuItems.id, isAvailable: menuItems.isAvailable });
  return item;
}
