CREATE TABLE "what_if_picks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "what_if_picks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text,
	"player_a" text NOT NULL,
	"era_a" text NOT NULL,
	"player_b" text NOT NULL,
	"era_b" text NOT NULL,
	"surface" "surface" NOT NULL,
	"best_of" smallint NOT NULL,
	"side" "side" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "what_if_picks" ADD CONSTRAINT "what_if_picks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "what_if_picks" ADD CONSTRAINT "what_if_picks_player_a_players_id_fk" FOREIGN KEY ("player_a") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "what_if_picks" ADD CONSTRAINT "what_if_picks_player_b_players_id_fk" FOREIGN KEY ("player_b") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "what_if_picks_once_per_fan" ON "what_if_picks" USING btree ("user_id","player_a","era_a","player_b","era_b","surface");--> statement-breakpoint
CREATE INDEX "what_if_picks_player_a_player_b_surface_index" ON "what_if_picks" USING btree ("player_a","player_b","surface");