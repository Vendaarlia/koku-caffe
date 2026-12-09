import { Link } from "react-router";
import { DEMO_TABLE_TOKEN } from "../../shared/constants";

export default function LandingPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-washi">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-12 pb-10">
        <p className="text-[10px] font-semibold tracking-[0.18em] text-vermilion uppercase">
          Modern Japanese Cafe
        </p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
          Koku Caffe
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
          Pesan langsung dari meja Anda. Pindai kode QR di meja untuk melihat
          menu dan memesan.
        </p>

        <div className="mt-10 rounded-3xl border border-warm-border bg-surface p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#F4E3D7] text-sm font-bold tracking-wide text-[#8A4B2F]">
              KC
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Mencoba aplikasi?</p>
              <p className="text-xs text-muted">Gunakan meja demo yang tersedia.</p>
            </div>
          </div>

          <Link
            to={`/menu?t=${DEMO_TABLE_TOKEN}`}
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-vermilion px-5 text-sm font-semibold text-white transition-colors hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
          >
            Lihat Menu Meja 04 (Demo)
          </Link>
        </div>

        <p className="mt-auto pt-10 text-center text-xs text-muted">
          Koku Caffe · Meja mandiri
        </p>
      </div>
    </main>
  );
}
