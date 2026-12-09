import { Hono } from "hono";
import { health } from "./routes/health";

const app = new Hono().basePath("/api");

app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.route("/health", health);

app.notFound((c) =>
  c.json(
    {
      error: {
        code: "NOT_FOUND",
        message: "Route tidak ditemukan.",
      },
    },
    404,
  ),
);

export default app;
