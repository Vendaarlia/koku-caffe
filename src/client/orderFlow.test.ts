// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { MenuResponse, OrderDetail } from "./lib/api";
import { pollingFailures, scheduledQuery, usePageVisible } from "./lib/polling";
import { rememberOrder } from "./stores/activeOrdersStore";
import { createCartStore } from "./stores/cartStore";

const qrToken = "04-q3w5k8m2";
const id = "ord_demo";
const menuUrl = `/menu?t=${qrToken}`;
const payUrl = `/order/${id}/pay`;
const createdAt = "2026-12-09T08:15:00.000Z";
const expiresAt = "2026-12-09T08:30:00.000Z";
const menu: MenuResponse = {
  table: { id: "tbl-04", qrToken, tableNumber: "04" },
  categories: [{ id: "cat", name: "Sides", slug: "sides", sortOrder: 1 }],
  items: [{
    id: "edamame", categoryId: "cat", name: "Edamame", description: "Side", price: 15000,
    imageUrl: null, modifiers: [], tags: [], isAvailable: true,
  }],
  serverTime: createdAt,
};
const pending: OrderDetail = {
  order: {
    id, orderNumber: "KC-4F7A", customerName: "Raka", subtotal: 15000, taxAmount: 1500, grandTotal: 16500,
    paymentStatus: "PENDING", displayStatus: "AWAITING_PAYMENT", kitchenStatus: null, paymentMethod: "GOPAY",
    createdAt, expiresAt, paidAt: null, readyAt: null, preparingAt: null, servedAt: null,
  },
  items: [{ name: "Edamame", quantity: 1, basePrice: 15000, unitPrice: 15000, lineTotal: 15000, notes: "Tanpa garam", modifiers: [] }],
  table: { qrToken, tableNumber: "04" },
  payment: { provider: "MOCK", qrString: `KOKU-MOCK|${id}|16500`, qrUrl: null, deeplinkUrl: null },
  serverTime: createdAt,
};
const paid: OrderDetail = {
  ...pending, order: { ...pending.order, paymentStatus: "PAID", displayStatus: "RECEIVED", kitchenStatus: "WAITING", paidAt: createdAt }, payment: null,
};
const expired: OrderDetail = {
  ...pending, order: { ...pending.order, paymentStatus: "EXPIRED", displayStatus: "EXPIRED" }, payment: null, serverTime: expiresAt,
};

const clients: QueryClient[] = [];

function mount(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return { ...render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(App)))), client };
}

function fillCart() {
  const cart = createCartStore(qrToken);
  cart.getState().addLine({ menuItemId: "edamame", name: "Edamame", imageUrl: null, categorySlug: "sides", basePrice: 15000, quantity: 1, modifiers: [], notes: "Tanpa garam" });
  return cart.getState().updatedAt;
}

function mockApi(options: {
  detail?: OrderDetail;
  demo?: boolean;
  onCreate?: (body: unknown) => Promise<Response>;
  onAvailability?: () => Response;
  onMenu?: () => Response;
  onConfig?: () => Response;
  onOrder?: (orderId: string) => Response;
} = {}) {
  let detail = options.detail ?? pending;
  return vi.fn(async (path: string, init?: RequestInit) => {
    if (path === "/api/config") return options.onConfig?.() ?? Response.json({ demoMode: options.demo ?? true, paymentProvider: "mock", pb1Percent: 10, paymentTtlSeconds: 900 });
    if (path.startsWith("/api/menu/availability")) return options.onAvailability?.() ?? Response.json({ items: [{ id: "edamame", isAvailable: true }], serverTime: createdAt });
    if (path.startsWith("/api/menu?")) return options.onMenu?.() ?? Response.json(menu);
    if (path === "/api/orders" && init?.method === "POST") {
      const body: unknown = JSON.parse(String(init.body));
      return options.onCreate ? options.onCreate(body) : createdResponse();
    }
    if (path === `/api/orders/${id}/simulate-pay`) {
      detail = paid;
      return Response.json({ order: detail.order });
    }
    if (path.startsWith("/api/orders/") && options.onOrder) return options.onOrder(path.split("/")[3]);
    if (path === `/api/orders/${id}`) return Response.json(detail);
    return Response.json({ error: { code: "ORDER_NOT_FOUND", message: "Pesanan tidak ditemukan." } }, { status: 404 });
  });
}

