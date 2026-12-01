import nodemailer from 'nodemailer';

let transport;

function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  transport ||= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: +process.env.SMTP_PORT || 587,
    secure: +process.env.SMTP_PORT === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
}

export async function sendMail({ to, subject, text }) {
  const t = getTransport();
  if (!t) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not set, so emails cannot be sent');
    console.log(`[mail] SMTP is not set up, so this email was not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}
