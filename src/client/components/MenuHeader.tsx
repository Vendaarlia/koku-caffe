import type { ReactNode } from "react";

type MenuHeaderProps = {
  tableNumber?: string;
  loading?: boolean;
  children?: ReactNode;
};

export function MenuHeader({
  tableNumber,
  loading = false,
  children,
}: MenuHeaderProps) {
  return (
    <div className="sticky top-0 z-30 border-b border-warm-border bg-washi/95 backdrop-blur">
      <header className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold tracking-[0.18em] text-vermilion uppercase">
            Modern Japanese Cafe
          </p>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Koku Caffe
          </h1>
        </div>

        {loading ? (
          <span
            aria-hidden="true"
            className="h-8 w-20 animate-pulse rounded-full bg-warm-border/80 motion-reduce:animate-none"
          />
        ) : tableNumber ? (
          <span className="shrink-0 rounded-full border border-warm-border bg-surface px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-ink">
            Meja {tableNumber}
          </span>
        ) : null}
      </header>

      {children}
    </div>
  );
}
