import { computeLineTotal, computeTotals } from "../../shared/pricing";
import { formatRupiah } from "../lib/format";
import { useCart } from "../stores/cartContext";

type FloatingCartBarProps = {
  onOpen: () => void;
};

export function FloatingCartBar({ onOpen }: FloatingCartBarProps) {
  const lines = useCart((state) => state.lines);

  if (lines.length === 0) return null;

  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);
  const totals = computeTotals(
    lines.map((line) => computeLineTotal(line.unitPrice, line.quantity)),
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={onOpen}
        className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-left text-white shadow-xl transition-transform active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-vermilion focus-visible:ring-offset-2 focus-visible:ring-offset-washi focus-visible:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-vermilion text-xs font-bold tabular-nums">
            {itemCount}
          </span>
          <span className="truncate text-sm font-semibold">
            Lihat Keranjang
          </span>
        </span>
        <span className="shrink-0 text-sm font-bold tabular-nums">
          {formatRupiah(totals.grandTotal)}
        </span>
      </button>
    </div>
  );
}
