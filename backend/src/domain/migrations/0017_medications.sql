CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "medications" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"holder" text NOT NULL,
	"active_substances" text[] NOT NULL,
	"target_species" text[] NOT NULL,
	"category" text,
	"form" text,
	"therapeutic_group" text,
	"controlled" boolean NOT NULL,
	"spc_url" text,
	"search_text" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "medications_search_trgm_idx" ON "medications" USING gin ("search_text" gin_trgm_ops);
