const SENDER_NAME = 'Omniseller';
const DEFAULT_FROM = `${SENDER_NAME} <no-reply@omniseller.store>`;

export function emailReady(): boolean {
  return Boolean((brevoKey() && brevoSender()) || resendKey());
}

function resendKey(): string {
  return (process.env.RESEND_API_KEY || '').trim();
}

function brevoKey(): string {
  return (process.env.BREVO_API_KEY || '').trim();
}

function brevoSender(): string {
  return (process.env.BREVO_SENDER_EMAIL || '').trim().toLowerCase();
}

function mailFrom(): string {
  return (process.env.EMAIL_FROM || DEFAULT_FROM).trim();
}

// Brevo only needs a verified sender email (no domain). When both Brevo and
// Resend are set, Brevo is used first.
async function sendViaBrevo(key: string, senderEmail: string, to: string, subject: string, html: string, text: string): Promise<boolean> {
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': key,
      },
      body: JSON.stringify({
        sender: { name: SENDER_NAME, email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      console.error('email error (brevo)', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (error) {
    console.error('email error (brevo)', error);
    return false;
  }
}

async function sendViaResend(key: string, to: string, subject: string, html: string, text: string): Promise<boolean> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      console.error('email error (resend)', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (error) {
    console.error('email error (resend)', error);
    return false;
  }
}

export async function sendMail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const bKey = brevoKey();
  const bSender = brevoSender();
  if (bKey && bSender) return sendViaBrevo(bKey, bSender, to, subject, html, text);
  const rKey = resendKey();
  if (rKey) return sendViaResend(rKey, to, subject, html, text);
  return false;
}
