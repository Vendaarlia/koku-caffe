import type { KitchenStatus, PaymentStatus } from "../db/schema";

const unpaidDisplayStatus = {
  PENDING: "AWAITING_PAYMENT",
  EXPIRED: "EXPIRED",
  FAILED: "FAILED",
} as const;

const paidDisplayStatus = {
  WAITING: "RECEIVED",
  PREPARING: "COOKING",
  READY: "READY",
  SERVED: "COMPLETED",
} as const;

export const kitchenStatuses = ["WAITING", "PREPARING", "READY", "SERVED"] as const satisfies readonly KitchenStatus[];

const kitchenTransitions: Record<KitchenStatus, readonly KitchenStatus[]> = {
  WAITING: ["PREPARING"],
  PREPARING: ["READY", "WAITING"],
  READY: ["SERVED", "PREPARING"],
  SERVED: [],
};

export function isValidKitchenTransition(from: KitchenStatus, to: KitchenStatus) {
  return kitchenTransitions[from].includes(to);
}

export function getDisplayStatus(paymentStatus: PaymentStatus, kitchenStatus: KitchenStatus | null) {
  if (paymentStatus !== "PAID") return unpaidDisplayStatus[paymentStatus];
  if (kitchenStatus === null) throw new Error("Pesanan PAID belum memiliki status dapur.");
  return paidDisplayStatus[kitchenStatus];
}
