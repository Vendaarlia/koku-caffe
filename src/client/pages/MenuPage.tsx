import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { DEMO_TABLE_TOKEN } from "../../shared/constants";
import { MenuHeader } from "../components/MenuHeader";
import { MenuLoading } from "../components/MenuLoading";
import MenuReady from "../components/MenuReady";
import { ApiError, fetchConfig, fetchMenu } from "../lib/api";

function QrOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-7"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <path d="M14 14h3v3h-3zM21 14v.01M14 21h.01M21 17v4h-4" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

function StateShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-washi">
      <MenuHeader />
      <main className="mx-auto flex max-w-[480px] flex-col items-center px-6 py-16 text-center">
        {children}
      </main>
    </div>
  );
}

function InvalidTokenState({ demoMode }: { demoMode: boolean }) {
  return (
    <StateShell>
      <span className="flex size-16 items-center justify-center rounded-2xl bg-[#F4E3D7] text-[#8A4B2F]">
        <QrOffIcon />
      </span>
      <h1 className="mt-5 text-xl font-bold tracking-tight text-ink">
        Meja tidak dikenali
      </h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Kode meja tidak valid atau tidak aktif. Silakan pindai ulang kode di
        meja Anda.
      </p>
      {demoMode ? (
        <Link
          to={`/menu?t=${DEMO_TABLE_TOKEN}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full border border-ink/20 bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-ink/40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-washi focus-visible:outline-none"
        >
          Masuk sebagai Meja 04 (Demo)
        </Link>
      ) : null}
    </StateShell>
  );
}

export default function MenuPage() {
  const [searchParams] = useSearchParams();
  const qrToken = (searchParams.get("t") ?? "").trim();

  const configQuery = useQuery({
    queryKey: ["config"],
    queryFn: fetchConfig,
    staleTime: 5 * 60_000,
  });

  const menuQuery = useQuery({
    queryKey: ["menu", qrToken],
    queryFn: () => fetchMenu(qrToken),
    enabled: qrToken.length > 0,
    staleTime: 60_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return false;
      return failureCount < 2;
    },
  });

  if (qrToken === "") {
    return (
      <InvalidTokenState demoMode={configQuery.data?.demoMode === true} />
    );
  }

  if (menuQuery.isPending) {
    return <MenuLoading />;
  }

  if (
    menuQuery.error instanceof ApiError &&
    menuQuery.error.status === 404
  ) {
    return (
      <InvalidTokenState demoMode={configQuery.data?.demoMode === true} />
    );
  }

  // Gagal mengambil versi baru bukan alasan menutup menu dan keranjang yang sudah dimuat.
  if (!menuQuery.data) {
    return (
      <StateShell>
        <span className="flex size-16 items-center justify-center rounded-2xl bg-[#FBE9E4] text-2xl font-bold text-crimson">
          !
        </span>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-ink">
          Menu gagal dimuat
        </h1>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
          Periksa koneksi internet Anda, lalu coba muat ulang menu.
        </p>
        <button
          type="button"
          onClick={() => void menuQuery.refetch()}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-vermilion px-6 text-sm font-semibold text-white transition-colors hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-washi focus-visible:outline-none"
        >
          Coba Lagi
        </button>
      </StateShell>
    );
  }

  return <MenuReady menu={menuQuery.data} onRetry={() => void menuQuery.refetch()} />;
}
