import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { KitchenDashboard } from "../components/kitchen/KitchenDashboard";
import { KitchenPin } from "../components/kitchen/KitchenPin";
import { fetchConfig, fetchKitchenSession } from "../lib/api";
import { kitchenDataKey } from "../lib/kitchenQueries";

const sessionKey = ["kitchen", "session"] as const;

export default function KitchenPage() {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => fetchKitchenSession(signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 0,
  });
  const config = useQuery({ queryKey: ["config"], queryFn: fetchConfig, staleTime: 60_000 });

  const endSession = useCallback(() => {
    void client.cancelQueries({ queryKey: sessionKey, exact: true });
    client.setQueryData(sessionKey, false);
    client.removeQueries({ queryKey: kitchenDataKey });
  }, [client]);

  if (session.isError || session.isPending) {
    return (
      <main className="grid min-h-dvh place-items-center bg-washi px-4">
        <section className="w-full max-w-sm rounded-3xl border border-warm-border bg-surface p-6 text-center">
          <h1 className="text-xl font-extrabold">Koku Kitchen</h1>
          <p role="status" className="mt-2 text-sm text-muted">{session.isError ? "Sesi staf gagal diperiksa." : "Memeriksa sesi staf…"}</p>
          {session.isError ? <button type="button" onClick={() => void session.refetch()} className="mt-3 min-h-11 rounded-full border border-warm-border px-4 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none">Coba Lagi</button> : null}
        </section>
      </main>
    );
  }

  if (session.data) return <KitchenDashboard onSessionEnded={endSession} />;
  return <KitchenPin demoMode={config.data?.demoMode === true} onAuthenticated={() => client.setQueryData(sessionKey, true)} />;
}