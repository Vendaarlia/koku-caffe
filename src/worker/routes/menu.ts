import { Hono } from "hono";
import { apiError } from "../middleware/errorHandler";
import {
  findActiveTableByToken,
  getMenu,
  getMenuAvailability,
} from "../services/menuService";

type AppEnv = {
  Bindings: Env;
};

export const menuRoute = new Hono<AppEnv>();

menuRoute.get("/", async (c) => {
  const table = await findActiveTableByToken(c.env.DB, c.req.query("t") ?? "");

  if (!table) {
    return apiError(
      c,
      404,
      "TABLE_INVALID",
      "Kode meja tidak valid atau tidak aktif.",
    );
  }

  const menu = await getMenu(c.env.DB);

  return c.json({
    table,
    categories: menu.categories,
    items: menu.items,
    serverTime: new Date().toISOString(),
  });
});

menuRoute.get("/availability", async (c) => {
  const table = await findActiveTableByToken(c.env.DB, c.req.query("t") ?? "");

  if (!table) {
    return apiError(
      c,
      404,
      "TABLE_INVALID",
      "Kode meja tidak valid atau tidak aktif.",
    );
  }

  const items = await getMenuAvailability(c.env.DB);

  return c.json({
    items,
    serverTime: new Date().toISOString(),
  });
});
