import { describe, expect, it, vi } from 'vitest';
import { NoMailer, type Mailer } from '../../common/mailer.js';
import { AccountMail } from './account-mail.js';

describe('AccountMail', () => {
  it('writes each email with a link to the right page', async () => {
    const mailer = new NoMailer();
    const mail = new AccountMail({ mailer, publicBaseUrl: 'http://app.test' });
    await mail.verification('kai@example.com', 'a b');
    await mail.passwordReset('kai@example.com', 't2');
    await mail.loginLink('kai@example.com', 't3');
    await mail.staffInvite('kai@example.com', 'Northpaw', 't4');
    expect(mailer.sent.map((sent) => sent.subject)).toEqual([
      'Confirm your email for Pet Portal',
      'Set a new Pet Portal password',
      'Your Pet Portal login link',
      'You were added to Northpaw on Pet Portal',
    ]);
    expect(mailer.sent[0]?.text).toContain('http://app.test/verify?token=a%20b');
    expect(mailer.sent[1]?.text).toContain('http://app.test/reset?token=t2');
    expect(mailer.sent[2]?.text).toContain('http://app.test/login-link?token=t3');
    expect(mailer.sent[3]?.text).toContain('http://app.test/reset?token=t4');
  });

  it('logs an email that could not be sent and does not fail the request', async () => {
    const failure = new Error('connection refused');
    const mailer: Mailer = { send: () => Promise.reject(failure) };
    const log = { warn: vi.fn() };
    const mail = new AccountMail({ mailer, log });
    await expect(mail.loginLink('kai@example.com', 't')).resolves.toBeUndefined();
    expect(log.warn).toHaveBeenCalledWith(
      { err: failure, subject: 'Your Pet Portal login link' },
      'An account email could not be sent',
    );
  });

  it('sends nothing without a mailer', async () => {
    await expect(new AccountMail({}).verification('kai@example.com', 't')).resolves.toBeUndefined();
  });
});
