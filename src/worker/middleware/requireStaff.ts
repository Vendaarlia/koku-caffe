import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { importStaffKey, STAFF_COOKIE, verifyStaffSession } from "../services/staffSession";
import { apiError } from "./errorHandler";

export const requireStaff = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  const token = getCookie(c, STAFF_COOKIE);
  const key = token ? await importStaffKey(c.env.SESSION_SECRET) : null;
  if (!token || !key || !await verifyStaffSession(key, token, c.env.DEMO_MODE === "true")) {
    return apiError(c, 401, "UNAUTHORIZED", "Sesi staf tidak ada atau sudah kedaluwarsa.");
  }
  await next();
});
