import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { KitchenStatus } from "../../../db/schema";
import { KITCHEN_ORDERS_POLL_MS, KITCHEN_STOCK_POLL_MS } from "../../../shared/constants";
import type { KitchenMenu, KitchenOrders, KitchenStockItem, KitchenTicket } from "../../../shared/kitchen";
import { ApiError, fetchKitchenMenu, fetchKitchenOrders, kitchenLogout, setKitchenOrderStatus, setKitchenStock } from "../../lib/api";
import { kitchenOrdersKey as orderKey, kitchenStockKey as stockKey } from "../../lib/kitchenQueries";
import { pollingFailures, scheduledQuery, usePageVisible } from "../../lib/polling";
import { serverNow } from "../../lib/serverClock";
import { ConnectionNotice } from "../OrderShell";
import { KitchenBoard } from "./KitchenBoard";
import { KitchenStock } from "./KitchenStock";
import { useKitchenAlerts } from "./useKitchenAlerts";

const headerButton = "min-h-11 rounded-full border px-4 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50";

function useEdits<T>() {
  const pending = useRef(new Map<string, T>());
  const [edits, setEdits] = useState<ReadonlyMap<string, T>>(new Map());
  return {
    edits,
    begin(id: string, value: T) {
      if (pending.current.has(id)) return false;
      pending.current.set(id, value);
      setEdits(new Map(pending.current));
      return true;
    },
    end(id: string) {
      pending.current.delete(id);
      setEdits(new Map(pending.current));
    },
  };
}

