import { Hono } from "hono";
import type { Context } from "hono";
import { createOrderSchema } from "../../shared/schemas";
import { apiError } from "../middleware/errorHandler";
import { getOrderDetail, orderSummary } from "../services/orderDetail";
import { markOrderPaid } from "../services/orderPayment";
import { createOrder, OrderRequestError } from "../services/orderService";

type AppEnv = { Bindings: Env };

export const ordersRoute = new Hono<AppEnv>();

ordersRoute.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return apiError(c, 400, "VALIDATION_ERROR", "Body harus berupa JSON yang valid.", {
      fields: [{ field: "body", message: "JSON tidak valid." }],
    });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(c, 400, "VALIDATION_ERROR", "Data pesanan tidak valid.", {
      fields: parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
  }

  try {
    return c.json(await createOrder(c.env, parsed.data), 201);
  } catch (error) {
    if (error instanceof OrderRequestError) {
      return apiError(c, error.status, error.code, error.message, error.details);
    }
    return apiError(c, 500, "INTERNAL_ERROR", "Pesanan belum bisa dibuat. Silakan coba lagi.");
  }
});

function orderActionError(c: Context<AppEnv>, orderId: string, error: unknown, action: "read" | "simulate_pay") {
  const serverTime = action === "read" ? new Date().toISOString() : undefined;
  if (error instanceof OrderRequestError) {
    return apiError(c, error.status, error.code, error.message, error.details, serverTime);
  }
  console.error({ event: "order_action_failed", action, orderId, errorName: error instanceof Error ? error.name : "UnknownError" });
  return apiError(c, 500, "INTERNAL_ERROR", "Pesanan belum bisa diproses. Silakan coba lagi.", undefined, serverTime);
}

ordersRoute.get("/:id", async (c) => {
  const orderId = c.req.param("id");
  try {
    return c.json(await getOrderDetail(c.env.DB, orderId));
  } catch (error) {
    return orderActionError(c, orderId, error, "read");
  }
});

export const demoOrdersRoute = new Hono<AppEnv>();

demoOrdersRoute.post("/:id/simulate-pay", async (c) => {
  const orderId = c.req.param("id");
  try {
    const order = await markOrderPaid(c.env.DB, orderId, "SIMULATE");
    return c.json({ order: orderSummary(order) });
  } catch (error) {
    return orderActionError(c, orderId, error, "simulate_pay");
  }
});
