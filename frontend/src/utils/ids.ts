import short from 'short-uuid';

const translator = short(short.constants.flickrBase58, { consistentLength: false });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toShortId(id: string): string {
  return UUID.test(id) ? translator.fromUUID(id) : id;
}

export function toUuid(id: string): string {
  if (id === '' || UUID.test(id)) return id;
  try {
    const uuid = translator.toUUID(id);
    return UUID.test(uuid) ? uuid : id;
  } catch {
    return id;
  }
}
