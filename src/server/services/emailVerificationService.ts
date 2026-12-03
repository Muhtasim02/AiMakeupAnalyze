import dns from 'node:dns/promises';
import net from 'node:net';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export interface EmailExistenceResult {
  valid: boolean;
  normalizedEmail: string;
  domain: string;
  mxRecords: Array<{ exchange: string; priority: number }>;
  smtpChecked: boolean;
  mailboxExists: 'verified' | 'unverified_timeout' | 'rejected';
  suggestion?: string;
  reason?: string;
}

export interface EmailDispatchResult {
  sent: boolean;
  channel: 'resend' | 'smtp' | 'preview';
  emailConfigured: boolean;
  previewCode?: string;
  error?: string;
}

const DISPOSABLE_OR_FAKE_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'fake.com',
  'fakemail.com',
  'invalid.com',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'temp-mail.io',
  '10minutemail.com',
  '10minutemail.net',
  'guerrillamail.com',
  'guerrillamail.org',
  'guerrillamail.net',
  'sharklasers.com',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'trashmail.net',
  'throwawaymail.com',
  'dispostable.com',
  'getnada.com',
  'nada.email',
  'maildrop.cc',
  'fakeinbox.com',
  'mohmal.com',
  'mailnesia.com',
  'discard.email',
  'mintemail.com',
  'mytemp.email',
  'emailondeck.com',
  'burnermail.io',
  'mailcatch.com',
  'spamgourmet.com',
  'tempr.email',
  'inboxbear.com',
  'getairmail.com',
  'harakirimail.com',
  'tempinbox.com',
  'asdf.com',
  'abc.com',
  'xyz.com',
  'none.com',
  'noemail.com',
]);

const DOMAIN_TYPO_SUGGESTIONS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'yahooo.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmil.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'icloud.con': 'icloud.com',
};

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Attempts a lightweight SMTP RCPT TO mailbox check on port 25 against the domain's primary MX host.
 * Cloud hosting environments often block outbound port 25; in that case we cleanly return 'unverified_timeout'
 * while preserving real rejection detection ('550', '551', '553', '554') when port 25 is reachable.
 */
async function probeSmtpMailbox(
  mxHost: string,
  targetEmail: string,
  timeoutMs = 2500
): Promise<{ checked: boolean; status: 'verified' | 'unverified_timeout' | 'rejected'; detail?: string }> {
  return new Promise((resolve) => {
    let settled = false;
    let step = 0;
    let buffer = '';

    const socket = net.createConnection({ host: mxHost, port: 25 });

    const finish = (
      checked: boolean,
      status: 'verified' | 'unverified_timeout' | 'rejected',
      detail?: string
    ) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.write('QUIT\r\n');
        socket.end();
      } catch {}
      try {
        socket.destroy();
      } catch {}
      resolve({ checked, status, detail });
    };

    const timer = setTimeout(() => {
      finish(false, 'unverified_timeout', 'SMTP port 25 timeout');
    }, timeoutMs);

    socket.on('error', (err: any) => {
      finish(false, 'unverified_timeout', err?.message || 'SMTP connection unavailable');
    });

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      // Wait for complete response line (code + space)
      const lastComplete = lines.slice(0, -1).find((l) => /^\d{3}\s/.test(l));
      if (!lastComplete) return;
      buffer = '';

      const code = Number(lastComplete.slice(0, 3));

      if (step === 0) {
        if (code === 220) {
          step = 1;
          socket.write('EHLO verify.aimakeupmatch.com\r\n');
        } else {
          finish(false, 'unverified_timeout', lastComplete);
        }
      } else if (step === 1) {
        if (code >= 200 && code < 400) {
          step = 2;
          socket.write('MAIL FROM:<noreply@aimakeupmatch.com>\r\n');
        } else {
          finish(false, 'unverified_timeout', lastComplete);
        }
      } else if (step === 2) {
        if (code >= 200 && code < 400) {
          step = 3;
          socket.write(`RCPT TO:<${targetEmail}>\r\n`);
        } else {
          finish(false, 'unverified_timeout', lastComplete);
        }
      } else if (step === 3) {
        if (code === 250 || code === 251) {
          finish(true, 'verified', lastComplete);
        } else if (code === 550 || code === 551 || code === 553 || code === 554) {
          finish(true, 'rejected', lastComplete);
        } else {
          finish(true, 'unverified_timeout', lastComplete);
        }
      }
    });
  });
}

export class EmailVerificationService {
  static isEmailProviderConfigured(): boolean {
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
    const hasSmtp = Boolean(
      (process.env.SMTP_HOST?.trim() || process.env.GMAIL_USER?.trim()) &&
        (process.env.SMTP_USER?.trim() || process.env.GMAIL_USER?.trim()) &&
        (process.env.SMTP_PASS?.trim() || process.env.GMAIL_APP_PASSWORD?.trim())
    );
    return hasResend || hasSmtp;
  }

  static generateVerificationCode(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  static async verifyEmailExistence(rawEmail: string): Promise<EmailExistenceResult> {
    const normalizedEmail = rawEmail.trim().toLowerCase();
    const parts = normalizedEmail.split('@');
    const localPart = parts[0] || '';
    const domain = parts[1] || '';

    if (
      parts.length !== 2 ||
      !STRICT_EMAIL_REGEX.test(normalizedEmail) ||
      localPart.length > 64 ||
      domain.length > 255 ||
      normalizedEmail.includes('..') ||
      localPart.startsWith('.') ||
      localPart.endsWith('.')
    ) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        reason: 'Please enter a valid email address format (for example, name@gmail.com).',
      };
    }

