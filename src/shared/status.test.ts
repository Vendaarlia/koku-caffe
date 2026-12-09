import { describe, expect, it } from "vitest";
import type { KitchenStatus, PaymentStatus } from "../db/schema";
import { getDisplayStatus, isValidKitchenTransition, kitchenStatuses } from "./status";

const mapping: [PaymentStatus, KitchenStatus | null, string][] = [
  ["PENDING", null, "AWAITING_PAYMENT"],
  ["EXPIRED", null, "EXPIRED"],
  ["FAILED", null, "FAILED"],
  ["PAID", "WAITING", "RECEIVED"],
  ["PAID", "PREPARING", "COOKING"],
  ["PAID", "READY", "READY"],
  ["PAID", "SERVED", "COMPLETED"],
];

describe("getDisplayStatus (PRD 4.5)", () => {
  it.each(mapping)("%s + %s → %s", (paymentStatus, kitchenStatus, expected) => {
    expect(getDisplayStatus(paymentStatus, kitchenStatus)).toBe(expected);
  });
});

const allowed = new Set(["WAITING:PREPARING", "PREPARING:READY", "READY:SERVED", "PREPARING:WAITING", "READY:PREPARING"]);
const pairs = kitchenStatuses.flatMap((from) => kitchenStatuses.map((to) => [from, to] as const));

it.each(pairs)("transisi dapur %s → %s sesuai PRD 4.4", (from, to) => {
  expect(isValidKitchenTransition(from, to)).toBe(allowed.has(`${from}:${to}`));
});
