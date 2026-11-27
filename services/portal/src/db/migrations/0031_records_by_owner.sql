ALTER TABLE "records" ADD COLUMN "by_owner" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "records" SET "by_owner" = true WHERE "author_user_id" IN (SELECT "user_id" FROM "owners");
