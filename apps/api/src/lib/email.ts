import nodemailer from 'nodemailer';
import { env, isDeployed } from '../config/env.js';
import { logger } from './logger.js';

const transport = env.SMTP_URL
  ? nodemailer.createTransport({
      url: env.SMTP_URL,
      // Deployed environments must never send reset links over an unencrypted connection.
      requireTLS: isDeployed,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  : null;

export interface EmailContent {
  subject: string;
  heading: string;
  paragraphs: string[];
  action: { label: string; url: string };
  footer: string;
  /** Who gets the answer when someone replies. */
  replyTo?: { name: string; address: string };
}

/** Whether a mail server is set up. */
export const emailReady = transport !== null;

/**
 * Sends one email and says whether it worked. Never throws: account emails are sent after
 * responding, so response time does not reveal whether an account exists.
 */
export async function sendEmail(to: string, content: EmailContent): Promise<boolean> {
  if (!transport) {
    logger.warn({ subject: content.subject }, 'Email not sent: SMTP_URL is not set');
    return false;
  }
  try {
    await transport.sendMail({
      from: env.EMAIL_FROM,
      to,
      replyTo: content.replyTo,
      subject: content.subject,
      text: renderText(content),
      html: renderHtml(content),
    });
    return true;
  } catch (err) {
    // Log the code only; SMTP error messages can contain the recipient's address.
    const { code, responseCode } = err as { code?: string; responseCode?: number };
    logger.error({ subject: content.subject, code, responseCode }, 'Email could not be sent');
    return false;
  }
}

function renderText({ heading, paragraphs, action, footer }: EmailContent): string {
  return [heading, ...paragraphs, `${action.label}: ${action.url}`, footer].join('\n\n');
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Inline styles and tables because email clients ignore stylesheets. Colours follow theme.md.
function renderHtml({ subject, heading, paragraphs, action, footer }: EmailContent): string {
  const font = 'font-family:Inter,Segoe UI,Arial,sans-serif';
  const url = escapeHtml(action.url);
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px">${escapeHtml(p)}</p>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#F1F5F9;${font};color:#33353D">
<table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;border-collapse:separate;overflow:hidden">
<tr><td style="padding:20px 32px;background:#101B2E;color:#FFFFFF;font-size:18px;font-weight:600">JASKRON Learn</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:32px;color:#0B1220">${escapeHtml(heading)}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:#C2410C;border-radius:8px">
<a href="${url}" style="display:inline-block;padding:0 24px;line-height:44px;font-size:16px;font-weight:600;color:#FFFFFF;text-decoration:none">${escapeHtml(action.label)}</a>
</td></tr></table>
<p style="margin:0;font-size:14px;line-height:20px">If the button does not work, open this link:<br><a href="${url}" style="color:#C2410C;word-break:break-all">${url}</a></p>
</td></tr>
<tr><td style="padding:16px 32px;border-top:1px solid #E2E8F0;font-size:12px;line-height:18px;color:#64748B">${escapeHtml(footer)}</td></tr>
</table>
</body>
</html>`;
}
