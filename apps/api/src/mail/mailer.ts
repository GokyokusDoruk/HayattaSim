import { Injectable, Logger, Module } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** E-posta gönderir (şifre sıfırlama, T33). */
export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}

/** SMTP_URL verilince gerçek e-posta sunucusuyla gönderir. */
export class SmtpMailer extends Mailer {
  private readonly transport: Transporter;

  constructor(
    smtpUrl: string,
    private readonly from: string,
  ) {
    super();
    this.transport = createTransport(smtpUrl);
  }

  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...mail });
  }
}

/**
 * SMTP_URL yoksa (geliştirme) e-posta gönderilmez: API günlüğüne yazılır, böylece bağlantı oradan
 * kopyalanabilir. Son e-postalar testler için bellekte de durur.
 */
@Injectable()
export class LogMailer extends Mailer {
  private readonly logger = new Logger("Mail");
  readonly sent: Mail[] = [];

  async send(mail: Mail): Promise<void> {
    this.sent.push(mail);
    if (this.sent.length > 20) this.sent.shift();
    this.logger.log(
      `E-posta (gönderilmedi, SMTP_URL yok) → ${mail.to}: ${mail.subject}\n${mail.text}`,
    );
  }
}

/** `MAIL_OFF=1`: e-posta gönderilmez ve içeriği (bağlantılar) günlüğe yazılmaz. */
export class NullMailer extends Mailer {
  async send(): Promise<void> {}
}

@Module({
  providers: [
    {
      provide: Mailer,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): Mailer =>
        config.smtpUrl
          ? new SmtpMailer(config.smtpUrl, config.mailFrom)
          : config.mailOff
            ? new NullMailer()
            : new LogMailer(),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
