import { customAlphabet } from "nanoid";

const randomOrderCode = customAlphabet("23456789ABCDEFGHJKLMNPQRSTUVWXYZ", 4);
export const MAX_ORDER_NUMBER_RETRIES = 5;

export function generateOrderNumber() {
  return `KC-${randomOrderCode()}`;
}
