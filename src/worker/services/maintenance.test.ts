import { readdir, readFile } from "node:fs/promises";
import { URL } from "node:url";
import { Miniflare } from "miniflare";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import worker from "../index";
import { EXPIRY_SWEEP_CRON, RETENTION_CRON, purgeOldOrders, sweepExpiredOrders } from "./maintenance";

const now = new Date("2026-12-09T12:00:00.000Z");
const minute = 60_000;
const day = 24 * 60 * minute;

let mf: Miniflare;
let d1: D1Database;

type OrderSeed = {
  id: string;
  orderNumber: string;
  paymentStatus: "PENDING" | "PAID" | "EXPIRED" | "FAILED";
  kitchenStatus?: "WAITING" | null;
  createdAt: Date;
  expiresAt: Date;
};

async function insertOrder(order: OrderSeed) {
  await d1.prepare(`INSERT INTO orders (
    id, order_number, table_id, customer_name, subtotal, tax_amount, grand_total,
    payment_method, payment_provider, payment_status, kitchen_status,
    created_at, expires_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      order.id, order.orderNumber, "tbl-04", "Raka", 15_000, 1_500, 16_500,
      "QRIS", "MOCK", order.paymentStatus, order.kitchenStatus ?? null,
      order.createdAt.getTime(), order.expiresAt.getTime(), order.createdAt.getTime(),
    )
    .run();
}

async function orderRow(id: string) {
  return d1.prepare("SELECT payment_status, kitchen_status, updated_at FROM orders WHERE id = ?")
    .bind(id).first<{ payment_status: string; kitchen_status: string | null; updated_at: number }>();
}

beforeAll(async () => {
  mf = new Miniflare({
    workers: [{
      config: {
        name: "maintenance-test",
        compatibilityDate: "2026-12-09",
        manifest: {
          mainModule: "index.js",
          modules: { "index.js": {
            type: "esm",
            contents: "export default { fetch() { return new Response(null); } };",
          } },
        },
        env: { DB: { type: "d1", id: "maintenance-test" } },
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
    d1.prepare("DELETE FROM payment_events"),
    d1.prepare("DELETE FROM order_items"),
    d1.prepare("DELETE FROM orders"),
  ]);
});

afterAll(() => mf?.dispose());

describe("Cron sweep dan retensi", () => {
  it("menandai hanya PENDING yang sudah lewat expiresAt sebagai EXPIRED", async () => {
    await insertOrder({ id: "ord_expired", orderNumber: "KC-EXP1", paymentStatus: "PENDING", createdAt: new Date(now.getTime() - 20 * minute), expiresAt: new Date(now.getTime() - minute) });
    await insertOrder({ id: "ord_waiting", orderNumber: "KC-WAIT", paymentStatus: "PENDING", createdAt: now, expiresAt: new Date(now.getTime() + minute) });
    await insertOrder({ id: "ord_paid", orderNumber: "KC-PAID", paymentStatus: "PAID", kitchenStatus: "WAITING", createdAt: new Date(now.getTime() - 20 * minute), expiresAt: new Date(now.getTime() - minute) });

    expect(await sweepExpiredOrders(d1, now)).toBe(1);
    expect(await orderRow("ord_expired")).toEqual({ payment_status: "EXPIRED", kitchen_status: null, updated_at: now.getTime() });
    expect((await orderRow("ord_waiting"))?.payment_status).toBe("PENDING");
    expect((await orderRow("ord_paid"))?.payment_status).toBe("PAID");
  });

  it("menghapus pesanan lebih dari 7 hari beserta item dan event audit", async () => {
    await insertOrder({ id: "ord_old", orderNumber: "KC-OLD1", paymentStatus: "PAID", kitchenStatus: "WAITING", createdAt: new Date(now.getTime() - 8 * day), expiresAt: new Date(now.getTime() - 8 * day + 15 * minute) });
    await insertOrder({ id: "ord_recent", orderNumber: "KC-NEW1", paymentStatus: "PAID", kitchenStatus: "WAITING", createdAt: new Date(now.getTime() - 6 * day), expiresAt: new Date(now.getTime() - 6 * day + 15 * minute) });
    await d1.batch([
      d1.prepare("INSERT INTO order_items (id, order_id, menu_item_id, menu_name_snapshot, base_price_snapshot, unit_price_snapshot, quantity, selected_modifiers, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind("itm_old", "ord_old", "menu-edamame", "Edamame", 15_000, 15_000, 1, "[]", null),
      d1.prepare("INSERT INTO payment_events (id, order_id, source, result, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind("evt_old", "ord_old", "SIMULATE", "APPLIED", now.getTime()),
    ]);

    expect(await purgeOldOrders(d1, now)).toBe(1);
    expect(await d1.prepare("SELECT COUNT(*) AS total FROM orders").first<{ total: number }>()).toEqual({ total: 1 });
    expect(await d1.prepare("SELECT COUNT(*) AS total FROM order_items").first<{ total: number }>()).toEqual({ total: 0 });
    expect(await d1.prepare("SELECT COUNT(*) AS total FROM payment_events").first<{ total: number }>()).toEqual({ total: 0 });
    expect((await orderRow("ord_recent"))?.payment_status).toBe("PAID");
  });

  it("menghapus event tanpa order yang melewati 7 hari pada cron retensi", async () => {
    const cutoff = now.getTime() - 7 * day;
    const insert = d1.prepare("INSERT INTO payment_events (id, source, result, created_at) VALUES (?, 'WEBHOOK', 'REJECTED_SIGNATURE', ?)");
    await d1.batch([
      insert.bind("evt_old", cutoff - 1),
      insert.bind("evt_recent", cutoff + 1),
    ]);

    await worker.scheduled(
      { cron: RETENTION_CRON, scheduledTime: now.getTime() } as ScheduledController,
      { DB: d1 } as Env,
    );

    const { results } = await d1.prepare("SELECT id FROM payment_events WHERE order_id IS NULL").all<{ id: string }>();
    expect(results).toEqual([{ id: "evt_recent" }]);
  });

  it("meneruskan cron yang tepat dari handler scheduled Worker", async () => {
    await insertOrder({ id: "ord_expired", orderNumber: "KC-EXP1", paymentStatus: "PENDING", createdAt: new Date(now.getTime() - 20 * minute), expiresAt: new Date(now.getTime() - minute) });

    await worker.scheduled(
      { cron: EXPIRY_SWEEP_CRON, scheduledTime: now.getTime() } as ScheduledController,
      { DB: d1 } as Env,
    );
    expect((await orderRow("ord_expired"))?.payment_status).toBe("EXPIRED");

    await insertOrder({ id: "ord_recent", orderNumber: "KC-NEW1", paymentStatus: "PAID", kitchenStatus: "WAITING", createdAt: now, expiresAt: now });
    await worker.scheduled(
      { cron: RETENTION_CRON, scheduledTime: now.getTime() + 30 * day } as ScheduledController,
      { DB: d1 } as Env,
    );
    expect(await d1.prepare("SELECT COUNT(*) AS total FROM orders").first<{ total: number }>()).toEqual({ total: 0 });
  });
});
