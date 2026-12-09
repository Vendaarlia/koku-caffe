import { z } from "zod";
import {
  MAX_CART_LINES,
  MAX_CUSTOMER_NAME_LENGTH,
  MAX_LINE_QUANTITY,
  MAX_NOTES_LENGTH,
} from "./constants";
import { kitchenStatuses } from "./status";

export const createOrderSchema = z.object({
  qrToken: z.string(),
  customerName: z.string()
    .refine((name) => !/\p{Cc}/u.test(name), "Nama tidak boleh memuat karakter kontrol.")
    .pipe(z.string().trim().min(1).max(MAX_CUSTOMER_NAME_LENGTH)),
  paymentMethod: z.enum(["QRIS", "GOPAY", "SHOPEEPAY"]),
  items: z.array(z.object({
    menuItemId: z.string(),
    quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
    selectedModifiers: z.array(z.object({ groupId: z.string(), optionId: z.string() })),
    notes: z.string().max(MAX_NOTES_LENGTH).optional(),
  })).min(1).max(MAX_CART_LINES),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const kitchenLoginSchema = z.object({ pin: z.string().min(1) });

export const kitchenTransitionSchema = z.object({ from: z.enum(kitchenStatuses), to: z.enum(kitchenStatuses) });
export const kitchenStockSchema = z.object({ isAvailable: z.boolean() });
