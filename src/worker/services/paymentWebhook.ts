import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { drizzle } from "drizzle-orm/d1";
import { nanoid } from "nanoid";
import { orders, paymentEvents } from "../../db/schema";
import { markOrderPaid, markOrderUnpaid } from "./orderPayment";
import type { PaymentEventMeta } from "./orderPayment";
import { OrderRequestError } from "./orderService";

export type PaymentWebhookResult =
  | { status: 200; body: { ok: true } }
  | { status: 401; code: "INVALID_SIGNATURE"; message: string }
  | { status: 400; code: "VALIDATION_ERROR"; message: string };

const HEX_SHA512 = /^[0-9a-f]{128}$/i;

/**
 * Memproses notifikasi Midtrans: verifikasi signature, cocokkan nominal,
 * lalu terapkan transisi status secara idempoten. Semua notifikasi dicatat
 * di payment_events, termasuk yang ditolak.
 */
export async function handlePaymentWebhook(
  d1: D1Database,
  body: unknown,
  config: { serverKey?: string },
): Promise<PaymentWebhookResult> {
  if (!isRecord(body)) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Body notifikasi harus berupa objek JSON.",
    };
  }

  const orderId = stringField(body, "order_id");
  const statusCode = stringField(body, "status_code");
  const grossAmount = stringField(body, "gross_amount");
  const signature = stringField(body, "signature_key");

  const db = drizzle(d1);
  const serverKey = config.serverKey;
  if (!serverKey || !orderId || !statusCode || !grossAmount || !signature || !HEX_SHA512.test(signature)
    || !await signatureMatches({ orderId, statusCode, grossAmount, signature, serverKey })) {
    // Jangan kaitkan order dari request yang belum terverifikasi. Waktu dicatat di createdAt.
    await recordPaymentEvent(db, {
      orderId: null,
      externalStatus: null,
      result: "REJECTED_SIGNATURE",
      rawPayload: { order_id: orderId?.slice(0, 64) ?? null, status_code: statusCode?.slice(0, 3) ?? null },
    });
    return {
      status: 401,
      code: "INVALID_SIGNATURE",
      message: "Signature notifikasi tidak valid.",
    };
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  const transactionStatus = stringField(body, "transaction_status");
  const fraudStatus = stringField(body, "fraud_status");
  const meta: PaymentEventMeta = {
    externalStatus: transactionStatus,
    rawPayload: body,
  };

  if (!order) {
    await recordPaymentEvent(db, {
      orderId: null,
      externalStatus: transactionStatus,
      result: "ORDER_NOT_FOUND",
      rawPayload: body,
    });
    return { status: 200, body: { ok: true } };
  }

  if (!grossAmountMatches(grossAmount ?? "", order.grandTotal)) {
    await recordPaymentEvent(db, {
      orderId: order.id,
      externalStatus: transactionStatus,
      result: "AMOUNT_MISMATCH",
      rawPayload: body,
    });
    return { status: 200, body: { ok: true } };
  }

  switch (paymentAction(transactionStatus, fraudStatus)) {
    case "PAID":
      await applyPaid(d1, order.id, meta);
      break;
    case "EXPIRED":
      await markOrderUnpaid(d1, order.id, "EXPIRED", meta);
      break;
    case "FAILED":
      await markOrderUnpaid(d1, order.id, "FAILED", meta);
      break;
    default:
      await recordPaymentEvent(db, {
        orderId: order.id,
        externalStatus: transactionStatus,
        result: "IGNORED_STATUS",
        rawPayload: body,
      });
  }

  return { status: 200, body: { ok: true } };
}

async function applyPaid(d1: D1Database, orderId: string, meta: PaymentEventMeta) {
  try {
    await markOrderPaid(d1, orderId, "WEBHOOK", meta);
  } catch (error) {
    // markOrderPaid sudah mencatat DUPLICATE / IGNORED_EXPIRED / ORDER_NOT_PENDING.
    if (error instanceof OrderRequestError) return;
    throw error;
  }
}

async function recordPaymentEvent(
  db: DrizzleD1Database,
  input: {
    orderId: string | null;
    externalStatus: string | null;
    result: string;
    rawPayload: Record<string, unknown>;
  },
) {
  await db.insert(paymentEvents).values({
    id: `evt_${nanoid(16)}`,
    orderId: input.orderId,
    source: "WEBHOOK",
    externalStatus: input.externalStatus,
    result: input.result,
    rawPayload: input.rawPayload,
    createdAt: new Date(),
  });
}

function paymentAction(
  status: string | null,
  fraudStatus: string | null,
): "PAID" | "EXPIRED" | "FAILED" | "IGNORE" {
  switch (status) {
    case "settlement":
      return "PAID";
    case "capture":
      return fraudStatus === "accept" ? "PAID" : "IGNORE";
    case "expire":
      return "EXPIRED";
    case "deny":
    case "cancel":
    case "failure":
      return "FAILED";
    default:
      return "IGNORE";
  }
}

function grossAmountMatches(grossAmount: string, grandTotal: number) {
  if (!/^\d+(\.\d{1,2})?$/.test(grossAmount)) return false;
  const amount = Number(grossAmount);
  return Number.isInteger(amount) && amount === grandTotal;
}

async function signatureMatches({
  orderId,
  statusCode,
  grossAmount,
  signature,
  serverKey,
}: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signature: string;
  serverKey: string;
}) {
  const expected = await sha512Hex(`${orderId}${statusCode}${grossAmount}${serverKey}`);
  return timingSafeEqualHex(expected, signature.toLowerCase());
}

async function sha512Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

function stringField(body: Record<string, unknown>, key: string): string | null {
  const value = body[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
