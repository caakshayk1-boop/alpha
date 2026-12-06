CREATE TABLE `circle_blocks` (
	`circle` text NOT NULL,
	`user` text NOT NULL,
	PRIMARY KEY(`circle`, `user`)
);
--> statement-breakpoint
CREATE TABLE `circles` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`invite_hash` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `circles_invite_hash_unique` ON `circles` (`invite_hash`);--> statement-breakpoint
CREATE TABLE `circle_follows` (
	`circle` text NOT NULL,
	`follower` text NOT NULL,
	`following` text NOT NULL,
	PRIMARY KEY(`circle`, `follower`, `following`)
);
--> statement-breakpoint
CREATE TABLE `circle_members` (
	`circle` text NOT NULL,
	`user` text NOT NULL,
	`policy` text DEFAULT '{}' NOT NULL,
	PRIMARY KEY(`circle`, `user`)
);
--> statement-breakpoint
CREATE TABLE `circle_people` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `circle_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`circle` text NOT NULL,
	`user` text NOT NULL,
	`day` text NOT NULL,
	`payload` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_post_per_day` ON `circle_posts` (`circle`,`user`,`day`);