import short from 'short-uuid'

// URLs carry short ids (flickrBase58, no padding) instead of raw UUIDs; the API only ever sees UUIDs.
const translator = short(short.constants.flickrBase58, { consistentLength: false })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** UUID → short id for a route segment. Anything that is not a UUID is returned as is. */
export function toShortId(id: string): string {
  return UUID.test(id) ? translator.fromUUID(id) : id
}

/** Route segment → UUID for the API. Accepts a raw UUID too, so old links keep working. */
export function toUuid(id: string): string {
  if (id === '' || UUID.test(id)) return id
  try {
    const uuid = translator.toUUID(id)
    return UUID.test(uuid) ? uuid : id
  } catch {
    return id
  }
}
