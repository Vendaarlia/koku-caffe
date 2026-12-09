import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router";
import { ApiError } from "../lib/api";
import { orderKey, orderPath, orderPollingOptions } from "../lib/orderQueries";
import { pollingFailures, usePageVisible } from "../lib/polling";
import { forgetOrder, reconcileOrder, useSavedOrders } from "../stores/activeOrdersStore";
import { useCartApi } from "../stores/cartContext";
import { ConnectionNotice } from "./OrderShell";

function isMissing(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

export function ActiveOrderBanner({ qrToken, menuDisconnected }: { qrToken: string; menuDisconnected: boolean }) {
  const saved = useSavedOrders();
  const visible = usePageVisible();
  const client = useQueryClient();
  const cart = useCartApi();
  const statuses = useQueries({ queries: saved.map(({ orderId }) => orderPollingOptions(orderId, "banner", visible)) });

  useEffect(() => {
    statuses.forEach(({ data, error }, index) => {
      if (isMissing(error)) forgetOrder(saved[index].orderId);
      else if (data) reconcileOrder(data, { qrToken, store: cart });
    });
  }, [statuses, saved, qrToken, cart]);

  // Pertahankan status terakhir saat koneksi putus, tetapi jangan tampilkan order yang tidak ditemukan.
  const details = statuses.flatMap(({ data, error }) => data && !isMissing(error) ? [data.order] : []);
  const pending = details.filter(({ displayStatus }) => displayStatus === "AWAITING_PAYMENT");
  const processing = details.filter(({ displayStatus }) => displayStatus === "RECEIVED" || displayStatus === "COOKING" || displayStatus === "READY");
  const disconnected = statuses.some((result, index) => result.isError && pollingFailures(client, orderKey(saved[index].orderId)) >= 2);

  return (
    <>
      {disconnected || menuDisconnected ? <ConnectionNotice /> : null}
      {pending.length > 0 ? (
        <Link to={orderPath(pending[0].id, true)} className="mb-2 flex min-h-11 items-center rounded-xl border border-amber-warning/40 bg-[#FBF3E3] px-3 py-2 text-xs font-semibold text-[#704C15] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none">
          {pending.length} Pesanan Menunggu Pembayaran • Bayar Sekarang →
        </Link>
      ) : null}
      {processing.length > 0 ? (
        <Link to={orderPath(processing[0].id)} className="mb-2 flex min-h-11 items-center rounded-xl border border-matcha/30 bg-[#EEF3ED] px-3 py-2 text-xs font-semibold text-matcha focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none">
          {processing.length} Pesanan Sedang Diproses • Lihat Status →
        </Link>
      ) : null}
    </>
  );
}
