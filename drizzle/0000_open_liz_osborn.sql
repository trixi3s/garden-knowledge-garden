CREATE TABLE `resources` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`type` text NOT NULL,
	`category` text NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`url` text,
	`file_key` text,
	`file_name` text,
	`mime_type` text,
	`bytes` integer DEFAULT 0 NOT NULL,
	`pinned` integer DEFAULT 0 NOT NULL,
	`extraction_status` text DEFAULT 'ready' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `resources_owner_idx` ON `resources` (`owner_id`);