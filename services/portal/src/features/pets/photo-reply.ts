export type StoredPhoto = { sha256: string; contentType: string; byteSize: number; data: Buffer };
export type PhotoReply = { status: 200 | 304; headers: Record<string, string>; body: Buffer | undefined };

export function photoReply(ifNoneMatch: string | undefined, photo: StoredPhoto): PhotoReply {
  const etag = `"${photo.sha256}"`;
  if (ifNoneMatch === etag) return { status: 304, headers: { ETag: etag }, body: undefined };
  return {
    status: 200,
    headers: {
      'Content-Type': photo.contentType,
      'Content-Length': String(photo.byteSize),
      ETag: etag,
      'Cache-Control': 'private, no-cache',
    },
    body: photo.data,
  };
}