function message(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function unauthorized(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

function FetchState({ label, failed, retry }: { label: string; failed: boolean; retry: () => void }) {
  return (
    <div className="rounded-2xl border border-warm-border bg-surface p-5 text-sm">
      <p role="status">{failed ? `${label} gagal dimuat.` : `Memuat ${label.toLowerCase()}…`}</p>
      {failed ? <button type="button" className={`${headerButton} mt-3 border-warm-border`} onClick={retry}>Coba Lagi</button> : null}
    </div>
  );
}

export function KitchenDashboard({ onSessionEnded }: { onSessionEnded: () => void }) {
  const [tab, setTab] = useState<"orders" | "stock">("orders");
  const [toast, setToast] = useState<{ text: string } | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [now, setNow] = useState(serverNow);
  const alive = useRef(true);
  const visible = usePageVisible();
  const client = useQueryClient();
  const statusEdits = useEdits<KitchenStatus>();
  const stockEdits = useEdits<boolean>();
  const queue = useQuery(scheduledQuery({ key: orderKey, request: fetchKitchenOrders, interval: KITCHEN_ORDERS_POLL_MS, visible }));
  const stock = useQuery(scheduledQuery({ key: stockKey, request: fetchKitchenMenu, interval: KITCHEN_STOCK_POLL_MS, visible: visible && tab === "stock" }));
  const { sound, toggleSound, newUntil } = useKitchenAlerts(queue.data?.orders);
  const expired = unauthorized(queue.error) || unauthorized(stock.error);

  useEffect(() => { if (expired) onSessionEnded(); }, [expired, onSessionEnded]);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (!visible || tab !== "orders") return;
    const tick = () => setNow(serverNow());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [visible, tab, queue.data?.serverTime]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const tickets = (queue.data?.orders ?? []).flatMap((ticket) => {
    const target = statusEdits.edits.get(ticket.id);
    return target === "SERVED" ? [] : [{ ...ticket, kitchenStatus: target ?? ticket.kitchenStatus }];
  });
  const waiting = tickets.filter((ticket) => ticket.kitchenStatus === "WAITING").length;
  useEffect(() => {
    const previous = document.title;
    document.title = `(${waiting}) Koku Kitchen`;
    return () => { document.title = previous; };
  }, [waiting]);

  async function changeStatus(ticket: KitchenTicket, to: KitchenStatus) {
    if (!statusEdits.begin(ticket.id, to)) return;
    try {
      const updated = await setKitchenOrderStatus(ticket.id, ticket.kitchenStatus, to);
      if (!alive.current) return;
      await client.cancelQueries({ queryKey: orderKey, exact: true });
      if (!alive.current) return;
      const { kitchenStatus, preparingAt, readyAt } = updated;
      client.setQueryData<KitchenOrders>(orderKey, (old) => old && ({ ...old, orders: old.orders.flatMap((row) => {
        if (row.id !== ticket.id) return [row];
        if (kitchenStatus === "SERVED") return [];
        return [{ ...row, kitchenStatus, preparingAt: preparingAt === undefined ? row.preparingAt : preparingAt, readyAt: readyAt === undefined ? row.readyAt : readyAt }];
      }) }));
      void queue.refetch({ cancelRefetch: false });
    } catch (error) {
      if (!alive.current) return;
      if (unauthorized(error)) onSessionEnded();
      else {
        setToast({ text: error instanceof ApiError && error.code === "STATUS_CONFLICT" ? "Tiket sudah diperbarui." : message(error, "Status belum berhasil diubah.") });
        if (error instanceof ApiError && error.status === 409) void queue.refetch({ cancelRefetch: true });
      }
    } finally {
      if (alive.current) statusEdits.end(ticket.id);
    }
  }

  async function changeStock(item: KitchenStockItem) {
    if (!stockEdits.begin(item.id, !item.isAvailable)) return;
    try {
      const result = await setKitchenStock(item.id, !item.isAvailable);
      if (!alive.current) return;
      await client.cancelQueries({ queryKey: stockKey, exact: true });
      if (!alive.current) return;
      client.setQueryData<KitchenMenu>(stockKey, (old) => old && ({ ...old, items: old.items.map((row) => row.id === item.id ? { ...row, ...result } : row) }));
      void client.invalidateQueries({ queryKey: stockKey, exact: true });
    } catch (error) {
      if (!alive.current) return;
      if (unauthorized(error)) onSessionEnded();
      else {
        setToast({ text: message(error, "Stok belum berhasil diubah.") });
        void client.invalidateQueries({ queryKey: stockKey, exact: true });
      }
    } finally {
      if (alive.current) stockEdits.end(item.id);
    }
  }

  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try { await kitchenLogout(); onSessionEnded(); }
    catch (error) {
      if (unauthorized(error)) onSessionEnded();
      else setToast({ text: message(error, "Belum berhasil keluar. Coba lagi.") });
    } finally { if (alive.current) setLogoutBusy(false); }
  }

  const panel = tab === "orders" ? queue : stock;
  const disconnected = panel.isError && pollingFailures(client, tab === "orders" ? orderKey : stockKey) >= 2;
  const optimisticMenu = stock.data && { ...stock.data, items: stock.data.items.map((item) => ({ ...item, isAvailable: stockEdits.edits.get(item.id) ?? item.isAvailable })) };

  if (expired) return null;
  return (
    <div className="min-h-dvh bg-washi">
      <header className="sticky top-0 z-10 border-b border-warm-border bg-washi/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div><p className="text-xs font-bold tracking-widest text-[#B32E19] uppercase">Koku Caffe · Staf</p><h1 className="text-xl font-extrabold">Koku Kitchen</h1></div>
          <nav aria-label="Tampilan dapur" className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTab("orders")} aria-pressed={tab === "orders"} className={`${headerButton} ${tab === "orders" ? "border-ink bg-ink text-white" : "border-warm-border bg-surface"}`}>Antrean Pesanan</button>
            <button type="button" onClick={() => setTab("stock")} aria-pressed={tab === "stock"} className={`${headerButton} ${tab === "stock" ? "border-ink bg-ink text-white" : "border-warm-border bg-surface"}`}>Stok Menu</button>
          </nav>
          <div className="flex gap-2">
            <button type="button" aria-pressed={sound} onClick={() => void toggleSound().catch(() => setToast({ text: "Suara tidak dapat diaktifkan di browser ini." }))} className={`${headerButton} ${sound ? "border-matcha bg-[#EEF3ED] text-matcha" : "border-warm-border bg-surface"}`}><span aria-hidden="true">🔔 </span>Suara</button>
            <button type="button" disabled={logoutBusy} onClick={() => void logout()} className={`${headerButton} border-warm-border bg-surface`}>Keluar</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-4 lg:px-6">
        {disconnected ? <ConnectionNotice /> : null}
        {toast ? <p role="alert" className="mb-3 rounded-xl border border-crimson/30 bg-[#FDF2F1] px-4 py-3 text-sm font-semibold text-crimson">{toast.text}</p> : null}
        {tab === "orders" ? (
          queue.data ? <KitchenBoard tickets={tickets} now={now} newUntil={newUntil} busy={statusEdits.edits} onChange={(ticket, to) => void changeStatus(ticket, to)} />
            : <FetchState label="Antrean" failed={queue.isError} retry={() => void queue.refetch({ cancelRefetch: false })} />
        ) : optimisticMenu ? <KitchenStock menu={optimisticMenu} busy={stockEdits.edits} onChange={(item) => void changeStock(item)} />
          : <FetchState label="Stok menu" failed={stock.isError} retry={() => void stock.refetch({ cancelRefetch: false })} />}
      </main>
    </div>
  );
}
