CREATE TABLE "draws" (
	"tournament_id" text PRIMARY KEY NOT NULL,
	"slots" jsonb,
	"requests" integer NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "title_chances" (
	"tournament_id" text NOT NULL,
	"round" integer NOT NULL,
	"chances" jsonb NOT NULL,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_chances_tournament_id_round_pk" PRIMARY KEY("tournament_id","round")
);
--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "source_name" text;--> statement-breakpoint
ALTER TABLE "draws" ADD CONSTRAINT "draws_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_chances" ADD CONSTRAINT "title_chances_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;