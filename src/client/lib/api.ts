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

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    headers: { Accept: "application/json" },
  });

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const errorBody = body as ErrorBody | null;
    throw new ApiError(
      response.status,
      errorBody?.error?.code ?? "UNKNOWN",
      errorBody?.error?.message ?? "Permintaan gagal. Silakan coba lagi.",
      errorBody?.error?.details,
    );
  }

  return body as T;
}

export function fetchConfig(): Promise<ConfigResponse> {
  return getJson<ConfigResponse>("/api/config");
}

export function fetchMenu(qrToken: string): Promise<MenuResponse> {
  return getJson<MenuResponse>(`/api/menu?t=${encodeURIComponent(qrToken)}`);
}

export function fetchMenuAvailability(
  qrToken: string,
): Promise<AvailabilityResponse> {
  return getJson<AvailabilityResponse>(
    `/api/menu/availability?t=${encodeURIComponent(qrToken)}`,
  );
}
