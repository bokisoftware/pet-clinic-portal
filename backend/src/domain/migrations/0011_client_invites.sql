ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "invite_token_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "invite_expires_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "users_invite_token_unique" ON "users" USING btree ("invite_token_hash") WHERE "users"."invite_token_hash" is not null;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_password_unless_owner_check" CHECK ("users"."password_hash" is not null or "users"."role" = 'owner');