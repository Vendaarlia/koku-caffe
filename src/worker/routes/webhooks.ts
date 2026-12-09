import { Hono } from "hono";
import { apiError } from "../middleware/errorHandler";
import { handlePaymentWebhook } from "../services/paymentWebhook";

type AppEnv = {
  Bindings: Env & { MIDTRANS_SERVER_KEY?: string };
};

export const webhooksRoute = new Hono<AppEnv>();
const MAX_WEBHOOK_BODY_BYTES = 10 * 1024;

async function readWebhookBody(request: Request) {
  if (Number(request.headers.get("Content-Length")) > MAX_WEBHOOK_BODY_BYTES) return null;
  if (!request.body) return "";

  // Hitung byte yang benar-benar diterima, bukan hanya Content-Length.
  const buffer = new Uint8Array(MAX_WEBHOOK_BODY_BYTES);
  const reader = request.body.getReader();
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > MAX_WEBHOOK_BODY_BYTES - size) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder().decode(buffer.subarray(0, size));
}

webhooksRoute.post("/payment", async (c) => {
  let body: unknown;
  try {
    const text = await readWebhookBody(c.req.raw);
    if (text === null) return apiError(c, 413, "PAYLOAD_TOO_LARGE", "Body notifikasi melebihi batas 10 KiB.");
    body = JSON.parse(text);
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
