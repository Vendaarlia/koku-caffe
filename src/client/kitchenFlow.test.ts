// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KitchenStatus } from "../db/schema";
import type { KitchenMenu, KitchenTicket } from "../shared/kitchen";
import App from "./App";
import { kitchenOrdersKey } from "./lib/kitchenQueries";

const time = "2026-12-09T08:15:00.000Z";
const ticket: KitchenTicket = {
  id: "ord_test", orderNumber: "KC-2345", tableNumber: "04", customerName: "Raka", kitchenStatus: "WAITING",
  paidAt: time, preparingAt: null, readyAt: null, itemCount: 2,
  items: [{ name: "Ramen", quantity: 2, modifiers: ["Telur Onsen"], notes: "Tanpa daun bawang" }],
};
const stock: KitchenMenu = {
  categories: [{ id: "cat", name: "Sides", slug: "sides", sortOrder: 1 }],
  items: [{ id: "edamame", categoryId: "cat", name: "Edamame", price: 15000, isAvailable: true }],
  serverTime: time,
};
const empty = () => new Response(null, { status: 204 });
const denied = () => Response.json({ error: { code: "UNAUTHORIZED", message: "Sesi staf berakhir." } }, { status: 401 });
const clients: QueryClient[] = [];

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: ["/kitchen"] }, createElement(App))));
  return client;
}

