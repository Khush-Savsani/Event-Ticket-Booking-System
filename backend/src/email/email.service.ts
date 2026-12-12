import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendEmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface NodemailerTransport {
  sendMail(options: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<unknown>;
}

interface NodemailerModule {
  createTransport(options: {
    host: string;
    port: number;
    secure: boolean;
    auth: {
      user: string;
      pass: string;
    };
  }): NodemailerTransport;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: NodemailerTransport | null = null;

  constructor(private readonly configService: ConfigService) {}

  private getSmtpConfig() {
    const host = this.configService.getOrThrow<string>('SMTP_HOST');
    const rawPort = this.configService.getOrThrow<string>('SMTP_PORT');
    const port = Number(rawPort);

    if (!Number.isInteger(port) || port <= 0) {
      throw new Error('Invalid SMTP_PORT configuration.');
    }

    const user = this.configService.getOrThrow<string>('SMTP_USER');
    const pass = this.configService.getOrThrow<string>('SMTP_PASSWORD');
    const from = this.configService.getOrThrow<string>('SMTP_FROM');

    return { host, port, user, pass, from };
  }

  private async getTransporter(): Promise<{ transporter: NodemailerTransport; from: string }> {
    const { host, port, user, pass, from } = this.getSmtpConfig();

    if (!this.transporter) {
      const moduleName = 'nodemailer';
      const loaded = (await import(moduleName)) as {
        default?: NodemailerModule;
      } & Partial<NodemailerModule>;
      const nodemailer = loaded.default ?? (loaded as NodemailerModule);

      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user,
          pass,
        },
      });
    }

    return { transporter: this.transporter, from };
  }

  async sendEmail(options: SendEmailOptions): Promise<void> {
    const { transporter, from } = await this.getTransporter();

    try {
      await transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown email delivery error';
      this.logger.error(`Failed to send email: ${reason}`);
      throw error;
    }
  }
}