function createdResponse() {
  return Response.json({ order: { ...pending.order, tableNumber: "04" }, payment: pending.payment, serverTime: createdAt }, { status: 201 });
}

async function openCart() {
  fireEvent.click(await screen.findByRole("button", { name: /lihat keranjang/i }));
  return await screen.findByRole("dialog");
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});

afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Alur checkout pelanggan", () => {
  it("double-tap hanya membuat satu order; QR, demo, struk, dan Pesan Lagi bekerja", async () => {
    fillCart();
    let finish!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => { finish = resolve; });
    const create = vi.fn(() => gate);
    const fetch = mockApi({ onCreate: create });
    vi.stubGlobal("fetch", fetch);
    mount(menuUrl);
    await openCart();
    fireEvent.change(screen.getByLabelText("Nama Panggilan"), { target: { value: "Raka" } });
    fireEvent.click(screen.getByRole("radio", { name: /gopay/i }));
    const pay = screen.getByRole("button", { name: /bayar •/i });
    fireEvent.click(pay);
    fireEvent.click(pay);
    expect((screen.getByRole("button", { name: /membuat pesanan/i }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith({ qrToken, customerName: "Raka", paymentMethod: "GOPAY", items: [
      { menuItemId: "edamame", quantity: 1, selectedModifiers: [], notes: "Tanpa garam" },
    ] });
    await act(async () => { finish(createdResponse()); });
    await screen.findByRole("timer");
    expect(screen.getByRole("img", { name: /kode qr simulasi gopay/i })).toBeTruthy();
    expect(screen.getByText(/simulasi e-wallet/i)).toBeTruthy();
    expect(createCartStore(qrToken).getState().lines).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem("koku:orders") ?? "[]")).toEqual([{ orderId: id, qrToken, createdAt }]);

    fireEvent.click(await screen.findByRole("button", { name: /simulasikan pembayaran berhasil/i }));
    await screen.findByRole("heading", { name: "Struk Digital" });
    expect(screen.getByText("Catatan: Tanpa garam")).toBeTruthy();
    expect(screen.getByText(/WIB$/)).toBeTruthy();
    expect(screen.getByText("Pesanan Diterima").getAttribute("aria-current")).toBe("step");
    expect(createCartStore(qrToken).getState().lines).toEqual([]);
    expect(fetch.mock.calls.filter(([path]) => path.endsWith("/simulate-pay"))).toHaveLength(1);

    fireEvent.click(screen.getByRole("link", { name: "Pesan Lagi" }));
    expect((await screen.findByRole("link", { name: /pesanan sedang diproses/i })).getAttribute("href")).toBe(`/order/${id}`);
  });

  it("memulihkan pembayaran dari banner setelah buka ulang dan tidak mengosongkan keranjang saat expired", async () => {
    const revision = fillCart();
    rememberOrder({ orderId: id, qrToken, createdAt }, revision);
    vi.stubGlobal("fetch", mockApi());
    const first = mount(menuUrl);
    fireEvent.click(await screen.findByRole("link", { name: /menunggu pembayaran • bayar sekarang/i }));
    expect(await screen.findByRole("timer")).toBeTruthy();
    first.unmount();

    vi.stubGlobal("fetch", mockApi({ detail: expired }));
    mount(payUrl);
    fireEvent.click(await screen.findByRole("link", { name: "Buat Ulang Pesanan" }));
    await openCart();
    expect(screen.getByRole("dialog").textContent).toContain("Edamame");
    expect(JSON.parse(localStorage.getItem("koku:orders") ?? "[]")).toEqual([]);
  });

  it("mempertahankan edit keranjang setelah order lama terdeteksi PAID", async () => {
    rememberOrder({ orderId: id, qrToken, createdAt }, fillCart());
    const cart = createCartStore(qrToken);
    cart.getState().setNotes(cart.getState().lines[0].id, "Perubahan baru");
    vi.stubGlobal("fetch", mockApi({ detail: paid }));
    mount(payUrl);
    await screen.findByRole("heading", { name: "Struk Digital" });
    expect(createCartStore(qrToken).getState().lines[0].notes).toBe("Perubahan baru");
  });

  it("menandai stok dari respons 409 dan menonaktifkan Bayar sampai baris dihapus", async () => {
    fillCart();
    const create = vi.fn(async () => Response.json({ error: { code: "ITEM_UNAVAILABLE", details: { unavailableItemIds: ["edamame"] } } }, { status: 409 }));
    vi.stubGlobal("fetch", mockApi({ onCreate: create }));
    mount(menuUrl);
    await openCart();
    fireEvent.change(screen.getByLabelText("Nama Panggilan"), { target: { value: "Raka" } });
    fireEvent.click(screen.getByRole("button", { name: /bayar •/i }));
    expect(await screen.findByText(/beberapa menu baru saja habis/i)).toBeTruthy();
    expect((screen.getByRole("button", { name: /bayar •/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(screen.getByText("Keranjang masih kosong")).toBeTruthy();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("409 menandai semua varian menu yang habis, tetapi tetap bisa checkout baris lainnya", async () => {
    const cart = createCartStore(qrToken);
    const base = { menuItemId: "edamame", name: "Edamame", imageUrl: null, categorySlug: "sides", basePrice: 15000, quantity: 1 };
    cart.getState().addLine({ ...base, modifiers: [] });
    cart.getState().addLine({ ...base, modifiers: [{ groupId: "topping", groupName: "Tambahan", optionId: "garam", optionLabel: "Garam", extraPrice: 0 }] });
    cart.getState().addLine({ ...base, menuItemId: "gyoza", name: "Gyoza", modifiers: [] });
    const create = vi.fn<(body: unknown) => Promise<Response>>()
      .mockResolvedValueOnce(Response.json({ error: { code: "ITEM_UNAVAILABLE", details: { unavailableItemIds: ["edamame"] } } }, { status: 409 }))
      .mockImplementation(async () => createdResponse());
    vi.stubGlobal("fetch", mockApi({
      onCreate: create,
      onMenu: () => Response.json({ ...menu, items: [...menu.items, { ...menu.items[0], id: "gyoza", name: "Gyoza" }] }),
    }));
    mount(menuUrl);
    await openCart();
    fireEvent.change(screen.getByLabelText("Nama Panggilan"), { target: { value: "Raka" } });
    const pay = () => screen.getByRole<HTMLButtonElement>("button", { name: /bayar •/i });
    fireEvent.click(pay());
    await screen.findByText(/beberapa menu baru saja habis/i);
    expect(localStorage.getItem("koku:orders")).toBeNull();
    expect(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Hapus" })).toHaveLength(2);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tutup" }));
    await openCart();
    expect(pay().disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus" })[0]);
    expect(pay().disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(pay().disabled).toBe(false);
    fireEvent.click(pay());
    await screen.findByRole("timer");
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ items: [{ menuItemId: "gyoza", quantity: 1, selectedModifiers: [] }] }));
  });

  it("tautan tracker PENDING menuju pembayaran tanpa panel demo saat mode demo mati", async () => {
    const fetch = mockApi({ demo: false });
    vi.stubGlobal("fetch", fetch);
    mount(`/order/${id}`);
    await screen.findByRole("timer");
    await waitFor(() => expect(fetch.mock.calls.some(([path]) => path === "/api/config")).toBe(true));
    expect(screen.queryByRole("button", { name: /simulasikan/i })).toBeNull();
  });

  it("menampilkan struk pesanan selesai dan menghapusnya dari daftar pesanan aktif", async () => {
    rememberOrder({ orderId: id, qrToken, createdAt }, fillCart());
    vi.stubGlobal("fetch", mockApi({ detail: {
      ...paid, order: { ...paid.order, displayStatus: "COMPLETED", kitchenStatus: "SERVED" },
    } }));
    mount(`/order/${id}`);
    expect(await screen.findByText(/selesai, selamat menikmati/i)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Struk Digital" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("koku:orders") ?? "[]")).toEqual([]);
  });
});

describe("Pemulihan pesanan aktif", () => {
  it("menyimpan lima pesanan terbaru menurut waktu server dan membuka terbaru per kelompok", async () => {
    const saved = (orderId: string, offset: number) => ({ orderId, qrToken, createdAt: new Date(Date.parse(createdAt) + offset).toISOString() });
    const entries = [saved("pending-new", 6000), saved("paid-old", 2000), saved("paid-new", 5000), saved("pending-old", 4000), saved("pending-mid", 3000), saved("too-old", 1000)];
    for (const entry of entries) rememberOrder(entry, null);
    rememberOrder(entries[3], null);
    expect(JSON.parse(localStorage.getItem("koku:orders") ?? "[]")).toEqual([entries[0], entries[2], entries[3], entries[4], entries[1]]);
    const fetch = mockApi({ onOrder: (orderId) => {
      const detail = orderId.startsWith("paid-") ? paid : pending;
      return Response.json({ ...detail, order: { ...detail.order, id: orderId } });
    } });
    vi.stubGlobal("fetch", fetch);
    mount(menuUrl);
    const payLink = await screen.findByRole("link", { name: /3 pesanan menunggu pembayaran/i });
    const trackLink = await screen.findByRole("link", { name: /2 pesanan sedang diproses/i });
    expect(payLink.getAttribute("href")).toBe("/order/pending-new/pay");
    expect(trackLink.getAttribute("href")).toBe("/order/paid-new");
    expect(fetch.mock.calls.filter(([path]) => path.startsWith("/api/orders/"))).toHaveLength(5);
  });

  it("membuang ketiga status terminal dan hanya melanjutkan polling untuk pesanan aktif", async () => {
    vi.useFakeTimers();
    const states = new Map<string, OrderDetail>([
      [id, pending],
      ["expired", expired],
      ["failed", { ...pending, order: { ...pending.order, paymentStatus: "FAILED", displayStatus: "FAILED" }, payment: null }],
      ["completed", { ...paid, order: { ...paid.order, kitchenStatus: "SERVED", displayStatus: "COMPLETED" } }],
    ]);
    for (const orderId of states.keys()) rememberOrder({ orderId, qrToken, createdAt }, null);
    const fetch = mockApi({ onOrder: (orderId) => {
      const detail = states.get(orderId)!;
      return Response.json({ ...detail, order: { ...detail.order, id: orderId } });
    } });
    vi.stubGlobal("fetch", fetch);
    mount(menuUrl);
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(JSON.parse(localStorage.getItem("koku:orders") ?? "[]")).toEqual([{ orderId: id, qrToken, createdAt }]);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    const checks = fetch.mock.calls.map(([path]) => path).filter((path) => path.startsWith("/api/orders/"));
    expect(checks.filter((path) => path === `/api/orders/${id}`)).toHaveLength(2);
    for (const terminal of ["expired", "failed", "completed"]) {
      expect(checks.filter((path) => path === `/api/orders/${terminal}`)).toHaveLength(1);
    }
  });

  it("menerapkan pengosongan keranjang yang disimpan oleh tab lain ke menu yang sudah terbuka", async () => {
    fillCart();
    vi.stubGlobal("fetch", mockApi());
    mount(menuUrl);
    await openCart();
    const key = `koku:cart:${qrToken}`;
    await act(async () => {
      createCartStore(qrToken).getState().clearCart();
      window.dispatchEvent(new StorageEvent("storage", { key, newValue: localStorage.getItem(key), storageArea: localStorage }));
    });
    expect(screen.getByText("Keranjang masih kosong")).toBeTruthy();
  });
});

describe("Polling pelanggan", () => {
  it("mempertahankan keranjang dan banner saat putus, lalu pulih otomatis tanpa reload", async () => {
    vi.useFakeTimers();
    rememberOrder({ orderId: id, qrToken, createdAt }, fillCart());
    let offline = false;
    let detail = pending;
    function respond(data: MenuResponse | OrderDetail | { items: { id: string; isAvailable: boolean }[] }) {
      if (offline) throw new TypeError("offline");
      return Response.json(data);
    }
    const fetch = mockApi({
      onMenu: () => respond(menu),
      onAvailability: () => respond({ items: [{ id: "edamame", isAvailable: true }] }),
      onOrder: () => respond(detail),
    });
    vi.stubGlobal("fetch", fetch);
    const { client } = mount(menuUrl);
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await advance(30);
    expect(screen.getByRole("link", { name: /bayar sekarang/i })).toBeTruthy();
    offline = true;
    // Jaringan bisa putus sebelum browser mengumumkan event offline.
    act(() => { void client.invalidateQueries({ queryKey: ["menu", qrToken], exact: true }); });
    await advance(3100);
    expect(client.getQueryState(["menu", qrToken])?.status).toBe("error");
    expect(screen.getByRole("button", { name: /lihat keranjang/i })).toBeTruthy();
    act(() => onlineManager.setOnline(false));
    await advance(27_000);
    expect(screen.getAllByText("Koneksi terputus, mencoba lagi…")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /bayar sekarang/i })).toBeTruthy();
    expect(screen.queryByText("Menu gagal dimuat")).toBeNull();

    offline = false;
    detail = paid;
    act(() => onlineManager.setOnline(true));
    await advance(50);
    expect(screen.queryByText("Koneksi terputus, mencoba lagi…")).toBeNull();
    expect(screen.getByRole("link", { name: /lihat status/i }).getAttribute("href")).toBe(`/order/${id}`);
    expect(createCartStore(qrToken).getState().lines).toEqual([]);
  });

  it("pindah tab menjeda, kembali langsung meminta status, jeda gagal berlipat, dan status akhir berhenti", async () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get");
    const key = ["poll-test"];
    const request = vi.fn<(signal: AbortSignal) => Promise<string>>().mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("working").mockResolvedValue("done");
    const client = new QueryClient();
    clients.push(client);
    function Probe() {
      const visible = usePageVisible();
      const query = useQuery(scheduledQuery({ key, interval: 2500, request, visible, stop: (status) => status === "done" }));
      const failures = pollingFailures(client, key);
      return createElement("p", {}, query.isError && failures >= 2 ? "Koneksi terputus" : query.data ?? "Memuat");
    }
    render(createElement(QueryClientProvider, { client }, createElement(Probe)));
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await advance(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Koneksi terputus")).toBeNull();
    await advance(4998);
    expect(request).toHaveBeenCalledTimes(1);
    await advance(2);
    expect(request).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Koneksi terputus")).toBeTruthy();
    await advance(9998);
    expect(request).toHaveBeenCalledTimes(2);

    hidden.mockReturnValue(true);
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    await advance(30_000);
    expect(request).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(false);
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    await advance(1);
    expect(request).toHaveBeenCalledTimes(3);
    expect(screen.queryByText("Koneksi terputus")).toBeNull();
    await advance(2500);
    expect(request).toHaveBeenCalledTimes(4);
    expect(screen.getByText("done")).toBeTruthy();
    await advance(30_000);
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("tidak memulai permintaan kedua jika polling sebelumnya belum selesai", async () => {
    vi.useFakeTimers();
    let finish!: (detail: string) => void;
    const request = vi.fn(() => new Promise<string>((resolve) => { finish = resolve; }));
    const client = new QueryClient();
    clients.push(client);
    function Probe() {
      useQuery(scheduledQuery({ key: ["poll-slow"], interval: 2500, request, visible: true }));
      return null;
    }
    render(createElement(QueryClientProvider, { client }, createElement(Probe)));
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => { finish("working"); });
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe("State loading, error, dan empty", () => {
  it("menampilkan empty state menu lalu memuat ulang saat Coba Lagi", async () => {
    let empty = true;
    vi.stubGlobal("fetch", mockApi({ onMenu: () => Response.json(empty ? { ...menu, items: [] } : menu) }));
    mount(menuUrl);
    expect(await screen.findByRole("heading", { name: "Menu belum tersedia" })).toBeTruthy();
    empty = false;
    fireEvent.click(screen.getByRole("button", { name: "Coba Lagi" }));
    expect(await screen.findByRole("button", { name: /tambah edamame/i })).toBeTruthy();
  });

  it("menampilkan error menu dan memulihkan tampilan lewat Coba Lagi", async () => {
    let failed = true;
    vi.stubGlobal("fetch", mockApi({ onMenu: () => failed
      ? Response.json({ error: { code: "INTERNAL_ERROR", message: "Gagal." } }, { status: 500 })
      : Response.json(menu) }));
    mount(menuUrl);
    expect(await screen.findByRole("heading", { name: "Menu gagal dimuat" }, { timeout: 5000 })).toBeTruthy();
    failed = false;
    fireEvent.click(screen.getByRole("button", { name: "Coba Lagi" }));
    expect(await screen.findByRole("button", { name: /tambah edamame/i })).toBeTruthy();
  });

  it("menampilkan kegagalan mode demo di layar pembayaran tanpa tombol simulasi", async () => {
    vi.stubGlobal("fetch", mockApi({ onConfig: () => Response.json({ error: { code: "INTERNAL_ERROR", message: "Gagal." } }, { status: 500 }) }));
    mount(payUrl);
    expect(await screen.findByRole("heading", { name: "Mode demo gagal diperiksa" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /simulasikan pembayaran berhasil/i })).toBeNull();
  });

  it("menutup keranjang dengan tombol Escape", async () => {
    fillCart();
    vi.stubGlobal("fetch", mockApi());
    mount(menuUrl);
    await openCart();
    await act(async () => { fireEvent.keyDown(document, { key: "Escape" }); });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
