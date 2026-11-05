CREATE TABLE "demo_ip_usage" (
	"day" date NOT NULL,
	"ip_group" text NOT NULL,
	"ai_calls" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "demo_ip_usage_day_ip_group_pk" PRIMARY KEY("day","ip_group")
);
--> statement-breakpoint
CREATE TABLE "demo_sandboxes" (
	"clinic_id" uuid PRIMARY KEY NOT NULL,
	"vet_user_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"session_id" uuid,
	"leased_until" timestamp with time zone,
	"last_leased_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "demo_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid NOT NULL,
	"ip_group" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ai_calls" integer DEFAULT 0 NOT NULL,
	"tutorial" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "demo_sandboxes" ADD CONSTRAINT "demo_sandboxes_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sandboxes" ADD CONSTRAINT "demo_sandboxes_vet_user_id_users_id_fk" FOREIGN KEY ("vet_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sandboxes" ADD CONSTRAINT "demo_sandboxes_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sessions" ADD CONSTRAINT "demo_sessions_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demo_sandboxes_last_leased_idx" ON "demo_sandboxes" USING btree ("last_leased_at");--> statement-breakpoint
CREATE INDEX "demo_sessions_ip_created_idx" ON "demo_sessions" USING btree ("ip_group","created_at");