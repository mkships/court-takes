CREATE TABLE "match_fetches" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "match_fetches_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"requests" integer NOT NULL,
	"kind" text NOT NULL,
	"ok" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "level" text DEFAULT 'tour' NOT NULL;--> statement-breakpoint
CREATE INDEX "match_fetches_at_index" ON "match_fetches" USING btree ("at");