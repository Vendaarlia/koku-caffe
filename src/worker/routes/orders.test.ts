import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { URL } from "node:url";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Miniflare } from "miniflare";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { menuItems, orderItems, orders, paymentEvents } from "../../db/schema";
import { DEMO_TABLE_TOKEN, MAX_PENDING_PER_TABLE, PAYMENT_TTL_MS } from "../../shared/constants";
import { appFor } from "../index";
import type { getOrderDetail } from "../services/orderDetail";
import * as orderNumber from "../services/orderNumber";
import type { createOrder } from "../services/orderService";

const katsu = {
  menuItemId: "menu-chicken-katsu-don",
  quantity: 1,
  selectedModifiers: [{ groupId: "spice", optionId: "togarashi" }],
  notes: "Tanpa daun bawang",
};
const edamame = { menuItemId: "menu-edamame", quantity: 1, selectedModifiers: [] };
const validOrder = { qrToken: DEMO_TABLE_TOKEN, customerName: "Raka", paymentMethod: "QRIS", items: [katsu] };

let mf: Miniflare;
let d1: D1Database;

function post(body: Record<string, unknown> = validOrder) {
  return postJson(JSON.stringify(body));
}

function postJson(body: string) {
  return appFor().request("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  }, { DB: d1, PAYMENT_PROVIDER: "mock" });
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const body = await response.json() as { error: { details: Record<string, unknown> } };
  expect(body).toMatchObject({ error: { code, message: expect.any(String) } });
  return body;
}

async function expectNoOrders() {
  const db = drizzle(d1);
  expect(await db.select().from(orders)).toEqual([]);
  expect(await db.select().from(orderItems)).toEqual([]);
}

beforeAll(async () => {
  // Database sementara; tidak membaca Wrangler config, .dev.vars, atau D1 pengembangan.
  mf = new Miniflare({
    workers: [{
      config: {
        name: "orders-test",
        compatibilityDate: "2026-12-09",
        manifest: {
          mainModule: "index.js",
          modules: { "index.js": {
            type: "esm",
            contents: "export default { fetch() { return new Response(null); } };",
          } },
        },
        env: { DB: { type: "d1", id: "orders-test" } },
      },
    }],
  });
  ({ DB: d1 } = await mf.getBindings<Pick<Env, "DB">>());
  const migrations = new URL("../../../migrations/", import.meta.url);
  for (const filename of (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort()) {
    const sql = await readFile(new URL(filename, migrations), "utf8");
    await d1.batch(sql.split("--> statement-breakpoint").filter((stmt) => stmt.trim()).map((stmt) => d1.prepare(stmt)));
  }
  const seed = await readFile(new URL("../../../seed.sql", import.meta.url), "utf8");
  const statements = seed.replace(/^--.*$/gm, "").split(/;\s*(?:\n|$)/).filter((stmt) => stmt.trim());
  await d1.batch(statements.map((stmt) => d1.prepare(stmt)));
});

beforeEach(async () => {
  await d1.batch([
    d1.prepare("DROP TRIGGER IF EXISTS reject_test_line"),
    d1.prepare("DROP TRIGGER IF EXISTS reject_test_event"),
    d1.prepare("DELETE FROM payment_events"),
    d1.prepare("DELETE FROM orders"),
    d1.prepare("UPDATE tables SET is_active = 1"),
  ]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => mf?.dispose());

describe("POST /api/orders (D1 lokal)", () => {
  it("membuat order PENDING, status dapur NULL, dan menyimpan snapshot serta QR mock", async () => {
    const response = await post({ ...validOrder, customerName: "  Raka  " });
    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json() as Awaited<ReturnType<typeof createOrder>>;
    const order = body.order;
    expect(body).toEqual({
      order: {
        id: expect.stringMatching(/^ord_[A-Za-z0-9_-]{16}$/),
        orderNumber: expect.stringMatching(/^KC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/),
        tableNumber: "04", customerName: "Raka", subtotal: 40000, taxAmount: 4000, grandTotal: 44000,
        paymentMethod: "QRIS", paymentStatus: "PENDING", displayStatus: "AWAITING_PAYMENT",
        createdAt: expect.any(String), expiresAt: expect.any(String),
      },
      payment: { provider: "MOCK", qrString: `KOKU-MOCK|${order.id}|44000`, qrUrl: null, deeplinkUrl: null },
      serverTime: expect.any(String),
    });
    expect(new Date(body.serverTime).toISOString()).toBe(body.serverTime);
    expect(Date.parse(order.expiresAt) - Date.parse(order.createdAt)).toBe(PAYMENT_TTL_MS);

    const db = drizzle(d1);
    expect(await db.select().from(orders)).toMatchObject([{
      id: order.id, orderNumber: order.orderNumber, tableId: "tbl-04", customerName: "Raka",
      paymentMethod: "QRIS", paymentStatus: "PENDING", kitchenStatus: null, paidAt: null,
      paymentRefId: null, paymentProvider: "MOCK", paymentPayload: { qrString: body.payment.qrString },
      expiresAt: new Date(order.expiresAt),
    }]);
    expect(await db.select().from(orderItems)).toMatchObject([{
      orderId: order.id, menuNameSnapshot: "Chicken Katsu Don", menuItemId: katsu.menuItemId,
      basePriceSnapshot: 38000, unitPriceSnapshot: 40000, quantity: 1, notes: katsu.notes,
      selectedModifiers: [{
        groupId: "spice", groupName: "Level Pedas", optionId: "togarashi",
        optionLabel: "Togarashi Spicy", extraPrice: 2000,
      }],
    }]);
  });

  it("mengabaikan tableId, harga, dan status palsu yang dikirim klien", async () => {
    const response = await post({
      ...validOrder, tableId: "tbl-01", grandTotal: 1, subtotal: 1, taxAmount: 0, paymentStatus: "PAID",
      items: [{ ...katsu, unitPrice: 1, selectedModifiers: [{ ...katsu.selectedModifiers[0], extraPrice: -38000 }] }],
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ order: {
      tableNumber: "04", paymentStatus: "PENDING", subtotal: 40000, taxAmount: 4000, grandTotal: 44000,
    } });
    expect(await drizzle(d1).select().from(orders)).toMatchObject([{ tableId: "tbl-04", grandTotal: 44000 }]);
  });

  it("mengumpulkan semua ID menu yang habis tanpa duplikat dan tanpa menyimpan order", async () => {
    const salmon = { ...edamame, menuItemId: "menu-salmon-mentai-don" };
    const ramune = { ...edamame, menuItemId: "menu-ramune" };
    const result = await expectError(await post({ ...validOrder, items: [ramune, edamame, salmon, ramune] }), 409, "ITEM_UNAVAILABLE");
    expect(result.error.details.unavailableItemIds).toEqual([ramune.menuItemId, salmon.menuItemId]);
    await expectNoOrders();
  });

  it("mendahulukan menu tidak dikenal daripada stok habis", async () => {
    const items = [{ ...edamame, menuItemId: "menu-ramune" }, { ...edamame, menuItemId: "tidak-ada" }];
    await expectError(await post({ ...validOrder, items }), 422, "ITEM_NOT_FOUND");
    await expectNoOrders();
  });

  it("menyamakan error token kosong, tidak dikenal, atau nonaktif", async () => {
    await d1.prepare("UPDATE tables SET is_active = 0 WHERE id = 'tbl-04'").run();
    const errors = [];
    for (const qrToken of ["", "tidak-dikenal", DEMO_TABLE_TOKEN]) {
      errors.push(await expectError(await post({ ...validOrder, qrToken }), 404, "TABLE_INVALID"));
    }
    expect(errors[1]).toEqual(errors[0]);
    expect(errors[2]).toEqual(errors[0]);
    await expectNoOrders();
  });

  it.each([
    { label: "grup wajib kosong", selections: [] },
    { label: "grup tidak dikenal", selections: [{ groupId: "lain", optionId: "original" }] },
    { label: "opsi tidak dikenal", selections: [{ groupId: "spice", optionId: "lain" }] },
    { label: "grup duplikat", selections: [...katsu.selectedModifiers, { groupId: "spice", optionId: "original" }] },
  ])("menolak modifier: $label", async ({ selections }) => {
    const items = [edamame, { ...katsu, selectedModifiers: selections }];
    const body = await expectError(await post({ ...validOrder, items }), 422, "MODIFIER_INVALID");
    expect(body.error.details).toEqual({ itemIndex: 1, reason: expect.any(String) });
    await expectNoOrders();
  });

  it.each([
    { field: "customerName", value: "   " },
    { field: "customerName", value: "A".repeat(31) },
    { field: "customerName", value: "Raka\u0085" },
    { field: "paymentMethod", value: "CASH" },
    { field: "items", value: [] },
    { field: "items", value: Array.from({ length: 16 }, () => edamame) },
    { field: "items.0.quantity", value: 0 },
    { field: "items.0.quantity", value: 21 },
    { field: "items.0.quantity", value: 1.5 },
    { field: "items.0.quantity", value: "1" },
    { field: "items.0.notes", value: "A".repeat(101) },
  ])("menolak batas/tipe input $field: $value", async ({ field, value }) => {
    const key = field.split(".")[2];
    const input = key ? { ...validOrder, items: [{ ...katsu, [key]: value }] } : { ...validOrder, [field]: value };
    const body = await expectError(await post(input), 400, "VALIDATION_ERROR");
    expect(body.error.details.fields).toContainEqual({ field, message: expect.any(String) });
    await expectNoOrders();
  });

  it("menolak JSON rusak dengan format error standar", async () => {
    await expectError(await postJson("{"), 400, "VALIDATION_ERROR");
    await expectNoOrders();
  });

  it("menerima 15 baris, qty 20, nama 30 dan catatan 100 karakter serta grup opsional kosong", async () => {
    const items = [
      ...Array.from({ length: 14 }, () => ({ ...edamame, quantity: 20 })),
      { ...edamame, menuItemId: "menu-beef-yakiniku-don", notes: "x".repeat(100) },
    ];
    const response = await post({ ...validOrder, customerName: ` ${"A".repeat(30)} `, items, paymentMethod: "GOPAY" });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ order: { paymentMethod: "GOPAY", subtotal: 4245000 } });
    expect(await drizzle(d1).select().from(orderItems)).toHaveLength(15);
  });

  it("menerapkan kuota per meja dan tidak menghitung PENDING kedaluwarsa", async () => {
    for (let i = 0; i < MAX_PENDING_PER_TABLE; i++) expect((await post()).status).toBe(201);
    await expectError(await post(), 429, "TOO_MANY_PENDING_ORDERS");
    expect((await post({ ...validOrder, qrToken: "01-x7k2m9p4" })).status).toBe(201);

    await d1.prepare("UPDATE orders SET expires_at = ? WHERE id = (SELECT id FROM orders WHERE table_id = 'tbl-04' LIMIT 1)")
      .bind(Date.now() - 1).run();
    expect((await post()).status).toBe(201);
    await expectError(await post(), 429, "TOO_MANY_PENDING_ORDERS");
  });

  it("tidak melewati kuota ketika checkout bersamaan", async () => {
    const results = await Promise.all(Array.from({ length: MAX_PENDING_PER_TABLE + 2 }, () => post()));
    expect(results.filter((r) => r.status === 201)).toHaveLength(MAX_PENDING_PER_TABLE);
    for (const response of results.filter((r) => r.status !== 201)) {
      await expectError(response, 429, "TOO_MANY_PENDING_ORDERS");
    }
    expect(await drizzle(d1).select().from(orders)).toHaveLength(MAX_PENDING_PER_TABLE);
    expect(await drizzle(d1).select().from(orderItems)).toHaveLength(MAX_PENDING_PER_TABLE);
  });

  it("menghasilkan kode baru saat UNIQUE order_number bertabrakan", async () => {
    const generate = vi.spyOn(orderNumber, "generateOrderNumber")
      .mockReturnValueOnce("KC-AAAA").mockReturnValueOnce("KC-AAAA").mockReturnValueOnce("KC-BBBB");
    expect((await post()).status).toBe(201);
    const second = await post();
    expect(second.status).toBe(201);
    expect(await second.json()).toMatchObject({ order: { orderNumber: "KC-BBBB" } });
    expect(generate).toHaveBeenCalledTimes(3);
    expect(await drizzle(d1).select().from(orderItems)).toHaveLength(2);
  });

  it("berhenti setelah lima percobaan ulang kode dan tidak menyimpan order kedua", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const generate = vi.spyOn(orderNumber, "generateOrderNumber").mockReturnValue("KC-AAAA");
    expect((await post()).status).toBe(201);
    generate.mockClear();
    await expectError(await post(), 500, "INTERNAL_ERROR");
    expect(generate).toHaveBeenCalledTimes(6);
    expect(await drizzle(d1).select().from(orders)).toHaveLength(1);
    expect(await drizzle(d1).select().from(orderItems)).toHaveLength(1);
  });

  it("membatalkan seluruh batch bila penyimpanan salah satu baris gagal", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await d1.prepare(`CREATE TRIGGER reject_test_line BEFORE INSERT ON order_items
      WHEN NEW.menu_item_id = 'menu-edamame' BEGIN SELECT RAISE(ABORT, 'test insert failure'); END`).run();
    await expectError(await post({ ...validOrder, items: [katsu, edamame] }), 500, "INTERNAL_ERROR");
    await expectNoOrders();
  });
});

