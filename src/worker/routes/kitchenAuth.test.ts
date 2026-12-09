import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Miniflare } from "miniflare";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { kitchenPinAttempts, menuItems, orders } from "../../db/schema";
import { DEMO_TABLE_TOKEN } from "../../shared/constants";
import type { KitchenMenu, KitchenOrders } from "../../shared/kitchen";
import { appFor } from "../index";

let mf: Miniflare;
let db: D1Database;
const testSecret = crypto.randomUUID();
const productionPin = String(100_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900_000));
const firstIp = "192.0.2.10";
const secondIp = "192.0.2.11";

type Options = { demo?: string; pin?: string; secret?: string; ip?: string };

function request(path: string, init: RequestInit = {}, options: Options = {}) {
  const { demo = "true", pin, secret = testSecret, ip } = options;
  const headers = new Headers(init.headers);
  if (ip) headers.set("CF-Connecting-IP", ip);
  return appFor(demo).request(`/api/kitchen${path}`, { ...init, headers }, {
    DB: db, DEMO_MODE: demo, KITCHEN_PIN: pin, SESSION_SECRET: secret,
  });
}

function login(pin: string, options: Options = {}) {
  return request("/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }),
  }, { ip: firstIp, ...options });
}

async function assertError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.has("Set-Cookie")).toBe(false);
  expect(await response.json()).toMatchObject({ error: { code, message: expect.any(String) } });
}

async function staffCookie(response: Response) {
  expect(response.status).toBe(204);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.text()).toBe("");
  const setCookie = response.headers.get("Set-Cookie") ?? "";
  expect(setCookie).toMatch(/^kc_staff=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+;/);
  for (const attribute of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=43200"]) {
    expect(setCookie.split("; ")).toContain(attribute);
  }
  return setCookie.split(";")[0];
}

function session(cookie?: string) {
  return request("/session", { headers: cookie ? { Cookie: cookie } : undefined });
}

async function attempts() {
  return drizzle(db).select().from(kitchenPinAttempts).orderBy(kitchenPinAttempts.attemptedAt);
}

beforeAll(async () => {
  mf = new Miniflare({ workers: [{ config: {
    name: "kitchen-auth-test",
    compatibilityDate: "2026-12-09",
    manifest: {
      mainModule: "index.js",
      modules: { "index.js": { type: "esm", contents: "export default { fetch() { return new Response(null); } };" } },
    },
    env: { DB: { type: "d1", id: "kitchen-auth-test" } },
  } }] });
  ({ DB: db } = await mf.getBindings<Pick<Env, "DB">>());
  for (const filename of ["0000_light_tombstone.sql", "0001_kitchen_pin_attempts.sql"]) {
    const migration = await readFile(new URL(`../../../migrations/${filename}`, import.meta.url), "utf8");
    await db.batch(migration.split("--> statement-breakpoint").filter((sql) => sql.trim()).map((sql) => db.prepare(sql)));
  }
  const seed = await readFile(new URL("../../../seed.sql", import.meta.url), "utf8");
  await db.batch(seed.replace(/^--.*$/gm, "").split(/;\s*(?:\n|$)/).filter((sql) => sql.trim()).map((sql) => db.prepare(sql)));
});

beforeEach(async () => {
  await db.batch([
    db.prepare("DELETE FROM kitchen_pin_attempts"),
    db.prepare("DELETE FROM orders"),
    db.prepare("UPDATE menu_items SET is_available = 1 WHERE id = 'menu-edamame'"),
  ]);
});
afterEach(() => vi.useRealTimers());
afterAll(() => mf?.dispose());

