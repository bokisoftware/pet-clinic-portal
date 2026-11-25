ALTER TABLE "clinics" ADD COLUMN "ai_off" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_sandboxes" ADD COLUMN "dirty" boolean DEFAULT false NOT NULL;