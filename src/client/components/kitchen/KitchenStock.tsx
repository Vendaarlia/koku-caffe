import type { KitchenMenu, KitchenStockItem } from "../../../shared/kitchen";
import { formatRupiah } from "../../lib/format";

export function KitchenStock({ menu, busy, onChange }: {
  menu: KitchenMenu;
  busy: ReadonlyMap<string, boolean>;
  onChange: (item: KitchenStockItem) => void;
}) {
  if (!menu.items.length || !menu.categories.length) return <p className="rounded-2xl border border-warm-border bg-surface p-4 text-sm text-muted">Belum ada menu. Tambahkan menu lewat seed untuk melihat daftar stok.</p>;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {menu.categories.map((category) => (
        <section key={category.id} className="rounded-3xl border border-warm-border bg-surface p-4" aria-labelledby={`stock-${category.id}`}>
          <h2 id={`stock-${category.id}`} className="text-lg font-extrabold">{category.name}</h2>
          <ul className="mt-1 divide-y divide-warm-border">
            {menu.items.filter((item) => item.categoryId === category.id).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold [overflow-wrap:anywhere]">{item.name}</p>
                  <p className="text-sm text-muted tabular-nums">{formatRupiah(item.price)}</p>
                </div>
                <button type="button" role="switch" aria-label={`Ketersediaan ${item.name}`} aria-checked={item.isAvailable}
                  disabled={busy.has(item.id)} onClick={() => onChange(item)} className={`min-h-11 min-w-29 shrink-0 rounded-full px-3 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60 ${item.isAvailable ? "bg-[#EEF3ED] text-matcha" : "bg-[#FDF2F1] text-crimson"}`}>
                  {item.isAvailable ? "Available" : "Sold Out"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}