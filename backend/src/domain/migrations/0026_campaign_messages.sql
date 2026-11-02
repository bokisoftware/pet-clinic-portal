ALTER TYPE "public"."notification_kind" ADD VALUE 'campaign.message';--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_emit_notification_read_event() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.data->>'deliveryId' IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM petportal_enqueue_event(
    'petportal.notifications',
    'petportal.notification.read.v1',
    NEW.id::text,
    NEW.read_at,
    jsonb_build_object(
      'notificationId', NEW.id,
      'userId', NEW.recipient_user_id,
      'deliveryId', NEW.data->>'deliveryId',
      'at', petportal_iso(NEW.read_at)
    )
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER notifications_emit_on_campaign_read
AFTER UPDATE OF read_at ON notifications
FOR EACH ROW WHEN (OLD.read_at IS NULL AND NEW.read_at IS NOT NULL AND NEW.kind::text = 'campaign.message')
EXECUTE FUNCTION petportal_emit_notification_read_event();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION petportal_emit_appointment_reminder_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
  appointment_id text := NEW.data->>'appointmentId';
BEGIN
  IF appointment_id IS NULL OR appointment_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'appointmentId', a.id,
    'clinicId', a.clinic_id,
    'clinicName', c.name,
    'clinicTimezone', c.timezone,
    'petId', p.id,
    'petName', p.name,
    'ownerUserId', NEW.recipient_user_id,
    'startsAt', petportal_iso(a.starts_at)
  )
  INTO payload
  FROM appointments a
  JOIN pets p ON p.id = a.pet_id
  JOIN clinics c ON c.id = a.clinic_id
  WHERE a.id = appointment_id::uuid;

  IF payload IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM petportal_enqueue_event(
    'petportal.notifications',
    'petportal.appointment.reminder.v1',
    appointment_id,
    least(NEW.created_at, now()),
    payload
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER notifications_emit_on_appointment_reminder
AFTER INSERT ON notifications
FOR EACH ROW WHEN (NEW.kind::text = 'appointment.reminder')
EXECUTE FUNCTION petportal_emit_appointment_reminder_event();
