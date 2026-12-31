CREATE TABLE "match_previews" (
	"match_id" text PRIMARY KEY NOT NULL,
	"stats" jsonb NOT NULL,
	"take" jsonb NOT NULL,
	"source" text NOT NULL,
	"model" text,
	"cost_usd" real DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "match_previews" ADD CONSTRAINT "match_previews_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;