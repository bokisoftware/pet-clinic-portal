import { createTransport } from 'nodemailer';

export type Mail = { to: string; subject: string; text: string };

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export type MailConfig = { host: string | null; port: number; from: string; publicBaseUrl: string };

export class SmtpMailer implements Mailer {
  private readonly transport;

  constructor(private readonly config: MailConfig) {
    this.transport = createTransport({ host: config.host ?? 'localhost', port: config.port, secure: false });
  }

  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({ from: this.config.from, ...mail });
  }
}

export class NoMailer implements Mailer {
  sent: Mail[] = [];

  async send(mail: Mail): Promise<void> {
    this.sent.push(mail);
  }
}

export function mailerFor(config: MailConfig): Mailer {
  return config.host ? new SmtpMailer(config) : new NoMailer();
}
