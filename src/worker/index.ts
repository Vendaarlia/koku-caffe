import { Hono } from "hono";
import { apiError } from "./middleware/errorHandler";
import { configRoute } from "./routes/config";
import { health } from "./routes/health";
import { kitchenRoute } from "./routes/kitchenAuth";
import { menuRoute } from "./routes/menu";
import { demoOrdersRoute, ordersRoute } from "./routes/orders";
import { webhooksRoute } from "./routes/webhooks";
import { runMaintenanceCron } from "./services/maintenance";

function createApp(demoMode: boolean, midtrans: boolean) {
  const app = new Hono().basePath("/api");

  app.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  app.route("/health", health);
  app.route("/config", configRoute);
  app.route("/menu", menuRoute);
  app.route("/orders", ordersRoute);
  if (demoMode) app.route("/orders", demoOrdersRoute);
  if (midtrans) app.route("/webhooks", webhooksRoute);
  app.route("/kitchen", kitchenRoute(demoMode));

  app.notFound((c) => apiError(c, 404, "NOT_FOUND", "Route tidak ditemukan."));
  return app;
}

const app = createApp(false, false);
const demoApp = createApp(true, false);
const midtransApp = createApp(false, true);
const demoMidtransApp = createApp(true, true);

export function appFor(demoMode?: string, paymentProvider?: string) {
  const demo = demoMode === "true";
  if (paymentProvider === "midtrans") return demo ? demoMidtransApp : midtransApp;
  return demo ? demoApp : app;
}

export default {
  fetch(request, env, ctx) {
    return appFor(env.DEMO_MODE, env.PAYMENT_PROVIDER).fetch(request, env, ctx);
  },
  async scheduled(controller, env) {
    const result = await runMaintenanceCron(controller.cron, controller.scheduledTime, env.DB);
    console.log({ event: "maintenance_cron", cron: controller.cron, ...result });
  },
} satisfies ExportedHandler<Env>;
