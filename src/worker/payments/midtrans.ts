import type { PaymentMethod } from "../../db/schema";
import type { PaymentProvider } from "./provider";

const SANDBOX_BASE_URL = "https://api.sandbox.midtrans.com";
const PRODUCTION_BASE_URL = "https://api.midtrans.com";

type MidtransAction = {
  name?: string;
  method?: string;
  url?: string;
};

type MidtransChargeResponse = {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  transaction_status?: string;
  qr_string?: string;
  actions?: MidtransAction[];
};

export class MidtransError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "MidtransError";
    this.status = status;
    this.payload = payload;
  }
}

export function createMidtransProvider({
  serverKey,
  isProduction,
  fetchImpl = fetch,
  now = () => new Date(),
}: {
  serverKey: string;
  isProduction: boolean;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}): PaymentProvider {
  return {
    name: "MIDTRANS",
    async createPayment({ id, grandTotal, method, expiresAt }) {
      const response = await fetchImpl(
        `${isProduction ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL}/v2/charge`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Basic ${btoa(`${serverKey}:`)}`,
          },
          body: JSON.stringify(chargeBody(id, grandTotal, method, expiresAt, now())),
        },
      );

      let data: MidtransChargeResponse;
      try {
        data = await response.json() as MidtransChargeResponse;
      } catch {
        throw new MidtransError("Respons Midtrans bukan JSON.", response.status);
      }

      if (!response.ok || (data.status_code !== "200" && data.status_code !== "201")) {
        throw new MidtransError(
          data.status_message
            ? `Midtrans menolak pembayaran: ${data.status_message}`
            : "Midtrans menolak pembayaran.",
          response.status,
          data,
        );
      }

      const actionUrl = (name: string) =>
        data.actions?.find((action) => action.name === name && action.url)?.url;
      const qrString = data.qr_string?.length ? data.qr_string : undefined;
      const qrUrl = actionUrl("generate-qr-code-v2") ?? actionUrl("generate-qr-code");
      const deeplinkUrl = actionUrl("deeplink-redirect");

      if (!qrString && !qrUrl && !deeplinkUrl) {
        throw new MidtransError(
          "Midtrans tidak mengembalikan kode QR atau deeplink.",
          response.status,
          data,
        );
      }

      return {
        refId: data.transaction_id ?? null,
        payload: {
          ...(qrString ? { qrString } : {}),
          ...(qrUrl ? { qrUrl } : {}),
          ...(deeplinkUrl ? { deeplinkUrl } : {}),
        },
      };
    },
  };
}

function chargeBody(id: string, grandTotal: number, method: PaymentMethod, expiresAt: Date, now: Date) {
  const expiryMinutes = Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 60_000));
  const details = {
    transaction_details: { order_id: id, gross_amount: grandTotal },
    custom_expiry: { expiry_duration: expiryMinutes, unit: "minute" as const },
  };

  switch (method) {
    case "QRIS":
      return { ...details, payment_type: "qris" as const, qris: { acquirer: "gopay" as const } };
    case "GOPAY":
      return { ...details, payment_type: "gopay" as const, gopay: { enable_callback: false } };
    case "SHOPEEPAY":
      return { ...details, payment_type: "shopeepay" as const, shopeepay: {} };
  }
}
