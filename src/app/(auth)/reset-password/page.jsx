import Logo from '@/components/Logo';
import ResetPasswordForm from '@/components/ResetPasswordForm';
import { findReset } from '@/lib/auth';

export const metadata = { title: 'New password · Visitlens' };

export default async function ResetPassword({ searchParams }) {
  const { token } = await searchParams;
  if (await findReset(token)) return <ResetPasswordForm token={token} />;
  return (
    <div className="card loginCard">
      <h1 className="brand"><Logo /> Visitlens</h1>
      <p className="notice">This reset link has expired or was already used.</p>
      <a className="btn primary" href="/forgot-password">Get a new link</a>
      <p className="authSwitch"><a href="/login">Back to log in</a></p>
    </div>
  );
}
