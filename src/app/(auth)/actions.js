'use server';

import { redirect } from 'next/navigation';
import { createResetToken, resetPassword, startSession, verifyPassword } from '@/lib/auth';
import { sendMail } from '@/lib/mail';
import { appOrigin } from '@/lib/origin';
import { createUser, findUserByEmail } from '@/lib/users';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanEmail = (v) => String(v || '').trim().toLowerCase().slice(0, 200);

function safeNext(next) {
  const n = String(next || '');
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/';
}

function passwordError(password) {
  if (password.length < 8) return 'Use at least 8 characters for the password.';
  if (password.length > 200) return 'That password is too long.';
  return null;
}

export async function login(_, formData) {
  const email = cleanEmail(formData.get('email'));
  const password = String(formData.get('password') || '');
  const user = email ? await findUserByEmail(email) : null;
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) return { email, error: 'Wrong email or password.' };
  await startSession(user._id);
  redirect(safeNext(formData.get('next')));
}

export async function signup(_, formData) {
  const name = String(formData.get('name') || '').trim().slice(0, 60);
  const email = cleanEmail(formData.get('email'));
  const password = String(formData.get('password') || '');
  const back = { name, email };
  if (!EMAIL_RE.test(email)) return { ...back, error: 'Enter a valid email address.' };
  const bad = passwordError(password);
  if (bad) return { ...back, error: bad };
  const user = await createUser({ name, email, password });
  if (!user) return { ...back, error: 'An account with this email already exists. Log in instead.' };
  await startSession(user._id);
  redirect('/');
}

export async function forgotPassword(_, formData) {
  const email = cleanEmail(formData.get('email'));
  if (!EMAIL_RE.test(email)) return { email, error: 'Enter a valid email address.' };
  const user = await findUserByEmail(email);
  if (user) {
    const token = await createResetToken(user._id);
    const link = `${await appOrigin()}/reset-password?token=${token}`;
    try {
      await sendMail({
        to: email,
        subject: 'Reset your Visitlens password',
        text: `Hi ${user.name},\n\nOpen this link to set a new password for Visitlens:\n${link}\n\nThe link works for 1 hour. If you did not ask for this, you can ignore this email.`,
      });
    } catch (e) {
      console.error('[mail]', e);
      return { email, error: 'Could not send the email. Try again in a minute.' };
    }
  }
  return { email, sent: true };
}

export async function setNewPassword(_, formData) {
  const token = String(formData.get('token') || '');
  const password = String(formData.get('password') || '');
  const bad = passwordError(password);
  if (bad) return { error: bad };
  if (!(await resetPassword(token, password))) {
    return { error: 'This link has expired or was already used. Ask for a new one.' };
  }
  redirect('/');
}
