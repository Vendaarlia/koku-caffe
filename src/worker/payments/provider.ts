import type { PaymentMethod, PaymentProviderName } from "../../db/schema";
import { createMidtransProvider } from "./midtrans";
import { mockPaymentProvider } from "./mock";

export interface PaymentProvider {
  name: PaymentProviderName;
  createPayment(order: {
    id: string;
    grandTotal: number;
    method: PaymentMethod;
    expiresAt: Date;
  }): Promise<{
    refId: string | null;
    payload: { qrString?: string; qrUrl?: string; deeplinkUrl?: string };
  }>;
}

export type PaymentEnv = {
  PAYMENT_PROVIDER?: string;
  MIDTRANS_SERVER_KEY?: string;
  MIDTRANS_IS_PRODUCTION?: string;
};

export function getPaymentProvider(env: PaymentEnv): PaymentProvider {
  if (env.PAYMENT_PROVIDER === "mock") return mockPaymentProvider;

  if (env.PAYMENT_PROVIDER === "midtrans") {
    if (!env.MIDTRANS_SERVER_KEY) {
      throw new Error("MIDTRANS_SERVER_KEY belum diatur untuk PAYMENT_PROVIDER=midtrans.");
    }
    return createMidtransProvider({
      serverKey: env.MIDTRANS_SERVER_KEY,
      isProduction: env.MIDTRANS_IS_PRODUCTION === "true",
    });
  }

  throw new Error(`Payment provider tidak didukung: ${env.PAYMENT_PROVIDER ?? "(kosong)"}.`);
}
