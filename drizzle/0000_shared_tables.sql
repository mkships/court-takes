CREATE TYPE "public"."match_status" AS ENUM('scheduled', 'in_progress', 'finished', 'retired', 'defaulted', 'walkover', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."side" AS ENUM('a', 'b');--> statement-breakpoint
CREATE TYPE "public"."surface" AS ENUM('hard', 'clay', 'grass');--> statement-breakpoint
CREATE TYPE "public"."tour" AS ENUM('ATP', 'WTA');--> statement-breakpoint
CREATE TABLE "daily_eight" (
	"day" date NOT NULL,
	"position" integer NOT NULL,
	"match_id" text NOT NULL,
	CONSTRAINT "daily_eight_day_position_pk" PRIMARY KEY("day","position")
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" text PRIMARY KEY NOT NULL,
	"tournament_id" text NOT NULL,
	"round" text NOT NULL,
	"best_of" integer NOT NULL,
	"player_a" text NOT NULL,
	"player_b" text NOT NULL,
	"seed_a" integer,
	"seed_b" integer,
	"starts_at" timestamp with time zone,
	"status" "match_status" DEFAULT 'scheduled' NOT NULL,
	"winner" "side",
	"sets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "best_of_3_or_5" CHECK ("matches"."best_of" in (3, 5))
);
--> statement-breakpoint
CREATE TABLE "player_ids" (
	"source" text NOT NULL,
	"source_id" text NOT NULL,
	"player_id" text NOT NULL,
	CONSTRAINT "player_ids_source_source_id_pk" PRIMARY KEY("source","source_id")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" text PRIMARY KEY NOT NULL,
	"tour" "tour" NOT NULL,
	"name" text NOT NULL,
	"short" text NOT NULL,
	"country" text,
	"born_on" date
);
--> statement-breakpoint
CREATE TABLE "predictions" (
	"match_id" text PRIMARY KEY NOT NULL,
	"chance_a" integer NOT NULL,
	"why" text NOT NULL,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chance_from_1_to_99" CHECK ("predictions"."chance_a" between 1 and 99)
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"player_id" text PRIMARY KEY NOT NULL,
	"as_of" date NOT NULL,
	"overall" real NOT NULL,
	"hard" real NOT NULL,
	"clay" real NOT NULL,
	"grass" real NOT NULL,
	"overall_matches" integer NOT NULL,
	"hard_matches" integer NOT NULL,
	"clay_matches" integer NOT NULL,
	"grass_matches" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tournaments" (
	"id" text PRIMARY KEY NOT NULL,
	"tour" "tour" NOT NULL,
	"name" text NOT NULL,
	"city" text,
	"surface" "surface" NOT NULL,
	"grand_slam" boolean DEFAULT false NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date
);
--> statement-breakpoint
ALTER TABLE "daily_eight" ADD CONSTRAINT "daily_eight_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_player_a_players_id_fk" FOREIGN KEY ("player_a") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_player_b_players_id_fk" FOREIGN KEY ("player_b") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_ids" ADD CONSTRAINT "player_ids_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "matches_starts_at_index" ON "matches" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "matches_tournament_id_index" ON "matches" USING btree ("tournament_id");--> statement-breakpoint
CREATE INDEX "player_ids_player_id_index" ON "player_ids" USING btree ("player_id");