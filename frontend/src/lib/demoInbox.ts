export function demoInboxUrl(clinicSlug: string | null | undefined): string | null {
  const number = /^demo-(\d+)$/.exec(clinicSlug ?? '')?.[1];
  return number ? `/mailpit/search?q=${encodeURIComponent(`clinic${number}.test.com`)}` : null;
}
