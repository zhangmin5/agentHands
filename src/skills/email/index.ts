import nodemailer from 'nodemailer';
import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../types.js';

/**
 * Email sending parameters.
 */
export interface EmailSkillParams {
  to: string | string[];
  subject: string;
  body: string;
  html?: boolean;
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: Array<{
    filename: string;
    content: string | Buffer;
    contentType?: string;
  }>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure?: boolean;
  user?: string;
  pass?: string;
}

const PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    to: { type: 'string' },
    subject: { type: 'string' },
    body: { type: 'string' },
    html: { type: 'boolean' },
    cc: { type: 'string' },
    bcc: { type: 'string' },
  },
  required: ['to', 'subject', 'body'],
};

const RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    data: { type: 'object' },
  },
};

/**
 * EmailSkill — sends emails via SMTP or email API.
 */
export class EmailSkill implements ISkill {
  readonly name = 'email';
  readonly category: SkillCategory = 'notification';
  readonly description = 'Email sending via SMTP: supports HTML, CC, BCC, and attachments.';
  readonly paramSchema = PARAM_SCHEMA;
  readonly resultSchema = RESULT_SCHEMA;

  private readonly smtpConfig: SmtpConfig | null;

  constructor(smtpConfig?: SmtpConfig) {
    this.smtpConfig = smtpConfig ?? null;
  }

  validate(params: unknown): ValidationResult {
    if (typeof params !== 'object' || params === null) {
      return { valid: false, errors: [{ path: '/', message: 'Params must be an object' }] };
    }

    const p = params as Record<string, unknown>;

    if (!p.to) {
      return { valid: false, errors: [{ path: '/to', message: 'Missing "to" field' }] };
    }
    if (!p.subject || typeof p.subject !== 'string') {
      return { valid: false, errors: [{ path: '/subject', message: 'Missing or invalid "subject" string' }] };
    }
    if (!p.body || typeof p.body !== 'string') {
      return { valid: false, errors: [{ path: '/body', message: 'Missing or invalid "body" string' }] };
    }

    return { valid: true };
  }

  async execute(params: unknown, _context: ExecutionContext): Promise<SkillResult> {
    const emailParams = params as EmailSkillParams;
    const startTime = new Date().toISOString();

    try {
      const transporter = this.createTransporter();

      const mailOptions = {
        from: this.smtpConfig?.user ?? 'agent-hands@localhost',
        to: Array.isArray(emailParams.to) ? emailParams.to.join(', ') : emailParams.to,
        cc: emailParams.cc ? (Array.isArray(emailParams.cc) ? emailParams.cc.join(', ') : emailParams.cc) : undefined,
        bcc: emailParams.bcc ? (Array.isArray(emailParams.bcc) ? emailParams.bcc.join(', ') : emailParams.bcc) : undefined,
        subject: emailParams.subject,
        [emailParams.html ? 'html' : 'text']: emailParams.body,
        attachments: emailParams.attachments?.map(a => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType,
        })),
      };

      const result = await transporter.sendMail(mailOptions);

      return {
        success: true,
        data: {
          messageId: result.messageId,
          response: result.response,
        },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: [{
            type: 'send-email',
            target: mailOptions.to,
            input: { subject: emailParams.subject },
            output: { messageId: result.messageId },
            timestamp: startTime,
          }],
        },
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: {
          code: 'EMAIL_SEND_FAILED',
          message: err instanceof Error ? err.message : String(err),
          retryable: true,
        },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: [{
            type: 'send-email',
            target: Array.isArray(emailParams.to) ? emailParams.to.join(', ') : emailParams.to,
            input: { subject: emailParams.subject },
            output: null,
            timestamp: startTime,
          }],
        },
      };
    }
  }

  private createTransporter() {
    if (this.smtpConfig) {
      return nodemailer.createTransport({
        host: this.smtpConfig.host,
        port: this.smtpConfig.port,
        secure: this.smtpConfig.secure ?? false,
        auth: this.smtpConfig.user ? {
          user: this.smtpConfig.user,
          pass: this.smtpConfig.pass,
        } : undefined,
      });
    }

    // Default: use ethereal email for testing
    return nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: {
        user: 'test@ethereal.email',
        pass: 'testpass',
      },
    });
  }
}
