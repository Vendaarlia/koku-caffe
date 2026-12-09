import { Hono } from "hono";
import { apiError } from "./middleware/errorHandler";
import { configRoute } from "./routes/config";
import { health } from "./routes/health";
import { menuRoute } from "./routes/menu";

const app = new Hono().basePath("/api");

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.route("/health", health);
app.route("/config", configRoute);
app.route("/menu", menuRoute);

app.notFound((c) => apiError(c, 404, "NOT_FOUND", "Route tidak ditemukan."));

export default app;