    const tld = domain.split('.').pop() || '';
    if (tld.length < 2 || /^\d+$/.test(tld)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        reason: 'This email address has an invalid domain extension.',
      };
    }

    if (DOMAIN_TYPO_SUGGESTIONS[domain]) {
      const suggestedDomain = DOMAIN_TYPO_SUGGESTIONS[domain];
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        suggestion: `${localPart}@${suggestedDomain}`,
        reason: `Did you mean ${localPart}@${suggestedDomain}? Please check for a typo in your email domain.`,
      };
    }

    if (DISPOSABLE_OR_FAKE_DOMAINS.has(domain)) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        reason: 'Temporary, disposable, or test email addresses are not allowed. Please use a real personal email.',
      };
    }

    // Live DNS MX lookup to confirm the email domain actually exists and handles mail
    let mxRecords: Array<{ exchange: string; priority: number }> = [];
    try {
      const rawMx = await withTimeout(dns.resolveMx(domain), 4500, 'DNS MX lookup');
      mxRecords = (rawMx || [])
        .filter((r) => r.exchange && r.exchange.trim() !== '.' && r.exchange.trim() !== '')
        .sort((a, b) => a.priority - b.priority);
    } catch (dnsErr: any) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        reason: `The email domain "@${domain}" does not exist or has no active mail servers.`,
      };
    }

    if (mxRecords.length === 0) {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords: [],
        smtpChecked: false,
        mailboxExists: 'rejected',
        reason: `The domain "@${domain}" is not configured to receive emails (no MX records found).`,
      };
    }

    // Live SMTP RCPT TO mailbox check against primary MX server (gracefully skips if outbound port 25 is firewalled)
    const primaryMx = mxRecords[0].exchange;
    const probe = await probeSmtpMailbox(primaryMx, normalizedEmail, 2500);

    if (probe.status === 'rejected') {
      return {
        valid: false,
        normalizedEmail,
        domain,
        mxRecords,
        smtpChecked: true,
        mailboxExists: 'rejected',
        reason: `No active mailbox was found for "${normalizedEmail}" on ${domain}. Please verify the address exists.`,
      };
    }

    return {
      valid: true,
      normalizedEmail,
      domain,
      mxRecords,
      smtpChecked: probe.checked,
      mailboxExists: probe.status,
    };
  }

  static async sendVerificationCodeEmail(
    toEmail: string,
    userName: string,
    code: string
  ): Promise<EmailDispatchResult> {
    const cleanName = (userName || 'Beauty Lover').replace(/[<>&"]/g, '');
    const subject = 'Verify your AI MakeupMatch email address';
    const htmlContent = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #FDF9F7; border: 1px solid #FFE5D9; border-radius: 20px; padding: 32px; color: #241B1D;">
        <h2 style="margin: 0 0 8px 0; color: #241B1D; font-size: 22px;">Verify Your Email Address</h2>
        <p style="margin: 0 0 20px 0; color: #57534E; font-size: 14px; line-height: 1.6;">
          Hi ${cleanName}, enter this 6-digit verification code in AI MakeupMatch to activate your account and save your shade profile.
        </p>
        <div style="background: #FFFFFF; border: 2px dashed #E5989B; border-radius: 14px; padding: 18px; text-align: center; margin-bottom: 20px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #A8585D; font-weight: 700; margin-bottom: 6px;">Verification Code</div>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #241B1D;">${code}</div>
        </div>
        <p style="margin: 0; color: #78716C; font-size: 12px;">
          This code expires in 15 minutes. If you did not create an AI MakeupMatch account, you can safely ignore this message.
        </p>
      </div>
    `;
    const textContent = `Hi ${cleanName},\n\nYour AI MakeupMatch verification code is: ${code}\n\nThis code expires in 15 minutes.`;

    // 1. Try Resend HTTPS API if configured
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      try {
        const fromAddress = process.env.EMAIL_FROM?.trim() || 'AI MakeupMatch <onboarding@resend.dev>';
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [toEmail],
            subject,
            html: htmlContent,
            text: textContent,
          }),
        });
        if (res.ok) {
          return {
            sent: true,
            channel: 'resend',
            emailConfigured: true,
          };
        }
        const errBody = await res.text().catch(() => '');
        console.warn('[Resend Email Error]:', errBody);
      } catch (err: any) {
        console.warn('[Resend Email Error]:', err?.message || err);
      }
    }

    // 2. Try Nodemailer SMTP (explicit SMTP_* or Gmail App Password GMAIL_USER/GMAIL_APP_PASSWORD)
    const smtpUser = process.env.SMTP_USER?.trim() || process.env.GMAIL_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim() || process.env.GMAIL_APP_PASSWORD?.trim();
    const smtpHost = process.env.SMTP_HOST?.trim() || (process.env.GMAIL_USER ? 'smtp.gmail.com' : '');
    const smtpPort = Number(process.env.SMTP_PORT) || 587;

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        const fromAddress = process.env.EMAIL_FROM?.trim() || `AI MakeupMatch <${smtpUser}>`;
        await transporter.sendMail({
          from: fromAddress,
          to: toEmail,
          subject,
          text: textContent,
          html: htmlContent,
        });

        return {
          sent: true,
          channel: 'smtp',
          emailConfigured: true,
        };
      } catch (smtpErr: any) {
        console.warn('[SMTP Email Error]:', smtpErr?.message || smtpErr);
        return {
          sent: false,
          channel: 'smtp',
          emailConfigured: true,
          error: `Email server rejected delivery: ${smtpErr?.message || 'Check SMTP credentials.'}`,
        };
      }
    }

    // 3. Preview fallback when no SMTP/Resend secrets are set in the container yet
    console.info(`[Email Verification Preview]: Verification code generated for ${toEmail}`);
    return {
      sent: true,
      channel: 'preview',
      emailConfigured: false,
      previewCode: code,
    };
  }
}
