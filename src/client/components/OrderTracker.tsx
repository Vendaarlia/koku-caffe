import { Link } from "react-router";
import { PB1_PERCENT } from "../../shared/constants";
import type { OrderDetail } from "../lib/api";
import { formatRupiah, formatWib, paymentMethodLabel } from "../lib/format";
import { menuPath } from "../lib/orderQueries";
import { orderButtonClass, orderCardClass } from "./OrderShell";

const stages = [
  { status: "RECEIVED", label: "Pesanan Diterima" },
  { status: "COOKING", label: "Sedang Dimasak" },
  { status: "READY", label: "Siap Diantar" },
] as const;

export function OrderTracker({ detail }: { detail: OrderDetail }) {
  const { order, table, items } = detail;
  const completed = order.displayStatus === "COMPLETED";
  const active = completed ? stages.length - 1 : stages.findIndex(({ status }) => status === order.displayStatus);

  return (
    <>
      <section className={orderCardClass}>
        <p className="text-xs font-semibold tracking-widest text-vermilion">{order.orderNumber} • Meja {table.tableNumber}</p>
        <h2 className="mt-2 text-xl font-bold">Status Pesanan</h2>
        <p className="mt-1 text-sm text-muted">{order.customerName}</p>
        <ol aria-label="Tahap pesanan" className="mt-5 grid grid-cols-3 gap-2">
          {stages.map(({ status, label }, index) => (
            <li key={status} aria-current={index === active && !completed ? "step" : undefined} className={`flex flex-col items-center gap-2 rounded-xl p-2 text-center text-xs font-semibold ${index <= active ? "bg-[#EEF3ED] text-matcha" : "bg-washi text-muted"}`}>
              <span className={`grid size-7 place-items-center rounded-full ${index <= active ? "bg-matcha text-white" : "bg-warm-border text-ink"}`} aria-hidden="true">
                {index < active || completed ? "✓" : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        {completed ? <p role="status" className="mt-4 text-center text-sm font-semibold text-matcha">Selesai, selamat menikmati 🍜</p> : null}
      </section>

      <section className={orderCardClass}>
        <h2 className="text-lg font-bold">Struk Digital</h2>
        <ul className="mt-3 divide-y divide-warm-border">
          {items.map((item, index) => (
            <li key={index} className="flex justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-semibold [overflow-wrap:anywhere]">{item.quantity}× {item.name}</p>
                {item.modifiers.map((modifier, i) => (
                  <p key={i} className="mt-1 text-xs text-muted">{modifier.groupName}: {modifier.optionLabel}{modifier.extraPrice > 0 ? ` (+${formatRupiah(modifier.extraPrice)})` : ""}</p>
                ))}
                {item.notes ? <p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">Catatan: {item.notes}</p> : null}
              </div>
              <p className="shrink-0 font-bold tabular-nums">{formatRupiah(item.lineTotal)}</p>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-warm-border pt-3 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Subtotal</dt><dd>{formatRupiah(order.subtotal)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">PB1 ({PB1_PERCENT}%)</dt><dd>{formatRupiah(order.taxAmount)}</dd></div>
          <div className="flex justify-between gap-3 text-base font-bold"><dt>Total</dt><dd>{formatRupiah(order.grandTotal)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-warm-border pt-3"><dt className="text-muted">Metode Bayar</dt><dd>{paymentMethodLabel[order.paymentMethod]}</dd></div>
          {order.paidAt ? <div className="flex justify-between gap-3"><dt className="text-muted">Waktu Bayar</dt><dd className="text-right"><time dateTime={order.paidAt}>{formatWib(order.paidAt)}</time></dd></div> : null}
        </dl>
      </section>
      <Link to={menuPath(table.qrToken)} className={orderButtonClass}>Pesan Lagi</Link>
    </>
  );
}