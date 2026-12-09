import { Component, type ErrorInfo, type ReactNode } from "react";

type AppErrorBoundaryProps = { children: ReactNode };
type AppErrorBoundaryState = { failed: boolean };

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error({ event: "client_render_failed", error, componentStack: info.componentStack });
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="grid min-h-dvh place-items-center bg-washi px-6 py-12">
        <section role="alert" className="w-full max-w-sm rounded-3xl border border-warm-border bg-surface p-6 text-center">
          <span aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#FDF2F1] text-2xl font-bold text-crimson">!</span>
          <h1 className="mt-4 text-xl font-bold text-ink">Aplikasi belum bisa ditampilkan</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Terjadi kesalahan tak terduga. Muat ulang halaman untuk melanjutkan.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-vermilion px-6 text-sm font-bold text-white hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
          >
            Muat Ulang
          </button>
        </section>
      </main>
    );
  }
}
