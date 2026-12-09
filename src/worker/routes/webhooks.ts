import { Hono } from "hono";
import { apiError } from "../middleware/errorHandler";
import { handlePaymentWebhook } from "../services/paymentWebhook";

type AppEnv = {
  Bindings: Env & { MIDTRANS_SERVER_KEY?: string };
};

export const webhooksRoute = new Hono<AppEnv>();

webhooksRoute.post("/payment", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return apiError(c, 400, "VALIDATION_ERROR", "Body harus berupa JSON yang valid.");
  }

  try {
    const result = await handlePaymentWebhook(c.env.DB, body, {
      serverKey: c.env.MIDTRANS_SERVER_KEY,
    });
    if (result.status === 200) return c.json(result.body, 200);
    return apiError(c, result.status, result.code, result.message);
  } catch (error) {
    console.error({
      event: "payment_webhook_failed",
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return apiError(c, 500, "INTERNAL_ERROR", "Notifikasi pembayaran belum bisa diproses.");
  }
});