describe("Kitchen auth (D1 lokal)", () => {
  it("login menerbitkan cookie HMAC dengan atribut yang sesuai dan membuka sesi staf", async () => {
    const now = Date.parse("2026-12-09T08:15:00.000Z");
    vi.useFakeTimers({ toFake: ["Date"], now });
    const cookie = await staffCookie(await login("1234"));
    const [payload, tag] = cookie.replace(/^kc_staff=/, "").split(".");
    expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toEqual({ role: "staff", exp: now / 1000 + 43_200, demo: true });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(testSecret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify("HMAC", key, Buffer.from(tag, "base64url"), new TextEncoder().encode(payload))).toBe(true);

    const response = await session(cookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ authenticated: true });
    await assertError(await request("/session", { headers: { Cookie: cookie } }, { demo: "false" }), 401, "UNAUTHORIZED");
    expect(await attempts()).toEqual([]);
  });

  it("menolak body tidak valid dan PIN salah tanpa mengirim cookie", async () => {
    const bad = await request("/auth/login", { method: "POST", body: "{" });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: { code: "VALIDATION_ERROR", details: { fields: expect.any(Array) } } });
    await assertError(await login("0000"), 401, "INVALID_PIN");
    const rows = await attempts();
    expect(rows).toHaveLength(1);
    expect(rows[0].ipHash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(rows[0].ipHash).not.toContain(firstIp);
  });

  it("melindungi session, logout dan rute dapur lain", async () => {
    await assertError(await session(), 401, "UNAUTHORIZED");
    await assertError(await request("/auth/logout", { method: "POST" }), 401, "UNAUTHORIZED");
    await assertError(await request("/orders"), 401, "UNAUTHORIZED");
    await assertError(await request("/menu/edamame/stock", { method: "PATCH" }), 401, "UNAUTHORIZED");
    const cookie = await staffCookie(await login("1234"));
    await assertError(await request("/tidak-ada", { headers: { Cookie: cookie } }), 404, "NOT_FOUND");
  });

  it("menolak cookie rusak, tanda tangan yang diubah, dan cookie kedaluwarsa pada batas 12 jam", async () => {
    const now = Date.parse("2026-12-09T08:15:00.000Z");
    vi.useFakeTimers({ toFake: ["Date"], now });
    const cookie = await staffCookie(await login("1234"));
    const [part, tag] = cookie.split(".");
    await assertError(await session("kc_staff=rusak"), 401, "UNAUTHORIZED");
    await assertError(await session(`${part}.${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`), 401, "UNAUTHORIZED");
    vi.setSystemTime(now + 43_200_000 - 1);
    expect((await session(cookie)).status).toBe(200);
    vi.setSystemTime(now + 43_200_000);
    await assertError(await session(cookie), 401, "UNAUTHORIZED");
  });

  it("logout menghapus cookie untuk path dan atribut yang sama", async () => {
    const cookie = await staffCookie(await login("1234"));
    const response = await request("/auth/logout", { method: "POST", headers: { Cookie: cookie } });
    expect(response.status).toBe(204);
    const setCookie = response.headers.get("Set-Cookie") ?? "";
    expect(setCookie.split("; ")).toEqual(expect.arrayContaining(["kc_staff=", "HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=0"]));
    await assertError(await session("kc_staff="), 401, "UNAUTHORIZED");
  });

  it("menerima sesi tanpa PIN hanya selama demo menyala, dan rutenya 404 saat demo mati", async () => {
    const cookie = await staffCookie(await request("/auth/demo", { method: "POST" }));
    const [payload] = cookie.replace(/^kc_staff=/, "").split(".");
    expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toHaveProperty("demo", true);
    expect((await session(cookie)).status).toBe(200);

    for (const demo of ["false", "TRUE"]) {
      await assertError(await request("/session", { headers: { Cookie: cookie } }, { demo }), 401, "UNAUTHORIZED");
    }
    await assertError(await request("/auth/demo", { method: "POST" }, { demo: "false" }), 404, "NOT_FOUND");
    expect(await attempts()).toEqual([]);
  });

  it("menolak konfigurasi PIN 1234 di luar demo, tetapi menerima PIN produksi yang berbeda", async () => {
    await assertError(await login("1234", { demo: "false", pin: "1234" }), 500, "CONFIG_INSECURE");
    await assertError(await login("1234", { demo: "false" }), 500, "CONFIG_INSECURE");
    expect(await attempts()).toEqual([]);
    await assertError(await login("1234", { demo: "false", pin: productionPin }), 401, "INVALID_PIN");
    const cookie = await staffCookie(await login(productionPin, { demo: "false", pin: productionPin }));
    expect((await request("/session", { headers: { Cookie: cookie } }, { demo: "false" })).status).toBe(200);
  });

  it("menolak penerbitan dan validasi cookie dengan kunci sesi yang terlalu pendek", async () => {
    const invalid = testSecret.slice(0, 8);
    await assertError(await login("1234", { secret: invalid }), 500, "CONFIG_INSECURE");
    await assertError(await request("/auth/demo", { method: "POST" }, { secret: invalid }), 500, "CONFIG_INSECURE");
    const cookie = await staffCookie(await login("1234"));
    await assertError(await request("/session", { headers: { Cookie: cookie } }, { secret: invalid }), 401, "UNAUTHORIZED");
  });
});

