'use client';

import { useActionState } from 'react';
import Logo from './Logo';
import PasswordInput from './PasswordInput';
import { login, signup } from '@/app/(auth)/actions';

export default function AuthForm({ mode, next = '' }) {
  const isSignup = mode === 'signup';
  const [state, action, pending] = useActionState(isSignup ? signup : login, null);

  return (
    <form action={action} className="card loginCard">
      <h1 className="brand"><Logo /> Visitlens</h1>
      <p className="muted">
        {isSignup ? 'Create an account and start seeing who visits your websites.' : 'Log in to see who visits your websites.'}
      </p>

      {isSignup && (
        <>
          <label htmlFor="name">Name</label>
          <input id="name" name="name" type="text" autoComplete="name" autoFocus defaultValue={state?.name} />
        </>
      )}

      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required autoFocus={!isSignup} defaultValue={state?.email} />

      <label htmlFor="password">Password</label>
      <PasswordInput
        id="password"
        name="password"
        autoComplete={isSignup ? 'new-password' : 'current-password'}
        minLength={isSignup ? 8 : undefined}
        placeholder={isSignup ? 'At least 8 characters' : undefined}
        required
      />
      {!isSignup && <a className="forgot" href="/forgot-password">Forgot password?</a>}

      {!isSignup && <input type="hidden" name="next" value={next} />}
      {state?.error && <p className="errorText">{state.error}</p>}

      <button className="btn primary" type="submit" disabled={pending}>
        {pending ? (isSignup ? 'Creating account…' : 'Logging in…') : isSignup ? 'Create account' : 'Log in'}
      </button>

      <p className="authSwitch">
        {isSignup ? (
          <>Already have an account? <a href="/login">Log in</a></>
        ) : (
          <>New to Visitlens? <a href="/signup">Create an account</a></>
        )}
      </p>
    </form>
  );
}
