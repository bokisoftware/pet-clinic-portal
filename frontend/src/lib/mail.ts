const BASE_TARGET = '<base target="_blank">';

export function withBaseTarget(html: string): string {
  if (/<head(\s[^>]*)?>/i.test(html))
    return html.replace(/<head(\s[^>]*)?>/i, (head) => `${head}${BASE_TARGET}`);
  return `${BASE_TARGET}${html}`;
}

export function mailTitle(unread: number): string {
  return unread > 0 ? `(${unread}) Mail · Pet Portal` : 'Mail · Pet Portal';
}

export function mailLoginPath(user: { role: string; clinicSlug: string | null }): string {
  return user.role === 'owner' && user.clinicSlug
    ? `/mail/login?clinic=${encodeURIComponent(user.clinicSlug)}`
    : '/mail/login';
}
