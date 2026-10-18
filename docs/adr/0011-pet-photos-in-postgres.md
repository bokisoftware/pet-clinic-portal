# 0011. Pet photos stored in Postgres, one per pet, served with ETags

Date: 2026-10-18

## Status

Accepted.

## Context

Owners and clinics want a picture on each pet. There is no object store in this deployment (no S3,
no bucket), only Postgres and the API container. Photos are small (a few hundred kilobytes), read far
more often than written, and must obey the same clinic and owner scoping as the pet itself.

## Decision

- **Storage.** A dedicated table `pet_photos` holds the bytes (`bytea`) next to the metadata needed
  to serve them: `content_type`, `byte_size`, `sha256`, `uploaded_by_user_id`, timestamps, and the
  `clinic_id` every clinic-scoped table carries. `pet_id` is unique: one current photo per pet, replaced
  in place with an upsert. `pets.photo_updated_at` is the denormalised marker list endpoints expose as
  `photoUpdatedAt`, so listing pets never touches the bytes and the client has a cache key.
- **Routes.** Owners: `GET/PUT/DELETE /pets/:id/photo`. Staff: `GET/PUT /patients/:id/photo`
  (admins add `?clinicId`). Upload is `multipart/form-data` with one part named `file`, buffered by
  `@fastify/multipart` with a 5 MB limit; the route refuses a truncated part with 400.
- **Validation.** The image type comes from the magic bytes (JPEG, PNG, WebP, AVIF); the declared MIME
  type and file name are ignored. SVG is refused: it can carry scripts.
- **Serving.** The bytes go out with `Content-Type`, `Content-Length`, a strong `ETag` (the SHA-256) and
  `Cache-Control: private, max-age=31536000`; a matching `If-None-Match` returns 304. Because the API
  uses bearer tokens, the browser cannot load the image through a plain `<img src>`; the frontend fetches
  it with the API client (`parseAs: 'blob'`) and shows an object URL, cached per `photoUpdatedAt`.
- **Seed.** `backend/src/domain/seed/assets/` holds `dog.avif` (Max) and `cat.jpg` (Luna); the seed
  reads them relative to its own file in both `src` and `dist` (the Dockerfile copies the folder).

## Consequences

- Moving to an object store later means swapping `PetPhotosRepository` for one that stores a key and
  streams from the bucket; routes, service rules and the client do not change. Signed URLs would then
  replace the blob fetch.
- Database size grows with photos; the 5 MB cap and one-per-pet rule bound it. Backups include photos.
- Access control is inherited from `PetsService` (`getMine` / `getPatient`), so there is no second
  authorisation path to keep in sync.
