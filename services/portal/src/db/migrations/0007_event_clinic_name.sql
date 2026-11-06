CREATE OR REPLACE FUNCTION petportal_emit_appointment_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
  event_time timestamptz;
BEGIN
  SELECT jsonb_build_object(
    'appointmentId', NEW.id,
    'clinicId', NEW.clinic_id,
    'clinicName', c.name,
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
