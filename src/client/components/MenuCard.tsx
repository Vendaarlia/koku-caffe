import type { MenuItem } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { MenuImage } from "./MenuImage";

const tagStyles: Record<string, string> = {
  "Best Seller": "bg-[#FBE9E4] text-[#8F2412]",
  "No Pork": "bg-[#E7F0E8] text-[#2F4A39]",
  New: "bg-[#F6EEDC] text-[#7A5518]",
  Spicy: "bg-[#FBE9E4] text-[#8F2412]",
  Vegetarian: "bg-[#E7F0E8] text-[#2F4A39]",
};

type MenuCardProps = {
  item: MenuItem;
  categorySlug: string;
  onSelect: (item: MenuItem) => void;
};

export function MenuCard({ item, categorySlug, onSelect }: MenuCardProps) {
  const hasModifiers = (item.modifiers?.length ?? 0) > 0;
  const actionLabel = hasModifiers ? "Pilih" : "+";

  return (
    <article
      className={`flex gap-3 rounded-2xl border border-warm-border bg-surface p-3 shadow-sm ${
        item.isAvailable ? "" : "border-dashed"
      }`}
    >
      <MenuImage
        name={item.name}
        imageUrl={item.imageUrl}
        categorySlug={categorySlug}
        isAvailable={item.isAvailable}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {item.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                  tagStyles[tag] ?? "bg-washi text-muted"
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}

        <h3 className="mt-1 text-[15px] leading-tight font-semibold text-ink">
          {item.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">
          {item.description}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="text-[15px] font-bold text-ink tabular-nums">
            {formatRupiah(item.price)}
          </p>
          <button
            type="button"
            disabled={!item.isAvailable}
            onClick={() => onSelect(item)}
            aria-label={
              item.isAvailable
                ? `${hasModifiers ? "Pilih" : "Tambah"} ${item.name}`
                : `${item.name} sedang habis`
            }
            title={
              item.isAvailable
                ? undefined
                : "Menu sedang habis dan tidak bisa ditambahkan"
            }
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none ${
              item.isAvailable
                ? "bg-vermilion text-white hover:bg-[#bf2f18]"
                : "cursor-not-allowed bg-warm-border text-muted"
            }`}
          >
            {item.isAvailable ? actionLabel : "Habis"}
          </button>
        </div>
      </div>
    </article>
  );
}
