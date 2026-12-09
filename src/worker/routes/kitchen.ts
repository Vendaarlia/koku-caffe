import { Hono } from "hono";
import type { Context } from "hono";
import { kitchenStockSchema, kitchenTransitionSchema } from "../../shared/schemas";
import { isValidKitchenTransition } from "../../shared/status";
import { apiError } from "../middleware/errorHandler";
import { getKitchenMenu, getKitchenOrders, updateKitchenStatus, updateKitchenStock } from "../services/kitchenService";

type AppEnv = { Bindings: Env };
export const kitchenOperations = new Hono<AppEnv>();

function invalidBody(c: Context<AppEnv>, issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
  return apiError(c, 400, "VALIDATION_ERROR", "Data dapur tidak valid.", {
    fields: issues.map((issue) => ({ field: issue.path.map(String).join(".") || "body", message: issue.message })),
  });
}

kitchenOperations.onError((error, c) => {
  console.error({ event: "kitchen_operation_failed", method: c.req.method, errorName: error.name });
  return apiError(c, 500, "INTERNAL_ERROR", "Data dapur belum bisa diproses. Silakan coba lagi.", undefined,
    c.req.method === "GET" ? new Date().toISOString() : undefined);
});

kitchenOperations.get("/orders", async (c) => c.json(await getKitchenOrders(c.env.DB)));

kitchenOperations.patch("/orders/:id/status", async (c) => {
  const parsed = kitchenTransitionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return invalidBody(c, parsed.error.issues);
  const { from, to } = parsed.data;
  if (!isValidKitchenTransition(from, to)) return apiError(c, 422, "INVALID_TRANSITION", "Perubahan status tidak diizinkan.");
  const result = await updateKitchenStatus(c.env.DB, c.req.param("id"), from, to);
  switch (result.kind) {
    case "updated": return c.json(result.order);
    case "missing": return apiError(c, 404, "ORDER_NOT_FOUND", "Pesanan tidak ditemukan.");
    case "unpaid": return apiError(c, 409, "ORDER_NOT_PENDING", "Pesanan belum dibayar.");
    case "conflict": return apiError(c, 409, "STATUS_CONFLICT", "Tiket sudah diperbarui.", { currentStatus: result.currentStatus });
  }
});

kitchenOperations.get("/menu", async (c) => c.json(await getKitchenMenu(c.env.DB)));

kitchenOperations.patch("/menu/:id/stock", async (c) => {
  const parsed = kitchenStockSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return invalidBody(c, parsed.error.issues);
  const item = await updateKitchenStock(c.env.DB, c.req.param("id"), parsed.data.isAvailable);
  if (!item) return apiError(c, 422, "ITEM_NOT_FOUND", "Menu tidak ditemukan.");
  return c.json(item);
});