async function createTestOrder() {
  const response = await post();
  expect(response.status).toBe(201);
  return await response.json() as Awaited<ReturnType<typeof createOrder>>;
}

type OrderDetail = Awaited<ReturnType<typeof getOrderDetail>>;

async function readOrder(orderId: string) {
  const response = await appFor().request(`/api/orders/${orderId}`, {}, { DB: d1 });
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return await response.json() as OrderDetail;
}

function simulatePay(orderId: string, demoMode = "true") {
  const env = { DB: d1, DEMO_MODE: demoMode };
  return appFor(env.DEMO_MODE).request(`/api/orders/${orderId}/simulate-pay`, { method: "POST" }, env);
}

describe("GET /api/orders/:id (D1 lokal)", () => {
  it("memulihkan pembayaran PENDING dan membaca snapshot struk meski harga atau nama menu berubah", async () => {
    const created = await createTestOrder();
    const db = drizzle(d1);
    await db.update(menuItems).set({ name: "Nama baru", price: 1 }).where(eq(menuItems.id, katsu.menuItemId));
    let detail: OrderDetail;
    try {
      detail = await readOrder(created.order.id);
    } finally {
      await db.update(menuItems).set({ name: "Chicken Katsu Don", price: 38000 }).where(eq(menuItems.id, katsu.menuItemId));
    }
    const { tableNumber, ...order } = created.order;
    expect(detail).toEqual({
      order: { ...order, kitchenStatus: null, paidAt: null, preparingAt: null, readyAt: null, servedAt: null },
      table: { tableNumber, qrToken: DEMO_TABLE_TOKEN },
      items: [{
        name: "Chicken Katsu Don", quantity: 1, basePrice: 38000, unitPrice: 40000, lineTotal: 40000,
        modifiers: [{ groupName: "Level Pedas", optionLabel: "Togarashi Spicy", extraPrice: 2000 }],
        notes: katsu.notes,
      }],
      payment: created.payment,
      serverTime: expect.any(String),
    });
    expect(new Date(detail.serverTime).toISOString()).toBe(detail.serverTime);
    expect(await db.select().from(paymentEvents)).toEqual([]);
  });

  it("mengembalikan 404 ORDER_NOT_FOUND dengan waktu server untuk ID yang tidak ada", async () => {
    const response = await appFor().request("/api/orders/ord_tidak_ada", {}, { DB: d1 });
    await expect(expectError(response, 404, "ORDER_NOT_FOUND")).resolves.toMatchObject({ serverTime: expect.any(String) });
  });

  it("menyimpan EXPIRED tepat saat expiresAt dan menyembunyikan data pembayaran", async () => {
    const { order } = await createTestOrder();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse(order.expiresAt) - 1);
    expect((await readOrder(order.id)).order.paymentStatus).toBe("PENDING");
    vi.setSystemTime(new Date(order.expiresAt));

    expect(await readOrder(order.id)).toMatchObject({
      order: { paymentStatus: "EXPIRED", displayStatus: "EXPIRED", kitchenStatus: null, paidAt: null },
      payment: null,
    });
    const db = drizzle(d1);
    expect(await db.select().from(orders)).toMatchObject([{ paymentStatus: "EXPIRED", updatedAt: new Date(order.expiresAt) }]);
    expect(await db.select().from(paymentEvents)).toEqual([]);
  });

  it("mengembalikan tahap dapur dan waktu ISO tanpa mengubah order PAID yang melewati expiresAt", async () => {
    const { order } = await createTestOrder();
    expect((await simulatePay(order.id)).status).toBe(200);
    const readyAt = new Date(Date.parse(order.expiresAt) + 1000);
    const db = drizzle(d1);
    await db.update(orders).set({ kitchenStatus: "READY", readyAt }).where(eq(orders.id, order.id));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(readyAt);
    expect(await readOrder(order.id)).toMatchObject({
      order: { paymentStatus: "PAID", kitchenStatus: "READY", displayStatus: "READY", readyAt: readyAt.toISOString() },
      payment: null,
    });
  });
});

