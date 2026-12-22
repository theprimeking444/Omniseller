import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getBaseUrl, isEmail, jsonError } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESET_MINUTES = 30;
const SENDER_NAME = 'Omniseller';
const DEFAULT_FROM = `${SENDER_NAME} <onboarding@resend.dev>`;

function resendKey(): string {
  return (process.env.RESEND_API_KEY || '').trim();
}

function brevoKey(): string {
  return (process.env.BREVO_API_KEY || '').trim();
}

// Brevo only needs a verified sender email (no domain). When both Brevo and
// Resend are set, Brevo is used first.
function brevoSender(): string {
  return (process.env.BREVO_SENDER_EMAIL || '').trim().toLowerCase();
}

function emailReady(): boolean {
  return Boolean((brevoKey() && brevoSender()) || resendKey());
}

function mailFrom(): string {
  return (process.env.EMAIL_FROM || DEFAULT_FROM).trim();
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function resetHtml(link: string): string {
  return `<p>Hello,</p><p>Tap this link to choose a new password. The link works once and expires in ${RESET_MINUTES} minutes.</p><p><a href="${link}">${link}</a></p><p>If you did not ask for this, ignore this email. Your password stays the same.</p><p>Omniseller</p>`;
}

function resetText(link: string): string {
  return `Reset your Omniseller password: ${link}\nThis link works once and expires in ${RESET_MINUTES} minutes. If you did not ask for this, ignore this email.`;
}

async function sendViaBrevo(key: string, senderEmail: string, to: string, link: string): Promise<boolean> {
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
        subject: 'Reset your Omniseller password',
        htmlContent: resetHtml(link),
        textContent: resetText(link),
      }),
    });
    if (!res.ok) {
      console.error('reset email error (brevo)', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (error) {
    console.error('reset email error (brevo)', error);
    return false;
  }
}

async function sendViaResend(key: string, to: string, link: string): Promise<boolean> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        subject: 'Reset your Omniseller password',
        html: resetHtml(link),
        text: resetText(link),
      }),
    });
    if (!res.ok) {
      console.error('reset email error (resend)', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (error) {
    console.error('reset email error (resend)', error);
    return false;
  }
}

async function sendResetEmail(to: string, link: string): Promise<boolean> {
  const bKey = brevoKey();
  const bSender = brevoSender();
  if (bKey && bSender) return sendViaBrevo(bKey, bSender, to, link);
  const rKey = resendKey();
  if (rKey) return sendViaResend(rKey, to, link);
  return false;
}

// POST: start a password reset. Always answers the same way, so nobody can
// use this route to check if an email has an account.
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    if (!isEmail(email)) return jsonError('Enter a valid email address.');

    const emailConfigured = emailReady();
    const db = getDb();
    const row = db.prepare('SELECT id, active, password_hash FROM users WHERE lower(email) = ?').get(email) as
      | { id: number; active: number; password_hash: string | null }
      | undefined;

    if (row && row.active) {
      const recent = db.prepare("SELECT created_at FROM password_resets WHERE user_id = ? AND created_at > datetime('now', '-1 minute')").get(row.id);
      if (!recent) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + RESET_MINUTES * 60000).toISOString().slice(0, 19).replace('T', ' ');
        db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.id);
        db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(hashToken(token), row.id, expiresAt);
        if (emailConfigured) {
          const link = `${getBaseUrl(request).replace(/\/$/, '')}/reset-password?token=${token}`;
          await sendResetEmail(email, link);
        }
      }
    }

    return NextResponse.json({ ok: true, emailConfigured });
  } catch (error) {
    console.error('forgot password error', error);
    return jsonError('We could not start the reset. Please try again.', 500);
  }
}
