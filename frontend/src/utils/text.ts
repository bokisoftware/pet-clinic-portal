export function keepHyphenated(text: string): string {
  return text.replace(/(\p{L})-(\p{L})/gu, '$1‑$2');
}