describe("POST /api/orders/:id/simulate-pay (D1 lokal)", () => {
  it("menandai PAID dan WAITING, mengembalikan objek order, dan tidak mengulang transisi", async () => {
    const { order } = await createTestOrder();
    const first = await simulatePay(order.id);
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    const { order: paid } = await first.json() as Pick<OrderDetail, "order">;
    expect(paid).toMatchObject({ paymentStatus: "PAID", kitchenStatus: "WAITING", displayStatus: "RECEIVED", paidAt: expect.any(String) });
    expect(await readOrder(order.id)).toMatchObject({ order: paid, payment: null });

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.parse(paid.paidAt!) + 1000));
    const second = await simulatePay(order.id);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ order: paid });
    const db = drizzle(d1);
    expect(await db.select().from(orders)).toMatchObject([{
      paymentStatus: "PAID", kitchenStatus: "WAITING", paidAt: new Date(paid.paidAt!), updatedAt: new Date(paid.paidAt!),
    }]);
    expect(await db.select().from(paymentEvents).orderBy(paymentEvents.createdAt)).toMatchObject([
      { orderId: order.id, source: "SIMULATE", result: "APPLIED", externalStatus: null, rawPayload: null },
      { orderId: order.id, source: "SIMULATE", result: "DUPLICATE" },
    ]);
  });

  it("dua panggilan bersamaan menghasilkan satu APPLIED dan satu DUPLICATE", async () => {
    const { order } = await createTestOrder();
    const [a, b] = await Promise.all([simulatePay(order.id), simulatePay(order.id)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await a.json()).toEqual(await b.json());
    const events = await drizzle(d1).select().from(paymentEvents).orderBy(paymentEvents.result);
    expect(events.map(({ result }) => result)).toEqual(["APPLIED", "DUPLICATE"]);
  });

  it("menolak pembayaran pada batas expiry tanpa perlu GET terlebih dulu", async () => {
    const { order } = await createTestOrder();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(order.expiresAt));
    await expectError(await simulatePay(order.id), 409, "ORDER_EXPIRED");
    const db = drizzle(d1);
    expect(await db.select().from(orders)).toMatchObject([{ paymentStatus: "EXPIRED", kitchenStatus: null, paidAt: null }]);
    expect(await db.select().from(paymentEvents)).toMatchObject([
      { orderId: order.id, source: "SIMULATE", result: "IGNORED_EXPIRED" },
    ]);
  });

  it("menolak order FAILED dan mencatat percobaan tanpa mengubah status", async () => {
    const { order } = await createTestOrder();
    const db = drizzle(d1);
    await db.update(orders).set({ paymentStatus: "FAILED" }).where(eq(orders.id, order.id));
    await expectError(await simulatePay(order.id), 409, "ORDER_NOT_PENDING");
    expect(await readOrder(order.id)).toMatchObject({ order: { paymentStatus: "FAILED", displayStatus: "FAILED" }, payment: null });
    expect(await db.select().from(paymentEvents)).toMatchObject([{ orderId: order.id, source: "SIMULATE", result: "ORDER_NOT_PENDING" }]);
  });

  it("mencatat percobaan terhadap ID yang tidak ada dengan orderId NULL", async () => {
    await expectError(await simulatePay("ord_tidak_ada"), 404, "ORDER_NOT_FOUND");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([
      { orderId: null, source: "SIMULATE", result: "ORDER_NOT_FOUND" },
    ]);
  });

  it("tidak mendaftarkan rute jika DEMO_MODE bukan string 'true'", async () => {
    const { order } = await createTestOrder();
    await expectError(await simulatePay(order.id, "false"), 404, "NOT_FOUND");
    await expectError(await simulatePay(order.id, "TRUE"), 404, "NOT_FOUND");
    const env = { DB: d1 };
    const response = await appFor().request(`/api/orders/${order.id}/simulate-pay`, { method: "POST" }, env);
    await expectError(response, 404, "NOT_FOUND");
    expect((await readOrder(order.id)).order.paymentStatus).toBe("PENDING");
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([]);
  });

  it("membatalkan perubahan pembayaran bila event audit gagal disimpan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { order } = await createTestOrder();
    await d1.prepare(`CREATE TRIGGER reject_test_event BEFORE INSERT ON payment_events
      BEGIN SELECT RAISE(ABORT, 'test audit failure'); END`).run();
    await expectError(await simulatePay(order.id), 500, "INTERNAL_ERROR");
    expect((await readOrder(order.id)).order).toMatchObject({ paymentStatus: "PENDING", kitchenStatus: null, paidAt: null });
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([]);
  });
});

