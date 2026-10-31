ALTER TYPE "public"."notification_kind" ADD VALUE 'invoice.issued';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'insight.weight_anomaly';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'insight.no_show_risk';--> statement-breakpoint
CREATE TABLE "consumed_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"consumed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outbox_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"sequence" bigserial NOT NULL,
	"topic" text NOT NULL,
	"message_key" text NOT NULL,
	"envelope" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text
);
--> statement-breakpoint
CREATE INDEX "outbox_events_pending_idx" ON "outbox_events" USING btree ("sequence") WHERE published_at is null;