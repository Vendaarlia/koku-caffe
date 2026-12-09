import { Link, Route, Routes } from "react-router";
import KitchenPage from "./pages/KitchenPage";
import LandingPage from "./pages/LandingPage";
import MenuPage from "./pages/MenuPage";
import OrderPage from "./pages/OrderPage";

function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-washi px-6 py-12">
      <div className="w-full max-w-sm rounded-3xl border border-warm-border bg-surface p-8 text-center">
        <p className="text-xs font-semibold tracking-[0.18em] text-vermilion uppercase">
          Koku Caffe
        </p>
        <h1 className="mt-3 text-2xl font-bold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted">
          Alamat ini tidak tersedia. Silakan kembali ke halaman awal.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-vermilion px-5 text-sm font-semibold text-white transition-colors hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
        >
          Kembali ke Awal
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/menu" element={<MenuPage />} />
      <Route path="/kitchen" element={<KitchenPage />} />
      <Route path="/order/:id/pay" element={<OrderPage view="payment" />} />
      <Route path="/order/:id" element={<OrderPage view="tracker" />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
