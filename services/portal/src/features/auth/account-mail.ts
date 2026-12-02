import type { Mail, Mailer } from '../../common/mailer.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';

export type AccountMailDeps = {
  mailer?: Mailer | undefined;
  publicBaseUrl?: string | undefined;
  log?: WarnLogger | undefined;
};

export class AccountMail {
  private readonly log: WarnLogger;

  constructor(private readonly deps: AccountMailDeps) {
    this.log = deps.log ?? silentLogger;
  }

  verification(to: string, token: string): Promise<void> {
    return this.send({
      to,
      subject: 'Confirm your email for Pet Portal',
      text: `Open this link to confirm your email address:\n\n${this.link('verify', token)}`,
    });
  }

  passwordReset(to: string, token: string): Promise<void> {
    return this.send({
      to,
      subject: 'Set a new Pet Portal password',
      text: `Open this link within an hour to set a new password:\n\n${this.link('reset', token)}\n\nIf you did not ask for it, ignore this email.`,
    });
  }

  loginLink(to: string, token: string): Promise<void> {
    return this.send({
      to,
      subject: 'Your Pet Portal login link',
      text: `Open this link within 15 minutes to log in. It works once:\n\n${this.link('login-link', token)}\n\nIf you did not ask for it, ignore this email.`,
    });
  }

  staffInvite(to: string, clinicName: string, token: string): Promise<void> {
    return this.send({
      to,
      subject: `You were added to ${clinicName} on Pet Portal`,
      text: `Open this link within seven days to set your password:\n\n${this.link('reset', token)}`,
    });
  }

  private link(page: string, token: string): string {
    return `${this.deps.publicBaseUrl ?? ''}/${page}?token=${encodeURIComponent(token)}`;
  }

  private async send(mail: Mail): Promise<void> {
    try {
      await this.deps.mailer?.send(mail);
    } catch (err) {
      this.log.warn({ err, subject: mail.subject }, 'An account email could not be sent');
    }
  }
}