describe("Batas percobaan PIN", () => {
  it("blokir setelah lima kegagalan dalam 60 detik, dengan Retry-After dan penghitungan bergulir", async () => {
    const start = Date.parse("2026-12-09T08:15:00.000Z");
    vi.useFakeTimers({ toFake: ["Date"], now: start });
    await assertError(await login("0000"), 401, "INVALID_PIN");
    await staffCookie(await login("1234")); // Sukses tidak menghapus catatan gagal.
    vi.setSystemTime(start + 12_250);
    for (let i = 0; i < 4; i++) await assertError(await login("0000"), 401, "INVALID_PIN");
    const blocked = await login("1234");
    expect(blocked.headers.get("Retry-After")).toBe("48");
    await assertError(blocked, 429, "TOO_MANY_ATTEMPTS");
    expect(await attempts()).toHaveLength(5);
    await staffCookie(await login("1234", { ip: secondIp }));

    vi.setSystemTime(start + 60_000);
    await staffCookie(await login("1234"));
    expect(await attempts()).toHaveLength(4);
    await assertError(await login("0000"), 401, "INVALID_PIN");
    const blockedAgain = await login("1234");
    expect(blockedAgain.headers.get("Retry-After")).toBe("13");
    await assertError(blockedAgain, 429, "TOO_MANY_ATTEMPTS");
  });

  it("mencatat tepat lima kegagalan saat beberapa permintaan masuk bersamaan", async () => {
    const responses = await Promise.all(Array.from({ length: 7 }, () => login("0000")));
    expect(responses.map((response) => response.status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429]);
    for (const response of responses.filter((r) => r.status === 429)) {
      await assertError(response, 429, "TOO_MANY_ATTEMPTS");
    }
    expect(await attempts()).toHaveLength(5);
  });

  it("tidak mempercayai X-Forwarded-For untuk memisahkan riwayat kegagalan", async () => {
    function wrongPin(i: number) {
      return request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ pin: "0000" }),
        headers: { "Content-Type": "application/json", "X-Forwarded-For": `192.0.2.${i}` },
      });
    }
    for (let i = 1; i <= 5; i++) await assertError(await wrongPin(i), 401, "INVALID_PIN");
    await assertError(await wrongPin(6), 429, "TOO_MANY_ATTEMPTS");
  });
});

function customerRequest(path: string, init?: RequestInit) {
  return appFor("true").request(`/api${path}`, init, { DB: db, PAYMENT_PROVIDER: "mock", DEMO_MODE: "true" });
}

const edamame = { menuItemId: "menu-edamame", quantity: 1, selectedModifiers: [] };
const katsu = { menuItemId: "menu-chicken-katsu-don", quantity: 2, selectedModifiers: [{ groupId: "spice", optionId: "togarashi" }], notes: "Tanpa daun bawang" };