const MIDTRANS_SERVER_KEY = "SB-Mid-server-test";

function midtransSignature(orderId: string, statusCode: string, grossAmount: string) {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${MIDTRANS_SERVER_KEY}`)
    .digest("hex");
}

function notification(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const orderId = String(overrides.order_id ?? "ord_placeholder");
  const statusCode = String(overrides.status_code ?? "200");
  const grossAmount = String(overrides.gross_amount ?? "44000.00");
  return {
    transaction_time: "2026-12-09 10:00:00",
    transaction_status: "settlement",
    transaction_id: "trx-1",
    status_message: "midtrans payment notification",
    status_code: statusCode,
    signature_key: midtransSignature(orderId, statusCode, grossAmount),
    payment_type: "qris",
    order_id: orderId,
    merchant_id: "M099098",
    gross_amount: grossAmount,
    fraud_status: "accept",
    currency: "IDR",
    ...overrides,
  };
}

type WebhookEnv = { DB: D1Database; DEMO_MODE?: string; PAYMENT_PROVIDER?: string; MIDTRANS_SERVER_KEY?: string };

function postWebhook(
  body: Record<string, unknown> | string,
  env: WebhookEnv = { DB: d1, PAYMENT_PROVIDER: "midtrans", MIDTRANS_SERVER_KEY },
  contentLength?: string,
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (contentLength !== undefined) headers.set("Content-Length", contentLength);
  return appFor(env.DEMO_MODE, env.PAYMENT_PROVIDER).request("/api/webhooks/payment", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  }, env);
}

describe("POST /api/webhooks/payment (D1 lokal)", () => {
  it.each(["mock", "MIDTRANS", undefined])("tidak mendaftarkan webhook untuk provider %s, walau Server Key ada", async (provider) => {
    await expectError(await postWebhook(notification(), {
      DB: d1, DEMO_MODE: "true", PAYMENT_PROVIDER: provider, MIDTRANS_SERVER_KEY,
    }), 404, "NOT_FOUND");
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([]);
  });

  it.each([undefined, "1", "12000"])("menolak body lebih besar dari 10 KiB dengan Content-Length %s", async (contentLength) => {
    const body = notification({ status_message: "é".repeat(6000) });
    await expectError(await postWebhook(body, undefined, contentLength), 413, "PAYLOAD_TOO_LARGE");
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([]);
  });

  it("menerima body tepat 10 KiB", async () => {
    const body = JSON.stringify(notification()).padEnd(10 * 1024);
    const response = await postWebhook(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("menerima settlement valid, menandai PAID, dan menyimpan payload notifikasi", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, transaction_status: "settlement" });
    const response = await postWebhook(body);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
    expect((await readOrder(order.id)).order).toMatchObject({
      paymentStatus: "PAID", kitchenStatus: "WAITING", displayStatus: "RECEIVED", paidAt: expect.any(String),
    });
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: order.id,
      source: "WEBHOOK",
      externalStatus: "settlement",
      result: "APPLIED",
      rawPayload: body,
    }]);
  });

  it("idempoten: settlement ganda hanya menghasilkan satu APPLIED dan satu DUPLICATE", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id });
    expect((await postWebhook(body)).status).toBe(200);
    const paid = (await readOrder(order.id)).order;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.parse(paid.paidAt!) + 1000));
    expect((await postWebhook(body)).status).toBe(200);
    expect(await drizzle(d1).select().from(paymentEvents).orderBy(paymentEvents.result)).toMatchObject([
      { orderId: order.id, result: "APPLIED", externalStatus: "settlement" },
      { orderId: order.id, result: "DUPLICATE", externalStatus: "settlement" },
    ]);
    expect((await readOrder(order.id)).order).toMatchObject({ paymentStatus: "PAID", paidAt: paid.paidAt });
  });

  it("menolak signature salah, tidak mengubah status, dan hanya mencatat metadata", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, signature_key: "0".repeat(128) });
    const now = new Date(Date.parse(order.createdAt) + 1000);
    vi.useFakeTimers({ toFake: ["Date"], now });

    await expectError(await postWebhook(body), 401, "INVALID_SIGNATURE");
    expect((await readOrder(order.id)).order.paymentStatus).toBe("PENDING");
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([{
      id: expect.any(String), orderId: null, source: "WEBHOOK", externalStatus: null, result: "REJECTED_SIGNATURE",
      rawPayload: { order_id: order.id, status_code: "200" }, createdAt: now,
    }]);
  });

  it("membatasi panjang metadata dari webhook yang ditolak", async () => {
    const body = { order_id: "x".repeat(200), status_code: "1".repeat(200) };
    await expectError(await postWebhook(body), 401, "INVALID_SIGNATURE");
    const [event] = await drizzle(d1).select().from(paymentEvents);
    expect(event.rawPayload).toEqual({ order_id: "x".repeat(64), status_code: "111" });
  });

  it("menolak notifikasi saat server key belum diatur", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id });
    await expectError(await postWebhook(body, { DB: d1, PAYMENT_PROVIDER: "midtrans" }), 401, "INVALID_SIGNATURE");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([
      { orderId: null, result: "REJECTED_SIGNATURE" },
    ]);
  });

  it("menolak gross_amount yang tidak cocok tanpa mengubah status", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, gross_amount: "44001.00" });
    const response = await postWebhook(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect((await readOrder(order.id)).order.paymentStatus).toBe("PENDING");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: order.id, externalStatus: "settlement", result: "AMOUNT_MISMATCH",
    }]);
  });

  it("memetakan expire menjadi EXPIRED dan mengulanginya sebagai DUPLICATE", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, transaction_status: "expire", status_code: "202" });
    expect((await postWebhook(body)).status).toBe(200);
    expect((await readOrder(order.id)).order).toMatchObject({ paymentStatus: "EXPIRED", displayStatus: "EXPIRED" });
    expect((await postWebhook(body)).status).toBe(200);
    expect(await drizzle(d1).select().from(paymentEvents).orderBy(paymentEvents.result)).toMatchObject([
      { orderId: order.id, externalStatus: "expire", result: "APPLIED" },
      { orderId: order.id, externalStatus: "expire", result: "DUPLICATE" },
    ]);
  });

  it.each(["deny", "cancel", "failure"])("memetakan %s menjadi FAILED", async (transactionStatus) => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, transaction_status: transactionStatus, status_code: "202" });
    expect((await postWebhook(body)).status).toBe(200);
    expect((await readOrder(order.id)).order).toMatchObject({ paymentStatus: "FAILED", displayStatus: "FAILED" });
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: order.id, externalStatus: transactionStatus, result: "APPLIED",
    }]);
  });

  it("mengabaikan pending tetapi tetap mencatat event", async () => {
    const { order } = await createTestOrder();
    const body = notification({ order_id: order.id, transaction_status: "pending", status_code: "201" });
    expect((await postWebhook(body)).status).toBe(200);
    expect((await readOrder(order.id)).order.paymentStatus).toBe("PENDING");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: order.id, externalStatus: "pending", result: "IGNORED_STATUS",
    }]);
  });

  it("memetakan capture dengan fraud accept menjadi PAID dan capture challenge diabaikan", async () => {
    const accepted = await createTestOrder();
    const acceptedBody = notification({
      order_id: accepted.order.id, transaction_status: "capture", fraud_status: "accept",
    });
    expect((await postWebhook(acceptedBody)).status).toBe(200);
    expect((await readOrder(accepted.order.id)).order.paymentStatus).toBe("PAID");

    const challenged = await createTestOrder();
    const challengedBody = notification({
      order_id: challenged.order.id, transaction_status: "capture", fraud_status: "challenge",
    });
    expect((await postWebhook(challengedBody)).status).toBe(200);
    expect((await readOrder(challenged.order.id)).order.paymentStatus).toBe("PENDING");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([
      { orderId: accepted.order.id, result: "APPLIED" },
      { orderId: challenged.order.id, result: "IGNORED_STATUS" },
    ]);
  });

  it("mencatat IGNORED_EXPIRED untuk settlement setelah waktu pembayaran habis", async () => {
    const { order } = await createTestOrder();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(order.expiresAt));
    const body = notification({ order_id: order.id });
    expect((await postWebhook(body)).status).toBe(200);
    expect((await readOrder(order.id)).order.paymentStatus).toBe("EXPIRED");
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: order.id, externalStatus: "settlement", result: "IGNORED_EXPIRED",
    }]);
  });

  it("mencatat ORDER_NOT_FOUND untuk order yang tidak dikenal", async () => {
    const body = notification({ order_id: "ord_tidak_ada" });
    expect((await postWebhook(body)).status).toBe(200);
    expect(await drizzle(d1).select().from(paymentEvents)).toMatchObject([{
      orderId: null, source: "WEBHOOK", externalStatus: "settlement", result: "ORDER_NOT_FOUND",
    }]);
  });

  it("menolak body JSON rusak dengan format error standar", async () => {
    await expectError(await postWebhook("{"), 400, "VALIDATION_ERROR");
    expect(await drizzle(d1).select().from(paymentEvents)).toEqual([]);
  });
});
