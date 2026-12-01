'use client';

import { useActionState } from 'react';
import Logo from './Logo';
import { forgotPassword } from '@/app/(auth)/actions';

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, null);

  if (state?.sent) {
    return (
      <div className="card loginCard">
        <h1 className="brand"><Logo /> Visitlens</h1>
        <p className="notice">
          If an account exists for <b>{state.email}</b>, we sent it a link to set a new password. The link works for 1 hour.
        </p>
        <p className="authSwitch"><a href="/login">Back to log in</a></p>
      </div>
    );
  }

  return (
    <form action={action} className="card loginCard">
      <h1 className="brand"><Logo /> Visitlens</h1>
      <p className="muted">Enter your email and we will send you a link to set a new password.</p>
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required autoFocus defaultValue={state?.email} />
      {state?.error && <p className="errorText">{state.error}</p>}
      <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</button>
      <p className="authSwitch"><a href="/login">Back to log in</a></p>
    </form>
  );
}
