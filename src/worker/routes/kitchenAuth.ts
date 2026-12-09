import { Hono } from "hono";
import type { Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { kitchenLoginSchema } from "../../shared/schemas";
import { apiError } from "../middleware/errorHandler";
import { requireStaff } from "../middleware/requireStaff";
import { checkPinAttempt } from "../services/pinRateLimit";
import {
  hashLoginIp, importStaffKey, pinMatches, signStaffSession, STAFF_COOKIE, STAFF_COOKIE_OPTIONS, STAFF_SESSION_SECONDS,
} from "../services/staffSession";
import { kitchenOperations } from "./kitchen";

type AppEnv = { Bindings: Env };
const DEFAULT_DEMO_PIN = "1234"; // Nilai publik di PRD; tidak pernah diterima untuk login produksi.

function insecureConfig(c: Context<AppEnv>) {
  return apiError(c, 500, "CONFIG_INSECURE", "Konfigurasi login dapur belum aman.");
}

async function startSession(c: Context<AppEnv>, key: CryptoKey, demo: boolean) {
  setCookie(c, STAFF_COOKIE, await signStaffSession(key, demo), { ...STAFF_COOKIE_OPTIONS, maxAge: STAFF_SESSION_SECONDS });
  return c.body(null, 204);
}

export function kitchenRoute(demoMode: boolean) {
  const route = new Hono<AppEnv>();

  route.post("/auth/login", async (c) => {
    const parsed = kitchenLoginSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return apiError(c, 400, "VALIDATION_ERROR", "Data login tidak valid.", {
        fields: parsed.error.issues.map((issue) => ({ field: issue.path.join(".") || "body", message: issue.message })),
      });
    }

    try {
      const key = await importStaffKey(c.env.SESSION_SECRET);
      const expected = c.env.KITCHEN_PIN ?? (demoMode ? DEFAULT_DEMO_PIN : undefined);
      if (!key || !expected || (!demoMode && await pinMatches(key, expected, DEFAULT_DEMO_PIN))) {
        return insecureConfig(c);
      }
      const valid = await pinMatches(key, expected, parsed.data.pin);
      // Header ini diisi Cloudflare. Jangan ambil IP dari header proxy kiriman klien.
      const ip = c.req.header("CF-Connecting-IP")?.trim() || "unknown";
      const retryAfter = await checkPinAttempt(c.env.DB, await hashLoginIp(key, ip), !valid);
      if (retryAfter !== null) {
        c.header("Retry-After", String(retryAfter));
        return apiError(c, 429, "TOO_MANY_ATTEMPTS", "Terlalu banyak percobaan PIN. Coba lagi sebentar.");
      }
      if (!valid) return apiError(c, 401, "INVALID_PIN", "PIN salah.");
      return await startSession(c, key, demoMode);
    } catch (error) {
      console.error({ event: "staff_login_failed", errorName: error instanceof Error ? error.name : "UnknownError" });
      return apiError(c, 500, "INTERNAL_ERROR", "Login dapur belum bisa diproses. Silakan coba lagi.");
    }
  });

  if (demoMode) {
    route.post("/auth/demo", async (c) => {
      const key = await importStaffKey(c.env.SESSION_SECRET);
      if (!key) return insecureConfig(c);
      return startSession(c, key, true);
    });
  }

  route.use("/*", async (c, next) => {
    // Di luar demo, POST yang tidak terdaftar harus sampai ke penangan 404.
    if (!demoMode && c.req.method === "POST" && c.req.path === "/api/kitchen/auth/demo") return next();
    return requireStaff(c, next);
  });

  route.post("/auth/logout", (c) => {
    deleteCookie(c, STAFF_COOKIE, STAFF_COOKIE_OPTIONS);
    return c.body(null, 204);
  });

  route.get("/session", (c) => c.json({ authenticated: true }));
  route.route("/", kitchenOperations);
  return route;
}
