ALTER TABLE "users" ADD COLUMN "login_token_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "login_expires_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "users_login_token_unique" ON "users" ("login_token_hash") WHERE "login_token_hash" is not null;
