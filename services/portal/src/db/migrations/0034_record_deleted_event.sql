CREATE OR REPLACE FUNCTION petportal_emit_record_deleted_event() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM petportal_enqueue_event(
    'petportal.records',
    'petportal.record.deleted.v1',
    OLD.pet_id::text,
    now(),
    jsonb_build_object('recordId', OLD.id, 'petId', OLD.pet_id, 'clinicId', OLD.clinic_id, 'kind', OLD.kind)
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER records_emit_on_delete
AFTER DELETE ON records
FOR EACH ROW EXECUTE FUNCTION petportal_emit_record_deleted_event();
