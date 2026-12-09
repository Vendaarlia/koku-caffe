import type { PaymentMethod, PaymentProviderName } from "../../db/schema";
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

export function getPaymentProvider(name: string): PaymentProvider {
  if (name === "mock") return mockPaymentProvider;
  throw new Error("Payment provider tidak didukung pada M4a.");
}
