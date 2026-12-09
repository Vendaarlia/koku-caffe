import type { ReactNode } from "react";
import { MenuHeader } from "./MenuHeader";

export const orderButtonClass = "inline-flex min-h-12 items-center justify-center rounded-full bg-vermilion px-5 py-2.5 text-center text-sm font-bold text-white hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-warm-border disabled:text-muted";
export const orderCardClass = "rounded-3xl border border-warm-border bg-surface p-5";

export function OrderShell({ tableNumber, children }: { tableNumber?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-washi">
      <MenuHeader tableNumber={tableNumber} />
      <main className="mx-auto flex max-w-[480px] flex-col gap-4 px-4 pt-5 pb-12">{children}</main>
    </div>
  );
}

export function ConnectionNotice() {
  return (
    <p role="status" className="mb-3 rounded-xl border border-amber-warning/30 bg-[#FBF3E3] px-3 py-2 text-center text-xs font-medium text-[#704C15]">
      Koneksi terputus, mencoba lagi…
    </p>
  );
}