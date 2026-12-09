import { and, count, eq, gt, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { nanoid } from "nanoid";
import { menuItems, orderItems, orders } from "../../db/schema";
import { MAX_PENDING_PER_TABLE, PAYMENT_TTL_MS } from "../../shared/constants";
import {
  computeLineTotal,
  computeTotals,
  computeUnitPrice,
  ModifierInvalidError,
  resolveModifiers,
} from "../../shared/pricing";
import type { CreateOrderInput } from "../../shared/schemas";
import { getDisplayStatus } from "../../shared/status";
import type { ApiErrorCode } from "../middleware/errorHandler";
import { getPaymentProvider } from "../payments/provider";
import { findActiveTableByToken } from "./menuService";
import { generateOrderNumber, MAX_ORDER_NUMBER_RETRIES } from "./orderNumber";

export class OrderRequestError extends Error {
  readonly status: 404 | 409 | 422 | 429;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    status: OrderRequestError["status"],
    code: ApiErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function tooManyPendingOrders() {
  return new OrderRequestError(
    429,
    "TOO_MANY_PENDING_ORDERS",
    "Terlalu banyak pesanan menunggu pembayaran di meja ini. Selesaikan atau tunggu hingga kedaluwarsa.",
  );
}

function isOrderNumberCollision(error: unknown): boolean {
  return error instanceof Error && (
    /UNIQUE constraint failed: orders\.order_number\b/.test(error.message) ||
    isOrderNumberCollision(error.cause)
  );
}

function pendingForTable(tableId: string, now: Date) {
  return and(eq(orders.tableId, tableId), eq(orders.paymentStatus, "PENDING"), gt(orders.expiresAt, now));
}

export async function createOrder(env: Env, input: CreateOrderInput) {
  const table = await findActiveTableByToken(env.DB, input.qrToken);
  if (!table) {
    throw new OrderRequestError(404, "TABLE_INVALID", "Kode meja tidak valid atau tidak aktif.");
  }

  const db = drizzle(env.DB);
  const pendingCount = (now: Date) => db.select({ total: count() })
    .from(orders).where(pendingForTable(table.id, now));
  const pending = await pendingCount(new Date()).get();
  if (pending && pending.total >= MAX_PENDING_PER_TABLE) throw tooManyPendingOrders();

  const requestedIds = [...new Set(input.items.map((item) => item.menuItemId))];
  const menu = await db.select().from(menuItems).where(inArray(menuItems.id, requestedIds));
  const menuById = new Map(menu.map((item) => [item.id, item]));
  const matched = input.items.map((line) => {
    const item = menuById.get(line.menuItemId);
    if (!item) throw new OrderRequestError(422, "ITEM_NOT_FOUND", "Menu tidak ditemukan.");
    return { line, item };
  });

  const unavailableItemIds = requestedIds.filter((id) => menuById.get(id)?.isAvailable === false);
  if (unavailableItemIds.length > 0) {
    throw new OrderRequestError(409, "ITEM_UNAVAILABLE", "Beberapa menu sedang habis.", {
      unavailableItemIds,
    });
  }

  const validated = matched.map(({ line, item }, itemIndex) => {
    try {
      return { line, item, modifiers: resolveModifiers(item.modifiers ?? [], line.selectedModifiers) };
    } catch (error) {
      if (!(error instanceof ModifierInvalidError)) throw error;
      throw new OrderRequestError(422, "MODIFIER_INVALID", "Pilihan modifier tidak valid.", {
        itemIndex,
        reason: error.reason,
      });
    }
  });

  const items = validated.map(({ line, item, modifiers }) => ({
    id: `oi_${nanoid(16)}`,
    menuItemId: item.id,
    menuNameSnapshot: item.name,
    basePriceSnapshot: item.price,
    unitPriceSnapshot: computeUnitPrice(item.price, modifiers),
    quantity: line.quantity,
    selectedModifiers: modifiers,
    notes: line.notes ?? null,
  }));
  const totals = computeTotals(items.map((item) => computeLineTotal(item.unitPriceSnapshot, item.quantity)));
  const id = `ord_${nanoid(16)}`;
  let orderNumber = generateOrderNumber();
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + PAYMENT_TTL_MS);
  const method = input.paymentMethod;

  try {
    const provider = getPaymentProvider(env.PAYMENT_PROVIDER);
    const { refId, payload } = await provider.createPayment({ id, grandTotal: totals.grandTotal, method, expiresAt });

    // Satu pernyataan per baris agar tetap di bawah batas 100 parameter D1.
    // changes() memastikan baris hanya ikut ditulis jika insert sebelumnya berhasil.
    const insertItems = items.map((item) => db.insert(orderItems).select(
      db.select({
        id: sql`${item.id}`.as("line_id"),
        orderId: orders.id,
        menuItemId: sql`${item.menuItemId}`.as("menu_item_id"),
        menuNameSnapshot: sql`${item.menuNameSnapshot}`.as("menu_name_snapshot"),
        basePriceSnapshot: sql`${item.basePriceSnapshot}`.as("base_price_snapshot"),
        unitPriceSnapshot: sql`${item.unitPriceSnapshot}`.as("unit_price_snapshot"),
        quantity: sql`${item.quantity}`.as("quantity"),
        selectedModifiers: sql`${sql.param(item.selectedModifiers, orderItems.selectedModifiers)}`.as("selected_modifiers"),
        notes: sql`${item.notes}`.as("notes"),
      }).from(orders).where(and(eq(orders.id, id), sql`changes() = 1`)),
    ));

    for (let retry = 0; ; retry++) {
      try {
        // Ulangi pengecekan kuota di dalam batch agar checkout bersamaan tidak melewati batas.
        const [insert] = await db.batch([
          db.insert(orders).select(db.select({
            id: sql`${id}`.as("id"),
            orderNumber: sql`${orderNumber}`.as("order_number"),
            tableId: sql`${table.id}`.as("table_id"),
            customerName: sql`${input.customerName}`.as("customer_name"),
            subtotal: sql`${totals.subtotal}`.as("subtotal"),
            taxAmount: sql`${totals.taxAmount}`.as("tax_amount"),
            grandTotal: sql`${totals.grandTotal}`.as("grand_total"),
            paymentMethod: sql`${method}`.as("payment_method"),
            paymentProvider: sql`${provider.name}`.as("payment_provider"),
            paymentStatus: sql`'PENDING'`.as("payment_status"),
            paymentRefId: sql`${refId}`.as("payment_ref_id"),
            paymentPayload: sql`${sql.param(payload, orders.paymentPayload)}`.as("payment_payload"),
            kitchenStatus: sql`NULL`.as("kitchen_status"),
            createdAt: sql`${sql.param(createdAt, orders.createdAt)}`.as("created_at"),
            expiresAt: sql`${sql.param(expiresAt, orders.expiresAt)}`.as("expires_at"),
            paidAt: sql`NULL`.as("paid_at"),
            preparingAt: sql`NULL`.as("preparing_at"),
            readyAt: sql`NULL`.as("ready_at"),
            servedAt: sql`NULL`.as("served_at"),
            updatedAt: sql`${sql.param(createdAt, orders.updatedAt)}`.as("updated_at"),
          }).from(sql`(SELECT 1)`).where(sql`(${pendingCount(new Date())}) < ${MAX_PENDING_PER_TABLE}`)),
          ...insertItems,
        ]);
        if (insert.meta.changes === 0) throw tooManyPendingOrders();
        break;
      } catch (error) {
        if (!isOrderNumberCollision(error) || retry >= MAX_ORDER_NUMBER_RETRIES) throw error;
        orderNumber = generateOrderNumber();
      }
    }

    return {
      order: {
        id,
        orderNumber,
        tableNumber: table.tableNumber,
        customerName: input.customerName,
        ...totals,
        paymentMethod: method,
        paymentStatus: "PENDING" as const,
        displayStatus: getDisplayStatus("PENDING", null),
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
      },
      payment: {
        provider: provider.name,
        qrString: payload.qrString ?? null,
        qrUrl: payload.qrUrl ?? null,
        deeplinkUrl: payload.deeplinkUrl ?? null,
      },
      serverTime: new Date().toISOString(),
    };
  } catch (error) {
    if (!(error instanceof OrderRequestError)) {
      console.error({ event: "order_creation_failed", orderId: id, errorName: error instanceof Error ? error.name : "UnknownError" });
    }
    throw error;
  }
}
