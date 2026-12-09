import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

// ───────── Tipe domain ─────────
export interface ModifierOption {
  id: string;
  label: string;
  extraPrice: number; // integer Rupiah
}
export interface ModifierGroup {
  id: string;
  name: string;
  required: boolean;      // pilihan tunggal (radio)
  options: ModifierOption[];
}
export interface ModifierSnapshot {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  extraPrice: number;
}

export type PaymentMethod = 'QRIS' | 'GOPAY' | 'SHOPEEPAY';
export type PaymentStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';
export type KitchenStatus = 'WAITING' | 'PREPARING' | 'READY' | 'SERVED';
export type PaymentProviderName = 'MOCK' | 'MIDTRANS';

// ───────── Tabel ─────────
export const tables = sqliteTable('tables', {
  id: text('id').primaryKey(),                       // 'tbl-04'
  tableNumber: text('table_number').notNull().unique(), // '04'
  qrToken: text('qr_token').notNull().unique(),      // '04-q3w5k8m2'
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const menuItems = sqliteTable('menu_items', {
  id: text('id').primaryKey(),
  categoryId: text('category_id').notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),                 // Rupiah penuh, mis. 38000
  imageUrl: text('image_url'),                       // NULLABLE: kosong → placeholder
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default([]),
  modifiers: text('modifiers', { mode: 'json' }).$type<ModifierGroup[] | null>(),
  sortOrder: integer('sort_order').notNull().default(0),
  isAvailable: integer('is_available', { mode: 'boolean' }).notNull().default(true),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_menu_category').on(t.categoryId, t.sortOrder),
]);

export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),                       // 'ord_' + nanoid(16)
  orderNumber: text('order_number').notNull().unique(), // 'KC-4F7A'
  tableId: text('table_id').notNull().references(() => tables.id),
  customerName: text('customer_name').notNull(),

  subtotal: integer('subtotal').notNull(),
  taxAmount: integer('tax_amount').notNull(),
  grandTotal: integer('grand_total').notNull(),

  paymentMethod: text('payment_method').$type<PaymentMethod>().notNull(),
  paymentProvider: text('payment_provider').$type<PaymentProviderName>().notNull(),
  paymentStatus: text('payment_status').$type<PaymentStatus>().notNull().default('PENDING'),
  paymentRefId: text('payment_ref_id'),              // id transaksi di gateway
  paymentPayload: text('payment_payload', { mode: 'json' })
    .$type<{ qrString?: string; qrUrl?: string; deeplinkUrl?: string } | null>(),

  kitchenStatus: text('kitchen_status').$type<KitchenStatus | null>(), // NULL sampai PAID

  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
  preparingAt: integer('preparing_at', { mode: 'timestamp_ms' }),
  readyAt: integer('ready_at', { mode: 'timestamp_ms' }),
  servedAt: integer('served_at', { mode: 'timestamp_ms' }),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_orders_kitchen').on(t.paymentStatus, t.kitchenStatus, t.paidAt),
  index('idx_orders_expiry').on(t.paymentStatus, t.expiresAt),
  index('idx_orders_table').on(t.tableId, t.paymentStatus),
]);

export const orderItems = sqliteTable('order_items', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: text('menu_item_id').notNull().references(() => menuItems.id),
  menuNameSnapshot: text('menu_name_snapshot').notNull(),
  basePriceSnapshot: integer('base_price_snapshot').notNull(),  // harga dasar menu
  unitPriceSnapshot: integer('unit_price_snapshot').notNull(),  // dasar + modifier
  quantity: integer('quantity').notNull(),
  selectedModifiers: text('selected_modifiers', { mode: 'json' })
    .$type<ModifierSnapshot[]>().notNull().default([]),
  notes: text('notes'),
}, (t) => [
  index('idx_order_items_order').on(t.orderId),
]);

// Log audit pembayaran: simulate-pay dan webhook
export const paymentEvents = sqliteTable('payment_events', {
  id: text('id').primaryKey(),
  orderId: text('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  source: text('source').$type<'SIMULATE' | 'WEBHOOK'>().notNull(),
  externalStatus: text('external_status'),           // mis. 'settlement'
  result: text('result').notNull(),                  // 'APPLIED' | 'DUPLICATE' | 'IGNORED_EXPIRED' | 'REJECTED_SIGNATURE' | ...
  rawPayload: text('raw_payload', { mode: 'json' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_payment_events_order').on(t.orderId),
]);

// Hanya mencatat kegagalan PIN; pengenal IP berupa HMAC, bukan IP mentah.
export const kitchenPinAttempts = sqliteTable('kitchen_pin_attempts', {
  id: text('id').primaryKey(),
  ipHash: text('ip_hash').notNull(),
  attemptedAt: integer('attempted_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_kitchen_pin_ip_time').on(t.ipHash, t.attemptedAt),
  index('idx_kitchen_pin_attempted_at').on(t.attemptedAt),
]);
