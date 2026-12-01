'use client';

import { useActionState } from 'react';
import Logo from './Logo';
import PasswordInput from './PasswordInput';
import { setNewPassword } from '@/app/(auth)/actions';

export default function ResetPasswordForm({ token }) {
  const [state, action, pending] = useActionState(setNewPassword, null);

  return (
    <form action={action} className="card loginCard">
      <h1 className="brand"><Logo /> Visitlens</h1>
      <p className="muted">Choose a new password. You will be logged out on your other devices.</p>
      <input type="hidden" name="token" value={token} />
      <label htmlFor="password">New password</label>
      <PasswordInput
        id="password"
        name="password"
        autoComplete="new-password"
        minLength={8}
        placeholder="At least 8 characters"
        required
        autoFocus
      />
      {state?.error && <p className="errorText">{state.error}</p>}
      <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save new password'}</button>
    </form>
  );
}
