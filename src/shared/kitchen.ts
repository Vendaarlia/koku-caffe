import type { KitchenStatus } from "../db/schema";

export type ActiveKitchenStatus = Exclude<KitchenStatus, "SERVED">;

export type KitchenTicket = {
  id: string;
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  kitchenStatus: ActiveKitchenStatus;
  paidAt: string;
  preparingAt: string | null;
  readyAt: string | null;
  itemCount: number;
  items: { name: string; quantity: number; modifiers: string[]; notes: string | null }[];
};

export type KitchenOrders = { orders: KitchenTicket[]; serverTime: string };

export type KitchenStatusResult = {
  id: string;
  kitchenStatus: KitchenStatus;
  preparingAt?: string | null;
  readyAt?: string | null;
  servedAt?: string | null;
};

export type KitchenStockItem = { id: string; categoryId: string; name: string; price: number; isAvailable: boolean };
export type KitchenMenu = {
  categories: { id: string; name: string; slug: string; sortOrder: number }[];
  items: KitchenStockItem[];
  serverTime: string;
};