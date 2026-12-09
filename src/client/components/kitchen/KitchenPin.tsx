import { useEffect, useRef, useState } from "react";
import { ApiError, kitchenDemoLogin, kitchenLogin } from "../../lib/api";

const keypad = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const keyClass = "grid min-h-14 place-items-center rounded-2xl border border-warm-border bg-washi text-xl font-bold hover:border-ink/40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none disabled:opacity-50";

export function KitchenPin({ demoMode, onAuthenticated }: { demoMode: boolean; onAuthenticated: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    if (!retryAt) return;
    function tick() {
      const left = Math.max(0, Math.ceil((retryAt - performance.now()) / 1000));
      setSeconds(left);
      if (!left) setRetryAt(0);
    }
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  async function submit(demo: boolean) {
    if (lock.current || (demo ? !demoMode : !pin || performance.now() < retryAt)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await (demo ? kitchenDemoLogin() : kitchenLogin(pin));
      onAuthenticated();
    } catch (cause) {
      if (!demo && cause instanceof ApiError && cause.status === 429) {
        const wait = Math.max(1, cause.retryAfter ?? 60);
        setSeconds(wait);
        setRetryAt(performance.now() + wait * 1000);
      }
      setError(cause instanceof ApiError ? cause.message : "Koneksi bermasalah. Silakan coba lagi.");
      setPin("");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-washi px-4 py-8">
      <section className="w-full max-w-sm rounded-3xl border border-warm-border bg-surface p-6">
        <p className="text-center text-xs font-bold tracking-[0.16em] text-[#B32E19] uppercase">Koku Caffe · Staf</p>
        <h1 className="mt-2 text-center text-2xl font-extrabold">Koku Kitchen</h1>
        <form onSubmit={(event) => { event.preventDefault(); void submit(false); }} className="mt-5">
          <label htmlFor="kitchen-pin" className="block text-center text-sm font-semibold">PIN Dapur</label>
          <input id="kitchen-pin" type="password" inputMode="numeric" autoComplete="off" value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} disabled={busy || retryAt !== 0}
            className="mt-2 min-h-12 w-full rounded-2xl border border-warm-border bg-washi px-3 text-center text-2xl tracking-widest focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none" />
          <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Keypad PIN">
            {keypad.slice(0, 9).map((digit) => <button type="button" className={keyClass} key={digit} disabled={busy || retryAt !== 0} onClick={() => setPin((p) => p + digit)}>{digit}</button>)}
            <button type="button" className={`${keyClass} text-sm`} disabled={busy || retryAt !== 0} onClick={() => setPin("")}>Bersihkan</button>
            <button type="button" className={keyClass} disabled={busy || retryAt !== 0} onClick={() => setPin((p) => p + keypad[9])}>0</button>
            <button type="button" className={keyClass} disabled={busy || retryAt !== 0} aria-label="Hapus digit terakhir" onClick={() => setPin((p) => p.slice(0, -1))}>⌫</button>
          </div>
          {error ? <p role="alert" className="mt-3 text-sm font-semibold text-crimson">{error}</p> : null}
          {seconds > 0 ? <p className="mt-1 text-sm text-muted">Coba lagi dalam {seconds} detik.</p> : null}
          <button type="submit" disabled={busy || !pin || retryAt !== 0} className="mt-4 min-h-12 w-full rounded-full bg-[#BB311C] px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:outline-none disabled:bg-warm-border disabled:text-muted">
            {busy ? "Memproses…" : "Masuk"}
          </button>
        </form>
        {demoMode ? <button type="button" disabled={busy} onClick={() => void submit(true)} className="mt-2 min-h-12 w-full rounded-full border border-warm-border px-4 text-sm font-bold text-matcha hover:bg-washi focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none">Masuk Mode Demo Staff</button> : null}
      </section>
    </main>
  );
}
