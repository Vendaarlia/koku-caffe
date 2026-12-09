import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { ApiError, fetchConfig, simulatePayment } from "../lib/api";
import type { OrderDetail } from "../lib/api";
import { formatRupiah, paymentMethodLabel } from "../lib/format";
import { orderKey } from "../lib/orderQueries";
import { usePageVisible } from "../lib/polling";
import { remainingPaymentSeconds } from "../lib/serverClock";
import { orderButtonClass, orderCardClass } from "./OrderShell";

function Countdown({ expiresAt, serverTime }: { expiresAt: string; serverTime: string }) {
  const visible = usePageVisible();
  const [seconds, setSeconds] = useState(() => remainingPaymentSeconds(expiresAt));

  useEffect(() => {
    function tick() { setSeconds(remainingPaymentSeconds(expiresAt)); }
    if (!visible) return;
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [expiresAt, serverTime, visible]);

  const min = String(Math.floor(seconds / 60)).padStart(2, "0");
  const sec = String(seconds % 60).padStart(2, "0");
  return (
    <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-washi px-4 py-3 text-left">
      <p id="payment-timer-label" className="text-xs font-semibold text-muted">{seconds === 0 ? "Memeriksa status pembayaran…" : "Sisa waktu pembayaran"}</p>
      <p role="timer" aria-labelledby="payment-timer-label" className={`text-lg font-bold tabular-nums ${seconds < 120 ? "text-crimson" : "text-ink"}`}>
        {min}:{sec}
      </p>
    </div>
  );
}

export function PaymentScreen({ detail, refresh }: { detail: OrderDetail; refresh: () => void }) {
  const { order, payment, serverTime } = detail;
  const config = useQuery({ queryKey: ["config"], queryFn: fetchConfig, staleTime: 60_000 });
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const method = paymentMethodLabel[order.paymentMethod];

  async function pay() {
    if (lock.current || config.data?.demoMode !== true) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const { order: paid } = await simulatePayment(order.id);
      const key = orderKey(order.id);
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData<OrderDetail>(key, (latest) => latest ? { ...latest, order: paid, payment: null } : undefined);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Simulasi belum bisa dilakukan. Coba lagi.");
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 404)) refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <section className={`${orderCardClass} text-center`}>
        <p className="text-xs font-semibold tracking-widest text-vermilion">{order.orderNumber}</p>
        <h2 className="mt-2 text-lg font-bold text-ink">Menunggu Pembayaran</h2>
        <p className="mt-1 text-3xl font-extrabold text-ink tabular-nums">{formatRupiah(order.grandTotal)}</p>
        <p className="mt-1 text-sm font-medium text-muted">{method} · Metode terkunci</p>
        <Countdown expiresAt={order.expiresAt} serverTime={serverTime} />
      </section>

      <section className={`${orderCardClass} text-center`} aria-label={`Pembayaran ${method}`}>
        <h2 className="text-base font-bold">{method}</h2>
        {payment?.qrString ? (
          <QRCodeSVG value={payment.qrString} size={192} marginSize={4} title={`Kode QR ${payment.provider === "MOCK" ? "simulasi " : ""}${method}`} role="img" className="mx-auto mt-2 max-w-full" />
        ) : payment?.qrUrl ? (
          <img src={payment.qrUrl} alt={`Kode QR ${method}`} width={192} height={192} className="mx-auto mt-2 max-w-full rounded-xl bg-white p-2" />
        ) : null}
        {payment?.deeplinkUrl ? (
          <a href={payment.deeplinkUrl} className={`${orderButtonClass} mt-3 w-full no-underline`} rel="noreferrer">
            Buka aplikasi {method}
          </a>
        ) : null}
        {payment && (payment.qrString || payment.qrUrl || payment.deeplinkUrl) ? (
          <p className="mt-2 text-xs text-muted">
            {payment.provider === "MOCK"
              ? order.paymentMethod === "QRIS"
                ? "QR simulasi · tidak untuk pembayaran sungguhan"
                : "Simulasi e-wallet"
              : "Pindai atau buka aplikasi untuk menyelesaikan pembayaran."}
          </p>
        ) : (
          <p role="status" className="mt-2 text-sm text-muted">Kode pembayaran tidak tersedia.</p>
        )}
      </section>

      {config.isPending ? (
        <p role="status" className="text-center text-xs font-semibold text-muted">Memeriksa mode demo…</p>
      ) : null}
      {config.isError ? (
        <section className={`${orderCardClass} text-center`} role="alert">
          <h2 className="text-base font-bold">Mode demo gagal diperiksa</h2>
          <p className="mt-1 text-sm text-muted">Panel simulasi mungkin tidak muncul. Periksa koneksi lalu coba lagi.</p>
          <button type="button" onClick={() => void config.refetch()} className={`${orderButtonClass} mt-3`}>Coba Lagi</button>
        </section>
      ) : null}

      {config.data?.demoMode === true ? (
        <section className="rounded-3xl border border-amber-warning/40 bg-[#FBF3E3] p-5">
          <h2 className="text-xs font-bold tracking-wide text-[#704C15]">SANDBOX / PORTFOLIO DEMO MODE</h2>
          <button type="button" onClick={() => void pay()} disabled={busy} className={`${orderButtonClass} mt-3 w-full`}>
            {busy ? "Memproses simulasi…" : "Simulasikan Pembayaran Berhasil"}
          </button>
          {error ? <p role="alert" className="mt-2 text-sm font-semibold text-crimson">{error}</p> : null}
        </section>
      ) : null}
    </>
  );
}
