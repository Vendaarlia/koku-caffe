CREATE TABLE `kitchen_pin_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`ip_hash` text NOT NULL,
	`attempted_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_kitchen_pin_ip_time` ON `kitchen_pin_attempts` (`ip_hash`,`attempted_at`);--> statement-breakpoint
CREATE INDEX `idx_kitchen_pin_attempted_at` ON `kitchen_pin_attempts` (`attempted_at`);