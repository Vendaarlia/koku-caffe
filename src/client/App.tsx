import { useEffect, useState } from "react";

type ApiStatus = "loading" | "ok" | "error";

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("loading");

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/health", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ ok: boolean }>;
      })
      .then((data) => setApiStatus(data.ok ? "ok" : "error"))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setApiStatus("error");
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-washi px-6 py-12 text-ink">
      <section className="w-full max-w-md rounded-3xl border border-warm-border bg-surface p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-[0.2em] text-vermilion uppercase">
          Modern Japanese Casual Cafe
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">Koku Caffe</h1>
        <p className="mt-3 text-base text-muted">Pindai QR di meja Anda.</p>

        <div className="mt-8 rounded-2xl border border-warm-border bg-washi p-4">
          <p className="text-sm font-medium">Status fondasi proyek</p>
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className={
                apiStatus === "ok"
                  ? "size-2.5 rounded-full bg-matcha"
                  : apiStatus === "error"
                    ? "size-2.5 rounded-full bg-crimson"
                    : "size-2.5 animate-pulse rounded-full bg-amber-warning"
              }
            />
            <span>
              Tampilan: <strong>aktif</strong>
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className={
                apiStatus === "ok"
                  ? "size-2.5 rounded-full bg-matcha"
                  : apiStatus === "error"
                    ? "size-2.5 rounded-full bg-crimson"
                    : "size-2.5 animate-pulse rounded-full bg-amber-warning"
              }
            />
            <span>
              API <code className="text-xs">/api/health</code>:{" "}
              <strong>
                {apiStatus === "loading"
                  ? "memeriksa…"
                  : apiStatus === "ok"
                    ? "ok"
                    : "tidak terhubung"}
              </strong>
            </span>
          </div>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted">
          Halaman ini adalah bukti setup M0. Menu pelanggan akan dibuat pada milestone berikutnya.
        </p>
      </section>
    </main>
  );
}