function makeOrder(customerName: string, items: Array<typeof edamame | typeof katsu> = [edamame]) {
  return customerRequest("/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qrToken: DEMO_TABLE_TOKEN, customerName, paymentMethod: "QRIS", items }) });
}

async function createOrder(customerName: string, items?: Array<typeof edamame | typeof katsu>) {
  const response = await makeOrder(customerName, items);
  expect(response.status).toBe(201);
  return (await response.json() as { order: { id: string } }).order.id;
}

async function pay(id: string) {
  expect((await customerRequest(`/orders/${id}/simulate-pay`, { method: "POST" })).status).toBe(200);
}

function staffPatch(path: string, cookie: string, body: object) {
  return request(path, { method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

async function queue(cookie: string) {
  const response = await request("/orders", { headers: { Cookie: cookie } });
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return await response.json() as KitchenOrders;
}

const startTime = Date.parse("2026-12-09T08:15:00.000Z");

describe("Antrean dan stok dapur (D1 lokal)", () => {
  it("mengembalikan hanya pesanan dibayar yang aktif, FIFO, dengan snapshot dan jumlah porsi", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: startTime });
    const cookie = await staffCookie(await login("1234"));
    const a = await createOrder("Raka", [katsu, edamame]);
    const b = await createOrder("Sora");
    const c = await createOrder("Yuki");
    await createOrder("Belum bayar");
    expect((await queue(cookie)).orders).toEqual([]);
    await pay(b);
    vi.setSystemTime(startTime + 1000);
    await pay(a);
    await pay(c);
    await drizzle(db).update(orders).set({ kitchenStatus: "SERVED" }).where(eq(orders.id, c));
    const result = await queue(cookie);
    expect(result.serverTime).toBe(new Date(startTime + 1000).toISOString());
    expect(result.orders.map(({ id }) => id)).toEqual([b, a]);
    expect(result.orders.map(({ tableNumber }) => tableNumber)).toEqual(["04", "04"]);
    expect(result.orders[1]).toMatchObject({ customerName: "Raka", kitchenStatus: "WAITING", itemCount: 3, paidAt: result.serverTime });
    expect(result.orders[1].items).toContainEqual({ name: "Chicken Katsu Don", quantity: 2, modifiers: ["Togarashi Spicy"], notes: "Tanpa daun bawang" });
  });

  it("memperbarui tahap tracker pelanggan dan hanya mengubah timestamp yang relevan", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: startTime });
    const cookie = await staffCookie(await login("1234"));
    const id = await createOrder("Raka");
    await pay(id);
    const path = `/orders/${id}/status`;
    const steps = [
      ["WAITING", "PREPARING", "preparingAt", "COOKING", false],
      ["PREPARING", "WAITING", "preparingAt", "RECEIVED", true],
      ["WAITING", "PREPARING", "preparingAt", "COOKING", false],
      ["PREPARING", "READY", "readyAt", "READY", false],
      ["READY", "PREPARING", "readyAt", "COOKING", true],
      ["PREPARING", "READY", "readyAt", "READY", false],
      ["READY", "SERVED", "servedAt", "COMPLETED", false],
    ] as const;
    for (const [index, [from, to, changed, displayStatus, cleared]] of steps.entries()) {
      const now = new Date(startTime + (index + 1) * 1000);
      vi.setSystemTime(now);
      const response = await staffPatch(path, cookie, { from, to });
      expect(response.status).toBe(200);
      const stamp = cleared ? null : now.toISOString();
      expect(await response.json()).toEqual({ id, kitchenStatus: to, [changed]: stamp });
      const tracker = await customerRequest(`/orders/${id}`);
      expect(await tracker.json()).toMatchObject({ order: { kitchenStatus: to, displayStatus, [changed]: stamp } });
      if (from === "READY" && to === "PREPARING") {
        expect((await queue(cookie)).orders[0]).toMatchObject({ preparingAt: new Date(startTime + 3000).toISOString(), readyAt: null });
      }
    }
    expect((await queue(cookie)).orders).toEqual([]);
  });

  it("membedakan body invalid, transisi terlarang, order tidak dibayar, dan order tidak ditemukan", async () => {
    const cookie = await staffCookie(await login("1234"));
    const id = await createOrder("Raka");
    const path = `/orders/${id}/status`;
    await assertError(await staffPatch(path, cookie, { to: "PREPARING" }), 400, "VALIDATION_ERROR");
    await assertError(await staffPatch(path, cookie, { from: "WAITING", to: "READY" }), 422, "INVALID_TRANSITION");
    await assertError(await staffPatch(path, cookie, { from: "WAITING", to: "PREPARING" }), 409, "ORDER_NOT_PENDING");
    await assertError(await staffPatch("/orders/absent/status", cookie, { from: "WAITING", to: "PREPARING" }), 404, "ORDER_NOT_FOUND");
  });

  it("dua staf yang mengirim from yang sama hanya dapat memindahkan tiket sekali", async () => {
    const cookie = await staffCookie(await login("1234"));
    const id = await createOrder("Raka");
    await pay(id);
    const results = await Promise.all(Array.from({ length: 2 }, () => staffPatch(`/orders/${id}/status`, cookie, { from: "WAITING", to: "PREPARING" })));
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const conflict = results.find(({ status }) => status === 409);
    expect(await conflict?.json()).toMatchObject({ error: { code: "STATUS_CONFLICT", details: { currentStatus: "PREPARING" } } });
    expect((await queue(cookie)).orders[0].kitchenStatus).toBe("PREPARING");
  });

  it("mengubah stok dan updatedAt, lalu API pelanggan melihat perubahan dan checkout menolak menu habis", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: startTime });
    const cookie = await staffCookie(await login("1234"));
    const menu = await (await request("/menu", { headers: { Cookie: cookie } })).json() as KitchenMenu;
    expect(menu.serverTime).toBe(new Date(startTime).toISOString());
    expect(menu.items).toContainEqual({ id: "menu-edamame", categoryId: "cat-sides", name: "Edamame", price: 15000, isAvailable: true });
    const path = "/menu/menu-edamame/stock";
    await assertError(await staffPatch(path, cookie, { isAvailable: "false" }), 400, "VALIDATION_ERROR");
    await assertError(await staffPatch("/menu/absent/stock", cookie, { isAvailable: false }), 422, "ITEM_NOT_FOUND");
    const changed = await staffPatch(path, cookie, { isAvailable: false });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ id: "menu-edamame", isAvailable: false });
    const [item] = await drizzle(db).select().from(menuItems).where(eq(menuItems.id, "menu-edamame"));
    expect(item.updatedAt.getTime()).toBe(startTime);
    const availability = await customerRequest(`/menu/availability?t=${DEMO_TABLE_TOKEN}`);
    expect(await availability.json()).toMatchObject({ items: expect.arrayContaining([{ id: "menu-edamame", isAvailable: false }]) });
    await assertError(await makeOrder("Raka"), 409, "ITEM_UNAVAILABLE");
  });
});
