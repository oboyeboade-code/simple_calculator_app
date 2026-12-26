ALTER TABLE `history` ADD `client_id` text;--> statement-breakpoint
-- Give rows saved before this migration a stable ID, so browsers that re-upload them don't create copies.
UPDATE `history` SET `client_id` = 'legacy-' || `id` WHERE `client_id` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `history_username_client_id_unique` ON `history` (`username`,`client_id`);
