ALTER TABLE "outbox_events" ADD COLUMN "traceparent" text;--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_enqueue_event(
  topic text,
  event_type text,
  subject text,
  event_time timestamptz,
  payload jsonb
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  event_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO outbox_events (id, topic, message_key, envelope, traceparent)
  VALUES (
    event_id,
    topic,
    subject,
    jsonb_build_object(
      'specversion', '1.0',
      'id', event_id,
      'source', '/petportal/api',
      'type', event_type,
      'time', petportal_iso(event_time),
      'subject', subject,
      'datacontenttype', 'application/json',
      'data', payload
    ),
    substring(current_query() FROM 'traceparent=''(00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2})''')
  );
END;
$$;
