/**
 * Konstanta bersama klien & server.
 * Nilai mengikuti PRD Bagian 3.2 dan 4.
 */
export const PB1_PERCENT = 10;
export const PAYMENT_TTL_MS = 900_000;
export const PAYMENT_TTL_SECONDS = PAYMENT_TTL_MS / 1000;

/** Token QR tetap untuk Meja 04 pada mode demo (PRD 6.3). */
export const DEMO_TABLE_TOKEN = "04-q3w5k8m2";

/** Interval polling ketersediaan menu pelanggan (PRD 8.1). */
export const MENU_AVAILABILITY_POLL_MS = 15_000;

/** Batas input pelanggan (PRD 4.3). */
export const MAX_CUSTOMER_NAME_LENGTH = 30;
export const MAX_NOTES_LENGTH = 100;
export const MAX_LINE_QUANTITY = 20;
export const MAX_CART_LINES = 15;
