import { describe, expect, it, vi } from "vitest";
import { createMidtransProvider, MidtransError } from "./midtrans";
import { getPaymentProvider } from "./provider";

const serverKey = "SB-Mid-server-test";
const now = () => new Date("2026-12-09T10:00:00.000Z");
const expiresAt = new Date("2026-12-09T10:15:00.000Z");

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function provider(response: Response, isProduction = false) {
  const fetchImpl = vi.fn<typeof fetch>(async () => response);
  return {
    fetchImpl,
    midtrans: createMidtransProvider({ serverKey, isProduction, fetchImpl, now }),
  };
}

function requestBody(fetchImpl: ReturnType<typeof vi.fn<typeof fetch>>) {
  const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

describe("Midtrans Core API provider", () => {
  it("membuat charge QRIS di sandbox dan mengambil URL QR dari actions", async () => {
    const { fetchImpl, midtrans } = provider(jsonResponse({
      status_code: "201",
      status_message: "QRIS transaction is created",
      transaction_id: "trx-qris",
      transaction_status: "pending",
      actions: [
        { name: "generate-qr-code-v2", method: "GET", url: "https://example.test/qr-v2.png" },
        { name: "generate-qr-code", method: "GET", url: "https://example.test/qr.png" },
      ],
    }));

    const result = await midtrans.createPayment({ id: "ord_1", grandTotal: 44000, method: "QRIS", expiresAt });

    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.sandbox.midtrans.com/v2/charge");
    expect(init.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
    });
    expect(requestBody(fetchImpl)).toMatchObject({
      payment_type: "qris",
      transaction_details: { order_id: "ord_1", gross_amount: 44000 },
      custom_expiry: { expiry_duration: 15, unit: "minute" },
      qris: { acquirer: "gopay" },
    });
    expect(result).toEqual({
      refId: "trx-qris",
      payload: { qrUrl: "https://example.test/qr-v2.png" },
    });
  });

  it("memakai QR string bila tersedia dan mendukung mode produksi", async () => {
    const { fetchImpl, midtrans } = provider(jsonResponse({
      status_code: "201",
      transaction_id: "trx-string",
      qr_string: "00020101021226610014COM.GO-JEK.WWW",
    }), true);

    const result = await midtrans.createPayment({ id: "ord_2", grandTotal: 22000, method: "GOPAY", expiresAt });

    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.midtrans.com/v2/charge");
    expect(requestBody(fetchImpl)).toMatchObject({
      payment_type: "gopay",
      gopay: { enable_callback: false },
    });
    expect(result).toEqual({
      refId: "trx-string",
      payload: { qrString: "00020101021226610014COM.GO-JEK.WWW" },
    });
  });

  it("mengambil deeplink GoPay dan ShopeePay dari actions", async () => {
    for (const [method, paymentType] of [["GOPAY", "gopay"], ["SHOPEEPAY", "shopeepay"]] as const) {
      const { fetchImpl, midtrans } = provider(jsonResponse({
        status_code: "201",
        transaction_id: `trx-${paymentType}`,
        transaction_status: "pending",
        actions: [
          { name: "deeplink-redirect", method: "GET", url: `https://example.test/${paymentType}` },
        ],
      }));

      const result = await midtrans.createPayment({ id: `ord_${paymentType}`, grandTotal: 33000, method, expiresAt });

      expect(requestBody(fetchImpl)).toMatchObject({ payment_type: paymentType });
      expect(result).toEqual({
        refId: `trx-${paymentType}`,
        payload: { deeplinkUrl: `https://example.test/${paymentType}` },
      });
    }
  });

  it("melempar MidtransError saat respons gagal atau tanpa kode pembayaran", async () => {
    const denied = provider(jsonResponse({ status_code: "401", status_message: "Access denied" }, 401));
    await expect(denied.midtrans.createPayment({
      id: "ord_3", grandTotal: 10000, method: "QRIS", expiresAt,
    })).rejects.toBeInstanceOf(MidtransError);

    const empty = provider(jsonResponse({ status_code: "201", transaction_id: "trx-4", actions: [] }));
    await expect(empty.midtrans.createPayment({
      id: "ord_4", grandTotal: 10000, method: "SHOPEEPAY", expiresAt,
    })).rejects.toThrow("tidak mengembalikan kode QR atau deeplink");
  });

  it("memilih provider dari env dan menolak Midtrans tanpa server key", () => {
    expect(getPaymentProvider({ PAYMENT_PROVIDER: "mock" }).name).toBe("MOCK");
    expect(getPaymentProvider({
      PAYMENT_PROVIDER: "midtrans",
      MIDTRANS_SERVER_KEY: serverKey,
    }).name).toBe("MIDTRANS");
    expect(() => getPaymentProvider({ PAYMENT_PROVIDER: "midtrans" }))
      .toThrow("MIDTRANS_SERVER_KEY belum diatur");
    expect(() => getPaymentProvider({ PAYMENT_PROVIDER: "xendit" }))
      .toThrow("Payment provider tidak didukung");
  });
});
