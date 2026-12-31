ALTER TABLE "tournaments" ADD COLUMN "country" text;--> statement-breakpoint
-- The next fetch fills in the rest. This one is already on the board.
UPDATE "tournaments" SET "country" = 'AUS' WHERE "source_name" = 'United Cup - Australia';
