import type { KitchenStatus } from "../../../db/schema";
import { KITCHEN_TICKET_DANGER_MS, KITCHEN_TICKET_WARNING_MS } from "../../../shared/constants";
import type { ActiveKitchenStatus, KitchenTicket } from "../../../shared/kitchen";

const columns = [
  { status: "WAITING", label: "Waiting", next: "PREPARING", action: "Mulai Masak", back: null },
  { status: "PREPARING", label: "Preparing", next: "READY", action: "Tandai Siap", back: "WAITING" },
  { status: "READY", label: "Ready", next: "SERVED", action: "Sudah Diantar", back: "PREPARING" },
] as const;

const actionClass = "inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50";

function Elapsed({ paidAt, now }: { paidAt: string; now: number }) {
  const elapsed = Math.max(0, now - Date.parse(paidAt));
  const seconds = Math.floor(elapsed / 1000);
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const tone = elapsed > KITCHEN_TICKET_DANGER_MS ? "bg-[#FDF2F1] text-crimson" : elapsed >= KITCHEN_TICKET_WARNING_MS ? "bg-[#FBF3E3] text-[#704C15]" : "bg-washi text-ink";
  return <span role="timer" aria-label="Waktu sejak dibayar" className={`rounded-full px-3 py-1 text-sm font-bold tabular-nums ${tone}`}>{time}</span>;
}

function Ticket({ ticket, column, now, isNew, busy, onChange }: {
  ticket: KitchenTicket;
  column: (typeof columns)[number];
  now: number;
  isNew: boolean;
  busy: boolean;
  onChange: (ticket: KitchenTicket, to: KitchenStatus) => void;
}) {
  return (
    <article className={`rounded-2xl border bg-surface p-4 ${isNew ? "border-vermilion ring-1 ring-vermilion" : "border-warm-border"}`} aria-label={`Pesanan ${ticket.orderNumber}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-2xl font-extrabold tracking-tight">MEJA {ticket.tableNumber}</h3>
          <p className="font-semibold [overflow-wrap:anywhere]">{ticket.customerName}</p>
          <p className="text-xs text-muted">{ticket.orderNumber} · {ticket.itemCount} porsi</p>
        </div>
        <div className="flex items-center gap-2">
          {isNew ? <span className="rounded-full bg-[#FBE9E4] px-2 py-1 text-xs font-extrabold text-[#B32E19]">BARU</span> : null}
          <Elapsed paidAt={ticket.paidAt} now={now} />
        </div>
      </header>
      <ul className="my-3 divide-y divide-warm-border border-y border-warm-border">
        {ticket.items.map((item, index) => (
          <li key={index} className="py-2 text-sm [overflow-wrap:anywhere]">
            <p className="font-semibold">{item.quantity}× {item.name}</p>
            {item.modifiers.length ? <p className="mt-0.5 text-xs text-muted">{item.modifiers.join(" · ")}</p> : null}
            {item.notes ? <p className="mt-2 rounded-lg border border-amber-warning/30 bg-[#FBF3E3] px-2.5 py-2 text-sm text-[#704C15]"><span aria-hidden="true">📝 </span><strong>Catatan:</strong> {item.notes}</p> : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => onChange(ticket, column.next)} className={`${actionClass} grow bg-matcha text-white`}>{column.action}</button>
        {column.back ? <button type="button" disabled={busy} onClick={() => { if (column.back) onChange(ticket, column.back); }} className={`${actionClass} border border-warm-border text-ink`}>↩ Kembalikan</button> : null}
      </div>
    </article>
  );
}

export function KitchenBoard({ tickets, now, newUntil, busy, onChange }: {
  tickets: KitchenTicket[];
  now: number;
  newUntil: ReadonlyMap<string, number>;
  busy: ReadonlyMap<string, KitchenStatus>;
  onChange: (ticket: KitchenTicket, to: KitchenStatus) => void;
}) {
  const groups: Record<ActiveKitchenStatus, KitchenTicket[]> = { WAITING: [], PREPARING: [], READY: [] };
  for (const ticket of tickets) groups[ticket.kitchenStatus].push(ticket);
  return (
    <>
      {!tickets.length ? <p className="rounded-2xl border border-warm-border bg-surface p-4 text-sm text-muted">Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini.</p> : null}
      <div className="mt-4 grid items-start gap-4 md:grid-cols-3">
        {columns.map((column) => (
          <section key={column.status} aria-labelledby={`column-${column.status}`} className="min-w-0 rounded-3xl border border-warm-border bg-[#F4EFE8] p-3">
            <h2 id={`column-${column.status}`} className="flex items-center justify-between gap-2 px-2 py-2 text-lg font-extrabold">{column.label} <span className="rounded-full bg-surface px-3 py-0.5 text-sm text-muted">{groups[column.status].length}</span></h2>
            <div className="mt-2 space-y-3">
              {groups[column.status].map((ticket) => <Ticket key={ticket.id} ticket={ticket} column={column} now={now} isNew={(newUntil.get(ticket.id) ?? 0) > now} busy={busy.has(ticket.id)} onChange={onChange} />)}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
