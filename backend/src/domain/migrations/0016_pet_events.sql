CREATE OR REPLACE FUNCTION petportal_emit_pet_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  payload jsonb;
BEGIN
  SELECT jsonb_build_object(
    'petId', NEW.id,
    'clinicId', NEW.clinic_id,
    'ownerId', NEW.owner_id,
    'ownerUserId', o.user_id,
    'name', NEW.name,
    'species', NEW.species,
    'breed', NEW.breed,
    'sex', NEW.sex,
    'birthDate', NEW.birth_date,
    'archivedAt', CASE WHEN NEW.archived_at IS NULL THEN NULL ELSE petportal_iso(NEW.archived_at) END
  )
  INTO payload
  FROM owners o
  WHERE o.id = NEW.owner_id;

  PERFORM petportal_enqueue_event(
    'petportal.pets',
    CASE WHEN TG_OP = 'INSERT' THEN 'petportal.pet.created.v1' ELSE 'petportal.pet.updated.v1' END,
    NEW.id::text,
    CASE WHEN TG_OP = 'INSERT' THEN least(NEW.created_at, now()) ELSE now() END,
    payload
  );
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER pets_emit_on_insert
AFTER INSERT ON pets
FOR EACH ROW EXECUTE FUNCTION petportal_emit_pet_event();
--> statement-breakpoint
CREATE TRIGGER pets_emit_on_change
AFTER UPDATE ON pets
FOR EACH ROW WHEN (
  OLD.name IS DISTINCT FROM NEW.name
  OR OLD.species IS DISTINCT FROM NEW.species
  OR OLD.breed IS DISTINCT FROM NEW.breed
  OR OLD.sex IS DISTINCT FROM NEW.sex
  OR OLD.birth_date IS DISTINCT FROM NEW.birth_date
  OR OLD.archived_at IS DISTINCT FROM NEW.archived_at
  OR OLD.owner_id IS DISTINCT FROM NEW.owner_id
)
EXECUTE FUNCTION petportal_emit_pet_event();
