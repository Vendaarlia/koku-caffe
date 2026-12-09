import { useMemo, useSyncExternalStore } from "react";
import type { OrderDetail } from "../lib/api";
import { isTerminalOrder } from "../lib/orderQueries";
import { createCartStore } from "./cartStore";
import type { CartStore } from "./cartStore";

const ORDERS_KEY = "koku:orders";
const MAX_SAVED_ORDERS = 5;
const changeEvent = "koku:orders:change";
const checkoutKey = (orderId: string) => `koku:checkout:${orderId}`;
const memory = new Map<string, string>();

type ActiveOrder = { orderId: string; qrToken: string; createdAt: string };

function read(key: string) {
  try { return localStorage.getItem(key); }
  catch { return memory.get(key) ?? null; }
}

function write(key: string, value: string | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* Pemulihan sesi tidak tersedia jika penyimpanan diblokir. */ }
}

function snapshot() { return read(ORDERS_KEY) ?? "[]"; }

function newestFirst(orders: ActiveOrder[]) {
  return orders.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function parseOrders(value: string): ActiveOrder[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((entry): entry is ActiveOrder => entry &&
      typeof entry.orderId === "string" && entry.orderId.length > 0 &&
      typeof entry.qrToken === "string" && entry.qrToken.length > 0 &&
      typeof entry.createdAt === "string" && Number.isFinite(Date.parse(entry.createdAt)),
    );
    const seen = new Set<string>();
    return newestFirst(valid).filter(({ orderId }) => {
      if (seen.has(orderId)) return false;
      seen.add(orderId);
      return true;
    }).slice(0, MAX_SAVED_ORDERS);
  } catch { return []; }
}

function saveOrders(orders: ActiveOrder[]) {
  write(ORDERS_KEY, JSON.stringify(orders));
  window.dispatchEvent(new Event(changeEvent));
}

function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === ORDERS_KEY) listener();
  }
  window.addEventListener(changeEvent, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSavedOrders() {
  const value = useSyncExternalStore(subscribe, snapshot, () => "[]");
  return useMemo(() => parseOrders(value), [value]);
}

export function rememberOrder(order: ActiveOrder, updatedAt: number | null) {
  const next = newestFirst([order, ...parseOrders(snapshot()).filter(({ orderId }) => orderId !== order.orderId)]);
  write(checkoutKey(order.orderId), updatedAt === null ? null : String(updatedAt));
  for (const evicted of next.slice(MAX_SAVED_ORDERS)) write(checkoutKey(evicted.orderId), null);
  saveOrders(next.slice(0, MAX_SAVED_ORDERS));
}

export function forgetOrder(orderId: string) {
  write(checkoutKey(orderId), null);
  const orders = parseOrders(snapshot());
  if (orders.some((entry) => entry.orderId === orderId)) {
    saveOrders(orders.filter((entry) => entry.orderId !== orderId));
  }
}

export function reconcileOrder(detail: OrderDetail, openCart?: { qrToken: string; store: CartStore }) {
  const { order, table } = detail;
  const key = checkoutKey(order.id);
  const revision = read(key);
  if (order.paymentStatus === "PAID" && revision !== null) {
    const persisted = createCartStore(table.qrToken);
    // Gunakan versi terbaru dari penyimpanan, bukan salinan tab yang mungkin tertinggal.
    if (String(persisted.getState().updatedAt) === revision) {
      persisted.getState().clearCart();
      if (openCart?.qrToken === table.qrToken) void openCart.store.persist?.rehydrate();
    }
    write(key, null); // Proses sekali, termasuk ketika perubahan keranjang dipertahankan.
  }
  if (isTerminalOrder(detail)) forgetOrder(order.id);
}
