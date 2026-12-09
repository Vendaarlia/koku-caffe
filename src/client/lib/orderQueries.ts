import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { OrderDetail } from "./api";
import { fetchOrder } from "./api";
import { pollingFailures, scheduledQuery, usePageVisible } from "./polling";

export function orderKey(orderId: string) {
  return ["order", orderId] as const;
}

export function orderPath(orderId: string, pay = false) {
  return `/order/${encodeURIComponent(orderId)}${pay ? "/pay" : ""}`;
}

export function menuPath(qrToken: string) {
  return `/menu?t=${encodeURIComponent(qrToken)}`;
}

export function isTerminalOrder({ order }: OrderDetail) {
  return order.displayStatus === "COMPLETED" || order.paymentStatus === "EXPIRED" || order.paymentStatus === "FAILED";
}

type OrderView = "payment" | "tracker" | "banner";
const intervals: Record<OrderView, number> = { payment: 2500, tracker: 4000, banner: 10_000 };

export function orderPollingOptions(id: string, view: OrderView, visible: boolean) {
  return scheduledQuery({
    key: orderKey(id),
    request: (signal) => fetchOrder(id, signal),
    interval: intervals[view],
    visible,
    refetchOnReconnect: true,
    stop: (detail) => isTerminalOrder(detail) || (view === "payment" && detail.order.paymentStatus === "PAID"),
  });
}

export function useOrderPolling(orderId: string, view: "payment" | "tracker") {
  const visible = usePageVisible();
  const client = useQueryClient();
  const query = useQuery(orderPollingOptions(orderId, view, visible && Boolean(orderId)));
  return { query, disconnected: query.isError && pollingFailures(client, orderKey(orderId)) >= 2 };
}