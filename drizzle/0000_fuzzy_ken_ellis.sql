CREATE TABLE `board` (
	`id` text PRIMARY KEY NOT NULL,
	`room` text NOT NULL,
	`wallet` text NOT NULL,
	`action` text NOT NULL,
	`body` text NOT NULL,
	`target` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_room` ON `board` (`room`,`action`,`created`);--> statement-breakpoint
CREATE INDEX `by_sender` ON `board` (`wallet`,`created`);--> statement-breakpoint
CREATE INDEX `by_target` ON `board` (`target`,`created`);