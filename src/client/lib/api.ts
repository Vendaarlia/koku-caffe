import type { KitchenStatus, PaymentMethod, PaymentProviderName, PaymentStatus } from "../../db/schema";
import type { KitchenMenu, KitchenOrders, KitchenStatusResult, KitchenStockItem } from "../../shared/kitchen";
import type { CreateOrderInput } from "../../shared/schemas";
import type { getDisplayStatus } from "../../shared/status";
import { syncServerClock } from "./serverClock";

export type ModifierOption = {
  id: string;
  label: string;
  extraPrice: number;
};

export type ModifierGroup = {
  id: string;
  name: string;
  required: boolean;
  options: ModifierOption[];
};

export type ConfigResponse = {
  demoMode: boolean;
  paymentProvider: string;
  paymentTtlSeconds: number;
  pb1Percent: number;
};

export type MenuTable = {
  id: string;
  tableNumber: string;
  qrToken: string;
};

export type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type MenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  tags: string[];
  modifiers: ModifierGroup[];
  isAvailable: boolean;
};

export type MenuResponse = {
  table: MenuTable;
  categories: MenuCategory[];
  items: MenuItem[];
  serverTime: string;
};

export type AvailabilityResponse = {
  items: Array<{ id: string; isAvailable: boolean }>;
  serverTime: string;
};

type OrderHeader = {
  id: string;
  orderNumber: string;
  customerName: string;
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  displayStatus: ReturnType<typeof getDisplayStatus>;
  createdAt: string;
  expiresAt: string;
};

export type OrderSummary = OrderHeader & {
  kitchenStatus: KitchenStatus | null;
  paidAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
};

type PaymentDetails = {
  provider: PaymentProviderName;
  qrString: string | null;
  qrUrl: string | null;
  deeplinkUrl: string | null;
};

export type OrderDetail = {
  order: OrderSummary;
  table: Pick<MenuTable, "tableNumber" | "qrToken">;
  items: Array<{
    name: string;
    quantity: number;
    basePrice: number;
    unitPrice: number;
    lineTotal: number;
    modifiers: Array<{ groupName: string; optionLabel: string; extraPrice: number }>;
    notes: string | null;
  }>;
  payment: PaymentDetails | null;
  serverTime: string;
};

type OrderCreated = {
  order: OrderHeader & Pick<MenuTable, "tableNumber">;
  payment: PaymentDetails;
  serverTime: string;
};

type ErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  readonly retryAfter?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
    retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  const response = await fetch(path, { ...init, headers });
  if (response.status === 204) return undefined as T;

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (body && typeof body === "object" && "serverTime" in body && typeof body.serverTime === "string") {
    syncServerClock(body.serverTime);
  }

  if (!response.ok || body === null) {
    const errorBody = body as ErrorBody | null;
    throw new ApiError(
      response.status,
      errorBody?.error?.code ?? "UNKNOWN",
      errorBody?.error?.message ?? "Permintaan gagal. Silakan coba lagi.",
      errorBody?.error?.details,
      Number(response.headers.get("Retry-After")) || undefined,
    );
  }

  return body as T;
}

export function fetchConfig(): Promise<ConfigResponse> {
  return requestJson<ConfigResponse>("/api/config");
}

export function fetchMenu(qrToken: string): Promise<MenuResponse> {
  return requestJson<MenuResponse>(`/api/menu?t=${encodeURIComponent(qrToken)}`);
}

export function fetchMenuAvailability(qrToken: string, signal?: AbortSignal) {
  return requestJson<AvailabilityResponse>(`/api/menu/availability?t=${encodeURIComponent(qrToken)}`, { signal });
}

export function createOrder(input: CreateOrderInput) {
  return requestJson<OrderCreated>("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function fetchOrder(orderId: string, signal?: AbortSignal) {
  return requestJson<OrderDetail>(`/api/orders/${encodeURIComponent(orderId)}`, { signal });
}

export function simulatePayment(orderId: string) {
  return requestJson<{ order: OrderSummary }>(`/api/orders/${encodeURIComponent(orderId)}/simulate-pay`, { method: "POST" });
}

const kitchenBase = "/api/kitchen";

export async function fetchKitchenSession(signal?: AbortSignal) {
  try {
    const { authenticated } = await requestJson<{ authenticated: boolean }>(`${kitchenBase}/session`, { signal });
    return authenticated;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return false;
    throw error;
  }
}

function jsonBody(method: "POST" | "PATCH", body: object): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function kitchenLogin(pin: string) {
  return requestJson<void>(`${kitchenBase}/auth/login`, jsonBody("POST", { pin }));
}

export function kitchenDemoLogin() {
  return requestJson<void>(`${kitchenBase}/auth/demo`, { method: "POST" });
}

export function kitchenLogout() {
  return requestJson<void>(`${kitchenBase}/auth/logout`, { method: "POST" });
}

export function fetchKitchenOrders(signal?: AbortSignal) {
  return requestJson<KitchenOrders>(`${kitchenBase}/orders`, { signal });
}

export function setKitchenOrderStatus(id: string, from: KitchenStatus, to: KitchenStatus) {
  return requestJson<KitchenStatusResult>(`${kitchenBase}/orders/${encodeURIComponent(id)}/status`, jsonBody("PATCH", { from, to }));
}

export function fetchKitchenMenu(signal?: AbortSignal) {
  return requestJson<KitchenMenu>(`${kitchenBase}/menu`, { signal });
}

export function setKitchenStock(id: string, isAvailable: boolean) {
  return requestJson<Pick<KitchenStockItem, "id" | "isAvailable">>(`${kitchenBase}/menu/${encodeURIComponent(id)}/stock`, jsonBody("PATCH", { isAvailable }));
}
