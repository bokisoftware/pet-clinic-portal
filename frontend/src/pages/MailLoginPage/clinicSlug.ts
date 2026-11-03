const MAX_SLUG_LENGTH = 60;

function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function clinicSlugFrom(input: string): string {
  const text = input.trim();
  const fromLink = /\/portal\/([^/?#\s]+)/.exec(text)?.[1];
  return (fromLink === undefined ? text : decoded(fromLink))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH);
}
