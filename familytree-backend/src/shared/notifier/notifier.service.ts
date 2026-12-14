import { Injectable, Logger } from '@nestjs/common';
import * as sgMail from '@sendgrid/mail';
import * as fs from 'fs';
import Handlebars from 'handlebars';
import * as path from 'path';
import config from '../../config/config';

export interface EmailInput {
  to: string;
  subject: string;
  template: 'verifyEmail' | 'resetPassword';
  data: Record<string, any>;
}

const TEMPLATE_DIR = path.join(__dirname, '..', '..', 'emailTemplates');
const compiled = new Map<string, Handlebars.TemplateDelegate>();

function render(template: string, data: Record<string, any>): string {
  if (!compiled.has(template)) {
    const layout = fs.readFileSync(path.join(TEMPLATE_DIR, 'layout.hbs'), 'utf8');
    const body = fs.readFileSync(path.join(TEMPLATE_DIR, `${template}.hbs`), 'utf8');
    compiled.set(template, Handlebars.compile(layout.replace('{{{body}}}', body)));
  }
  return compiled.get(template)({ ...data, year: new Date().getFullYear() });
}

/**
 * Sends email and SMS. Providers come from config:
 *  - email: console (log only) | sendgrid
 *  - sms:   console (log only)  — real provider to be chosen (see docs/PHASES.md)
 * Callers must await (or .catch) every send.
 */
@Injectable()
export class NotifierService {
  private readonly logger = new Logger('Notifier');

  constructor() {
    if (config.messaging.emailProvider === 'sendgrid' && config.messaging.sendgridKey) {
      sgMail.setApiKey(config.messaging.sendgridKey);
    }
  }

  async sendEmail(input: EmailInput): Promise<void> {
    const html = render(input.template, input.data);
    if (config.messaging.emailProvider === 'sendgrid') {
      await sgMail.send({ to: input.to, from: config.messaging.sendgridFrom, subject: input.subject, html });
      return;
    }
    if (config.env !== 'test') {
      this.logger.log(`[email:console] to=${input.to} subject="${input.subject}" link=${input.data.link ?? '-'}`);
    }
  }

  async sendSms(to: string, text: string): Promise<void> {
    if (config.env !== 'test') {
      this.logger.log(`[sms:console] to=${to} text="${text}"`);
    }
  }
}
