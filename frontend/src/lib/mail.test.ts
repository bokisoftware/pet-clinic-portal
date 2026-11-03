import { describe, expect, it } from 'vitest';
import { mailLoginPath, mailTitle, withBaseTarget } from './mail';

describe('mail helpers', () => {
  it('makes every link of a message open in a new tab', () => {
    expect(withBaseTarget('<html><head><title>x</title></head><body>Hi</body></html>')).toBe(
      '<html><head><base target="_blank"><title>x</title></head><body>Hi</body></html>',
    );
    expect(withBaseTarget('<html><HEAD lang="en"><meta charset="utf-8"></HEAD></html>')).toBe(
      '<html><HEAD lang="en"><base target="_blank"><meta charset="utf-8"></HEAD></html>',
    );
    expect(withBaseTarget('<p>Hi</p>')).toBe('<base target="_blank"><p>Hi</p>');
    expect(withBaseTarget('<header>x</header>')).toBe('<base target="_blank"><header>x</header>');
  });

  it('puts the unread count in the title', () => {
    expect(mailTitle(0)).toBe('Mail · Pet Portal');
    expect(mailTitle(3)).toBe('(3) Mail · Pet Portal');
  });

  it('brings an owner back to the login of their clinic', () => {
    expect(mailLoginPath({ role: 'owner', clinicSlug: 'demo-01' })).toBe('/mail/login?clinic=demo-01');
    expect(mailLoginPath({ role: 'vet', clinicSlug: 'demo-01' })).toBe('/mail/login');
    expect(mailLoginPath({ role: 'owner', clinicSlug: null })).toBe('/mail/login');
  });
});
