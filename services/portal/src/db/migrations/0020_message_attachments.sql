CREATE TABLE "message_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"clinic_id" uuid NOT NULL,
	"content_type" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"byte_size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "message_attachments_message_idx" ON "message_attachments" USING btree ("message_id");--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_emit_message_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
BEGIN
  SELECT jsonb_build_object(
    'messageId', NEW.id,
    'conversationId', NEW.conversation_id,
    'clinicId', NEW.clinic_id,
    'petId', c.pet_id,
    'authorUserId', NEW.author_user_id,
    'fromClinic', u.role <> 'owner',
    'length', char_length(NEW.body)
  )
  INTO payload
  FROM conversations c
  JOIN users u ON u.id = NEW.author_user_id
  WHERE c.id = NEW.conversation_id;

  PERFORM petportal_enqueue_event(
    'petportal.messages',
    'petportal.message.sent.v1',
    NEW.conversation_id::text,
    least(NEW.created_at, now()),
    payload
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER messages_emit_on_insert
AFTER INSERT ON messages
FOR EACH ROW EXECUTE FUNCTION petportal_emit_message_event();
