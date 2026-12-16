CREATE TABLE `ai_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`sources` text NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`model` text NOT NULL,
	`step` text DEFAULT '' NOT NULL,
	`turns` text DEFAULT '[]' NOT NULL,
	`result` text,
	`error` text DEFAULT '' NOT NULL,
	`generated_resource_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_runs_owner_idx` ON `ai_runs` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `ai_runs_one_active_idx` ON `ai_runs` (`owner_id`) WHERE status = 'running';