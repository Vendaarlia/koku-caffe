CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `menu_items` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`price` integer NOT NULL,
	`image_url` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`modifiers` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_available` integer DEFAULT true NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_menu_category` ON `menu_items` (`category_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`menu_item_id` text NOT NULL,
	`menu_name_snapshot` text NOT NULL,
	`base_price_snapshot` integer NOT NULL,
	`unit_price_snapshot` integer NOT NULL,
	`quantity` integer NOT NULL,
	`selected_modifiers` text DEFAULT '[]' NOT NULL,
	`notes` text,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_order_items_order` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`order_number` text NOT NULL,
	`table_id` text NOT NULL,
	`customer_name` text NOT NULL,
	`subtotal` integer NOT NULL,
	`tax_amount` integer NOT NULL,
	`grand_total` integer NOT NULL,
	`payment_method` text NOT NULL,
	`payment_provider` text NOT NULL,
	`payment_status` text DEFAULT 'PENDING' NOT NULL,
	`payment_ref_id` text,
	`payment_payload` text,
	`kitchen_status` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`paid_at` integer,
	`preparing_at` integer,
	`ready_at` integer,
	`served_at` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`table_id`) REFERENCES `tables`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_order_number_unique` ON `orders` (`order_number`);--> statement-breakpoint
CREATE INDEX `idx_orders_kitchen` ON `orders` (`payment_status`,`kitchen_status`,`paid_at`);--> statement-breakpoint
CREATE INDEX `idx_orders_expiry` ON `orders` (`payment_status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_orders_table` ON `orders` (`table_id`,`payment_status`);--> statement-breakpoint
CREATE TABLE `payment_events` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text,
	`source` text NOT NULL,
	`external_status` text,
	`result` text NOT NULL,
	`raw_payload` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_payment_events_order` ON `payment_events` (`order_id`);--> statement-breakpoint
CREATE TABLE `tables` (
	`id` text PRIMARY KEY NOT NULL,
	`table_number` text NOT NULL,
	`qr_token` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tables_table_number_unique` ON `tables` (`table_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `tables_qr_token_unique` ON `tables` (`qr_token`);