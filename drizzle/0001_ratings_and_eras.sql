CREATE TYPE "public"."era_kind" AS ENUM('peak', 'season');--> statement-breakpoint
CREATE TABLE "player_eras" (
	"id" text PRIMARY KEY NOT NULL,
	"player_id" text NOT NULL,
	"kind" "era_kind" NOT NULL,
	"season" integer,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"wins" integer NOT NULL,
	"losses" integer NOT NULL,
	"overall" real NOT NULL,
	"hard" real NOT NULL,
	"clay" real NOT NULL,
	"grass" real NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "last_played" date;--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "rank" integer;--> statement-breakpoint
ALTER TABLE "player_eras" ADD CONSTRAINT "player_eras_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_eras_player_id_index" ON "player_eras" USING btree ("player_id");