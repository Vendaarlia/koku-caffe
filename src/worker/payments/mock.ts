import type { PaymentProvider } from "./provider";

export const mockPaymentProvider: PaymentProvider = {
  name: "MOCK",
  async createPayment({ id, grandTotal }) {
    return { refId: null, payload: { qrString: `KOKU-MOCK|${id}|${grandTotal}` } };
  },
};
