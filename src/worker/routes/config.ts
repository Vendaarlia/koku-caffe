import { Hono } from "hono";
import { PAYMENT_TTL_SECONDS, PB1_PERCENT } from "../../shared/constants";

type AppEnv = {
  Bindings: Env;
};

export const configRoute = new Hono<AppEnv>();

configRoute.get("/", (c) =>
  c.json({
    demoMode: c.env.DEMO_MODE === "true",
    paymentProvider: c.env.PAYMENT_PROVIDER,
    paymentTtlSeconds: PAYMENT_TTL_SECONDS,
    pb1Percent: PB1_PERCENT,
  }),
);
