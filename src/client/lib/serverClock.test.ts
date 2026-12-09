import { afterEach, expect, it, vi } from "vitest";
import { pollingDelay } from "./polling";

afterEach(() => vi.restoreAllMocks());

it("timer memakai jam server, bukan jam ponsel, dan tidak mundur karena respons lama", async () => {
  const time = Date.parse("2026-12-09T08:15:00.000Z");
  const expiry = new Date(time + 900_000).toISOString();
  const device = vi.spyOn(Date, "now").mockReturnValue(time + 3_600_000);
  const ticks = vi.spyOn(performance, "now").mockReturnValue(200);
  const { remainingPaymentSeconds, syncServerClock } = await import("./serverClock");
  syncServerClock(new Date(time).toISOString());
  expect(remainingPaymentSeconds(expiry)).toBe(900);

  device.mockReturnValue(time - 3_600_000);
  ticks.mockReturnValue(5200);
  syncServerClock(new Date(time - 1000).toISOString());
  expect(remainingPaymentSeconds(expiry)).toBe(895);
  ticks.mockReturnValue(901_200);
  expect(remainingPaymentSeconds(expiry)).toBe(0);
});

it("jeda polling berlipat setelah setiap kegagalan dan dibatasi 15 detik", () => {
  expect([0, 1, 2, 3, 4].map((failures) => pollingDelay(2500, failures))).toEqual([2500, 5000, 10_000, 15_000, 15_000]);
  expect([0, 1, 2].map((failures) => pollingDelay(4000, failures))).toEqual([4000, 8000, 15_000]);
});
