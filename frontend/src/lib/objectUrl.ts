export function toObjectUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}