function stubKitchen(options: {
  authenticated?: boolean;
  demo?: boolean;
  orders?: () => Response;
  onLogin?: (body: unknown) => Response;
  onStatus?: (body: { from: KitchenStatus; to: KitchenStatus }) => Response;
  onStock?: (body: { isAvailable: boolean }) => Promise<Response>;
} = {}) {
  let authenticated = options.authenticated ?? true;
  let rows = [ticket];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/config") return Response.json({ demoMode: options.demo ?? true });
    if (url === "/api/kitchen/session") return authenticated ? Response.json({ authenticated }) : denied();
    if (url === "/api/kitchen/auth/login" || url === "/api/kitchen/auth/demo") {
      const response = options.onLogin?.(init?.body ? JSON.parse(String(init.body)) : null) ?? empty();
      authenticated = response.ok;
      return response;
    }
    if (url === "/api/kitchen/auth/logout") {
      authenticated = false;
      return empty();
    }
    if (url === "/api/kitchen/orders") return options.orders?.() ?? Response.json({ orders: rows, serverTime: time });
    if (url.endsWith("/status")) {
      const body = JSON.parse(String(init?.body)) as { from: KitchenStatus; to: KitchenStatus };
      if (options.onStatus) return options.onStatus(body);
      rows = body.to === "SERVED" ? [] : [{ ...ticket, kitchenStatus: body.to }];
      return Response.json({ id: ticket.id, kitchenStatus: body.to });
    }
    if (url === "/api/kitchen/menu") return Response.json(stock);
    if (url.endsWith("/stock")) return options.onStock?.(JSON.parse(String(init?.body))) ?? Response.json({ id: "edamame", isAvailable: false });
    throw new Error(`URL tidak diharapkan: ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

beforeEach(() => { vi.spyOn(document, "hidden", "get").mockReturnValue(false); });
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Dashboard dapur", () => {
  it("meminta PIN, mengirim aksi dengan from yang tepat, dan menghapus pesanan yang sudah diantar", async () => {
    const login = vi.fn(() => empty());
    const fetch = stubKitchen({ authenticated: false, demo: false, onLogin: login });
    mount();
    const pin = await screen.findByLabelText("PIN Dapur");
    expect(fetch.mock.calls.some(([path]) => path === "/api/kitchen/orders")).toBe(false);
    expect(screen.queryByRole("button", { name: /masuk mode demo/i })).toBeNull();
    for (const digit of "1234") fireEvent.click(screen.getByRole("button", { name: digit }));
    expect((pin as HTMLInputElement).type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    const first = await screen.findByRole("article", { name: "Pesanan KC-2345" });
    expect(login).toHaveBeenCalledWith({ pin: "1234" });
    expect(within(first).getByText("MEJA 04")).toBeTruthy();
    expect(within(first).getByText("Telur Onsen")).toBeTruthy();
    expect(within(first).getByText(/Tanpa daun bawang/i)).toBeTruthy();
    expect(within(first).getByRole("timer")).toBeTruthy();
    expect(document.title).toBe("(1) Koku Kitchen");
    expect(screen.getByRole("button", { name: "Suara" }).getAttribute("aria-pressed")).toBe("false");
    for (const action of ["Mulai Masak", "Tandai Siap", "Sudah Diantar"]) {
      const button = await screen.findByRole("button", { name: action });
      await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(button);
    }
    await screen.findByText(/belum ada pesanan/i);
    const bodies = fetch.mock.calls.filter(([path]) => path.endsWith("/status")).map(([, request]) => JSON.parse(String(request?.body)));
    expect(bodies).toEqual([{ from: "WAITING", to: "PREPARING" }, { from: "PREPARING", to: "READY" }, { from: "READY", to: "SERVED" }]);
    fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
    await screen.findByLabelText("PIN Dapur");
  });

  it("menampilkan pesan PIN salah dan waktu tunggu saat dibatasi", async () => {
    const login = vi.fn().mockReturnValueOnce(Response.json({ error: { code: "INVALID_PIN", message: "PIN salah." } }, { status: 401 }))
      .mockReturnValueOnce(Response.json({ error: { code: "TOO_MANY_ATTEMPTS", message: "Terlalu banyak percobaan PIN." } }, { status: 429, headers: { "Retry-After": "12" } }));
    stubKitchen({ authenticated: false, onLogin: login });
    mount();
    const input = await screen.findByLabelText("PIN Dapur");
    expect(await screen.findByRole("button", { name: "Masuk Mode Demo Staff" })).toBeTruthy();
    fireEvent.change(input, { target: { value: "0000" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    expect(await screen.findByText("PIN salah.")).toBeTruthy();
    fireEvent.change(input, { target: { value: "0000" } });
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
    expect(await screen.findByText("Coba lagi dalam 12 detik.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Masuk" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("memuat ulang antrean pada 409 dan kembali ke PIN saat sesi polling kedaluwarsa", async () => {
    let state: "WAITING" | "PREPARING" | "expired" = "WAITING";
    stubKitchen({
      orders: () => state === "expired" ? denied() : Response.json({ orders: [{ ...ticket, kitchenStatus: state }], serverTime: time }),
      onStatus: () => {
        state = "PREPARING";
        return Response.json({ error: { code: "STATUS_CONFLICT", details: { currentStatus: "PREPARING" } } }, { status: 409 });
      },
    });
    const client = mount();
    fireEvent.click(await screen.findByRole("button", { name: "Mulai Masak" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Tiket sudah diperbarui.");
    await waitFor(() => expect((screen.getByRole("button", { name: "Tandai Siap" }) as HTMLButtonElement).disabled).toBe(false));
    state = "expired";
    await act(() => client.invalidateQueries({ queryKey: kitchenOrdersKey }));
    expect(await screen.findByLabelText("PIN Dapur")).toBeTruthy();
  });

  it("perubahan stok langsung terlihat, lalu kembali ke nilai awal jika gagal", async () => {
    let fail!: (response: Response) => void;
    const result = new Promise<Response>((resolve) => { fail = resolve; });
    const patch = vi.fn(() => result);
    const fetch = stubKitchen({ onStock: patch });
    mount();
    await screen.findByRole("button", { name: "Mulai Masak" });
    expect(fetch.mock.calls.some(([path]) => path === "/api/kitchen/menu")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Stok Menu" }));
    const toggle = await screen.findByRole("switch", { name: /edamame/i });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(patch).toHaveBeenCalledWith({ isAvailable: false });
    await act(async () => { fail(Response.json({ error: { message: "Tidak bisa mengubah stok." } }, { status: 500 })); });
    expect((await screen.findByRole("alert")).textContent).toBe("Tidak bisa mengubah stok.");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("pembaruan 4 detik menyorot dua tiket baru dan hanya memainkan satu nada untuk keduanya", async () => {
    vi.useFakeTimers();
    let rows = [ticket];
    const oscillator = vi.fn(() => ({ frequency: { setValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() }));
    vi.stubGlobal("AudioContext", class {
      state = "running";
      currentTime = 0;
      destination = {};
      createOscillator = oscillator;
      createGain() { return { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }; }
      async resume() { /* browser gesture */ }
      async close() { /* cleanup */ }
    });
    const fetch = stubKitchen({ orders: () => Response.json({ orders: rows, serverTime: new Date().toISOString() }) });
    mount();
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await advance(50);
    expect(screen.queryByText("BARU")).toBeNull();
    const sound = screen.getByRole("button", { name: "Suara" });
    await act(async () => { fireEvent.click(sound); });
    expect(sound.getAttribute("aria-pressed")).toBe("true");
    rows = [...rows, { ...ticket, id: "a", orderNumber: "KC-AAAA" }, { ...ticket, id: "b", orderNumber: "KC-BBBB" }];
    await advance(4000);
    expect(fetch.mock.calls.filter(([url]) => url === "/api/kitchen/orders")).toHaveLength(2);
    expect(screen.getAllByText("BARU")).toHaveLength(2);
    expect(oscillator).toHaveBeenCalledTimes(1);
    await advance(11_000);
    expect(screen.queryByText("BARU")).toBeNull();
    expect(oscillator).toHaveBeenCalledTimes(1);
    expect(document.title).toBe("(3) Koku Kitchen");
  });
});

describe("State dashboard dapur", () => {
  it("menampilkan empty state saat belum ada pesanan dibayar", async () => {
    stubKitchen({ orders: () => Response.json({ orders: [], serverTime: time }) });
    mount();
    expect(await screen.findByText("Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini.")).toBeTruthy();
    expect(document.title).toBe("(0) Koku Kitchen");
  });

  it("menampilkan error antrean dan memulihkan lewat Coba Lagi", async () => {
    let failed = true;
    stubKitchen({ orders: () => failed
      ? Response.json({ error: { code: "INTERNAL_ERROR", message: "Gagal." } }, { status: 500 })
      : Response.json({ orders: [ticket], serverTime: time }) });
    mount();
    expect(await screen.findByText("Antrean gagal dimuat.")).toBeTruthy();
    failed = false;
    fireEvent.click(screen.getByRole("button", { name: "Coba Lagi" }));
    expect(await screen.findByRole("heading", { name: "MEJA 04" })).toBeTruthy();
  });
});
