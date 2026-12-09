import { queryOptions } from "@tanstack/react-query";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { ApiError } from "./api";

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

function pageVisible() {
  return !document.hidden;
}

export function usePageVisible() {
  return useSyncExternalStore(subscribeVisibility, pageVisible, () => true);
}

// Retry bawaan tidak dipakai: setiap HTTP request gagal dihitung sekali, termasuk
// saat koneksi putus. Simpan hitungan per query sehingga dua pengamat tidak menggandakannya.
const failuresByQuery = new WeakMap<object, number>();

export function pollingFailures(client: QueryClient, key: QueryKey) {
  const query = client.getQueryCache().find({ queryKey: key, exact: true });
  return query ? failuresByQuery.get(query) ?? 0 : 0;
}

export function pollingDelay(interval: number, failures: number) {
  return failures === 0 ? interval : Math.min(15_000, interval * 2 ** failures);
}

export function scheduledQuery<T>(options: {
  key: QueryKey;
  request: (signal: AbortSignal) => Promise<T>;
  interval: number;
  visible: boolean;
  refetchOnReconnect?: boolean;
  stop?: (data: T) => boolean;
}) {
  const { key, request, interval, visible, stop } = options;
  function done(data: T | undefined, error: unknown) {
    return (data !== undefined && stop?.(data)) || (error instanceof ApiError && error.status === 404);
  }

  return queryOptions({
    queryKey: key,
    queryFn: async ({ signal, client, queryKey }) => {
      const query = client.getQueryCache().find({ queryKey, exact: true });
      try {
        const result = await request(signal);
        if (query) failuresByQuery.delete(query);
        return result;
      } catch (error) {
        if (query && !signal.aborted) failuresByQuery.set(query, (failuresByQuery.get(query) ?? 0) + 1);
        throw error;
      }
    },
    enabled: (query) => visible && !done(query.state.data, query.state.error),
    retry: false,
    networkMode: "always",
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: options.refetchOnReconnect ?? false,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => !pageVisible() || done(query.state.data, query.state.error)
      ? false
      : pollingDelay(interval, failuresByQuery.get(query) ?? 0),
    notifyOnChangeProps: "all",
  });
}