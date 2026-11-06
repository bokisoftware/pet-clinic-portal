CREATE OR REPLACE FUNCTION petportal_iso(value timestamptz) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT to_char(value AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
--> statement-breakpoint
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
  INSERT INTO outbox_events (id, topic, message_key, envelope)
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
    )
  );
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_emit_appointment_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
  event_time timestamptz;
BEGIN
  SELECT jsonb_build_object(
    'appointmentId', NEW.id,
    'clinicId', NEW.clinic_id,
    'clinicTimezone', c.timezone,
    'petId', p.id,
    'petName', p.name,
    'species', p.species,
    'petBirthDate', p.birth_date,
    'ownerId', o.id,
    'ownerUserId', o.user_id,
    'vetUserId', NEW.vet_user_id,
    'startsAt', petportal_iso(NEW.starts_at),
    'endsAt', petportal_iso(NEW.ends_at),
    'bookedAt', petportal_iso(NEW.created_at),
    'status', NEW.status,
    'reason', NEW.reason,
    'urgency', NEW.urgency
  )
  INTO payload
  FROM pets p
  JOIN owners o ON o.id = p.owner_id
  JOIN clinics c ON c.id = NEW.clinic_id
  WHERE p.id = NEW.pet_id;

  event_time := CASE
    WHEN TG_OP = 'INSERT' AND NEW.status IN ('completed', 'no_show', 'cancelled') THEN least(NEW.ends_at, now())
    WHEN TG_OP = 'INSERT' THEN least(NEW.created_at, now())
    ELSE now()
  END;

  PERFORM petportal_enqueue_event(
    'petportal.appointments',
    'petportal.appointment.' || NEW.status || '.v1',
    NEW.id::text,
    event_time,
    payload
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_emit_record_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
BEGIN
  SELECT jsonb_build_object(
    'recordId', NEW.id,
    'petId', NEW.pet_id,
    'clinicId', NEW.clinic_id,
    'ownerUserId', o.user_id,
    'kind', NEW.kind,
    'occurredAt', petportal_iso(NEW.occurred_at),
    'data', NEW.data
  )
  INTO payload
  FROM pets p
  JOIN owners o ON o.id = p.owner_id
  WHERE p.id = NEW.pet_id;

  PERFORM petportal_enqueue_event(
    'petportal.records',
    'petportal.record.created.v1',
    NEW.pet_id::text,
    least(NEW.occurred_at, now()),
    payload
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER appointments_emit_on_insert
AFTER INSERT ON appointments
FOR EACH ROW EXECUTE FUNCTION petportal_emit_appointment_event();
--> statement-breakpoint
CREATE TRIGGER appointments_emit_on_status_change
AFTER UPDATE OF status ON appointments
FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION petportal_emit_appointment_event();
--> statement-breakpoint
CREATE TRIGGER records_emit_on_insert
AFTER INSERT ON records
FOR EACH ROW EXECUTE FUNCTION petportal_emit_record_event();
