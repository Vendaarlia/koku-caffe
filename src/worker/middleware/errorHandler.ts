import type { Context } from "hono";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "INVALID_PIN"
  | "INVALID_SIGNATURE"
  | "TABLE_INVALID"
  | "ORDER_NOT_FOUND"
  | "NOT_FOUND"
  | "ITEM_UNAVAILABLE"
  | "ORDER_EXPIRED"
  | "ORDER_NOT_PENDING"
  | "STATUS_CONFLICT"
  | "ITEM_NOT_FOUND"
  | "MODIFIER_INVALID"
  | "INVALID_TRANSITION"
  | "PAYLOAD_TOO_LARGE"
  | "TOO_MANY_PENDING_ORDERS"
  | "TOO_MANY_ATTEMPTS"
  | "CONFIG_INSECURE"
  | "INTERNAL_ERROR";

type ErrorStatus = 400 | 401 | 404 | 409 | 413 | 422 | 429 | 500;

/**
 * Format error standar sesuai PRD 7.1/7.2.
 */
export function apiError(
  c: Context,
  status: ErrorStatus,
  code: ApiErrorCode,
  message: string,
  details?: Record<string, unknown>,
  serverTime?: string,
) {
  return c.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      ...(serverTime ? { serverTime } : {}),
    },
    status,
  );
}
