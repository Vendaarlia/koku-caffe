import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router";
import { ConnectionNotice, OrderShell, orderButtonClass, orderCardClass } from "../components/OrderShell";
import { OrderTracker } from "../components/OrderTracker";
import { PaymentScreen } from "../components/PaymentScreen";
import { ApiError } from "../lib/api";
import { menuPath, orderPath, useOrderPolling } from "../lib/orderQueries";
import { forgetOrder, reconcileOrder } from "../stores/activeOrdersStore";

export default function OrderPage({ view }: { view: "payment" | "tracker" }) {
  const { id = "" } = useParams();
  const { query, disconnected } = useOrderPolling(id, view);
  const { data, error, refetch } = query;
  const notFound = !id || (error instanceof ApiError && error.status === 404);

  useEffect(() => {
    if (notFound && id) forgetOrder(id);
    else if (data) reconcileOrder(data);
  }, [id, data, notFound]);

  function refresh() { void refetch({ cancelRefetch: false }); }

  if (notFound) return (
    <OrderShell>
      <section className={`${orderCardClass} text-center`}>
        <h2 className="text-lg font-bold">Pesanan tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted">Periksa kembali tautan pesanan Anda.</p>
        <Link to="/" className={`${orderButtonClass} mt-4`}>Kembali ke Awal</Link>
      </section>
    </OrderShell>
  );

  if (!data) return (
    <OrderShell>
      {disconnected ? <ConnectionNotice /> : null}
      <section className={`${orderCardClass} text-center`} aria-busy={query.isPending}>
        {query.isError ? (
          <>
            <h2 className="text-lg font-bold">Pesanan gagal dimuat</h2>
            <button type="button" className={`${orderButtonClass} mt-4`} onClick={refresh} disabled={query.isFetching}>Coba Lagi</button>
          </>
        ) : <p role="status" className="text-sm font-semibold text-muted">Memuat pesanan…</p>}
      </section>
    </OrderShell>
  );

  const { order, table } = data;
  if (order.paymentStatus === "PAID" && view === "payment") return <Navigate replace to={orderPath(id)} />;
  if (order.paymentStatus === "PENDING" && view === "tracker") return <Navigate replace to={orderPath(id, true)} />;

  const expired = order.paymentStatus === "EXPIRED";
  const failed = order.paymentStatus === "FAILED";
  return (
    <OrderShell tableNumber={table.tableNumber}>
      {disconnected ? <ConnectionNotice /> : null}
      {expired || failed ? (
        <section className={`${orderCardClass} text-center`}>
          <p className="text-xs font-semibold tracking-widest text-vermilion">{order.orderNumber}</p>
          <div aria-hidden="true" className="mx-auto mt-4 grid size-11 place-items-center rounded-full bg-[#FDF2F1] text-xl font-bold text-crimson">{expired ? "◷" : "!"}</div>
          <h2 className="mt-2 text-lg font-bold">{expired ? "Pembayaran Kedaluwarsa" : "Pembayaran Gagal"}</h2>
          <p className="mt-2 text-sm text-muted">{expired ? "Waktu pembayaran habis" : "Pembayaran gagal. Anda dapat kembali ke menu untuk mencoba lagi."}</p>
          <Link to={menuPath(table.qrToken)} className={`${orderButtonClass} mt-4`}>{expired ? "Buat Ulang Pesanan" : "Coba Pesan Lagi"}</Link>
        </section>
      ) : view === "payment" ? <PaymentScreen key={id} detail={data} refresh={refresh} /> : <OrderTracker detail={data} />}
    </OrderShell>
  );
}