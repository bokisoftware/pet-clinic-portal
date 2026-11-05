ALTER TABLE "outbox_events" ADD COLUMN "dead_at" timestamp with time zone;--> statement-breakpoint
DROP INDEX IF EXISTS "outbox_events_pending_idx";--> statement-breakpoint
CREATE INDEX "outbox_events_pending_idx" ON "outbox_events" USING btree ("sequence") WHERE published_at is null and dead_at is null;
