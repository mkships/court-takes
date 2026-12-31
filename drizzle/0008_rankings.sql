CREATE TABLE "rankings" (
	"source_id" text PRIMARY KEY NOT NULL,
	"tour" "tour" NOT NULL,
	"position" integer NOT NULL,
	"points" integer NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"player_id" text,
	"as_of" date NOT NULL,
	"before" integer
);
--> statement-breakpoint
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rankings_tour_position_index" ON "rankings" USING btree ("tour","position");--> statement-breakpoint
CREATE INDEX "rankings_player_id_index" ON "rankings" USING btree ("player_id");