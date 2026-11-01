CREATE TABLE "ai_usage" (
	"day" date NOT NULL,
	"provider" text NOT NULL,
	"kind" text NOT NULL,
	"calls" integer NOT NULL,
	"input_tokens" bigint NOT NULL,
	"output_tokens" bigint NOT NULL,
	"cost_usd" double precision NOT NULL,
	CONSTRAINT "ai_usage_day_provider_kind_pk" PRIMARY KEY("day","provider","kind")
);
